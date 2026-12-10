import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const anon = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY")!;
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const stripe = Deno.env.get("STRIPE_SECRET_KEY")!;
    if (!url || !anon || !service || !stripe) {
      return json({ error: "Secure Stripe checkout is not configured." }, 503);
    }

    const auth = req.headers.get("Authorization") || "";
    if (!auth.startsWith("Bearer ")) return json({ error: "Sign in before paying an invoice." }, 401);
    const identity = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: { user }, error: authError } = await identity.auth.getUser(auth.slice(7));
    if (authError || !user) return json({ error: "Your session is invalid. Sign in again." }, 401);

    const input = await req.json();
    const invoiceId = String(input.invoice_id || "");
    if (!invoiceId) return json({ error: "Invoice reference is required." }, 400);

    const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: inv, error } = await admin
      .from("invoices")
      .select("*")
      .eq("id", invoiceId)
      .eq("user_id", user.id)
      .single();
    if (error || !inv) return json({ error: "Invoice not found for this customer account." }, 404);
    if (inv.status === "paid") return json({ already_paid: true, access_url: "/dashboard" });
    if (!["issued", "overdue"].includes(inv.status)) {
      return json({ error: "Only issued invoices can be paid online." }, 400);
    }

    const site = (Deno.env.get("SITE_URL") || "").replace(/\/$/, "");
    if (!site) return json({ error: "SITE_URL is not configured for Stripe return URLs." }, 503);
    if (!user.email) return json({ error: "Your account needs an email address for Stripe Checkout." }, 400);

    const amount = Math.round(Number(inv.amount) * 100);
    const currency = String(inv.currency || "USD").toLowerCase();
    if (!Number.isFinite(amount) || amount < 50) return json({ error: "Invoice amount is below Stripe minimum." }, 400);

    const params = new URLSearchParams();
    params.set("mode", "payment");
    params.set("success_url", site + "/dashboard?tab=transactions&invoice_paid=success&session_id={CHECKOUT_SESSION_ID}");
    params.set("cancel_url", site + "/dashboard?tab=service-requests&payment=cancelled");
    params.set("customer_email", user.email);
    params.set("client_reference_id", user.id);
    params.set("metadata[type]", "service_invoice");
    params.set("metadata[user_id]", user.id);
    params.set("metadata[invoice_id]", inv.id);
    params.set("line_items[0][quantity]", "1");
    params.set("line_items[0][price_data][currency]", currency);
    params.set("line_items[0][price_data][unit_amount]", String(amount));
    params.set("line_items[0][price_data][product_data][name]", `Service Invoice ${inv.invoice_number}`);
    params.set("line_items[0][price_data][product_data][description]", String(inv.description || "Amineva Info Solution Service Request").slice(0, 500));

    const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: { Authorization: "Bearer " + stripe, "Content-Type": "application/x-www-form-urlencoded" },
      body: params.toString(),
    });
    const payload = await response.json();
    if (!response.ok || !payload.url) {
      return json({ error: payload.error?.message || "Stripe could not start invoice checkout." }, 502);
    }

    await admin.from("invoices").update({ stripe_checkout_session_id: payload.id }).eq("id", inv.id);
    return json({ checkout_url: payload.url, invoice_id: inv.id });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Invoice checkout could not be initialized." }, 500);
  }
});
