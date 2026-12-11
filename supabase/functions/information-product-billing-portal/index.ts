import { createClient } from "npm:@supabase/supabase-js@2";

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
    const url = Deno.env.get("SUPABASE_URL");
    const anon = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const stripe = Deno.env.get("STRIPE_SECRET_KEY");
    if (!url || !anon || !service || !stripe) return json({ error: "Subscription billing is not configured." }, 503);

    const authorization = req.headers.get("Authorization") || "";
    if (!authorization.startsWith("Bearer ")) return json({ error: "Sign in to manage your subscriptions." }, 401);
    const identity = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: { user }, error: authError } = await identity.auth.getUser(authorization.slice(7));
    if (authError || !user) return json({ error: "Your session is invalid. Sign in again." }, 401);

    const input = await req.json().catch(() => ({}));
    const requestedSubscriptionId = String(input.subscription_id || "");
    const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
    let query = admin
      .from("information_product_subscriptions")
      .select("id,stripe_customer_id,stripe_subscription_id,status")
      .eq("user_id", user.id)
      .not("stripe_customer_id", "is", null)
      .order("created_at", { ascending: false })
      .limit(1);
    if (requestedSubscriptionId) query = query.eq("id", requestedSubscriptionId);

    const { data: rows, error } = await query;
    if (error || !rows?.length) return json({ error: "No Stripe-managed subscription was found for this account." }, 404);
    const subscription = rows[0];
    if (!["active","trialing","past_due","unpaid","paused"].includes(subscription.status)) {
      return json({ error: "This subscription is not currently manageable in the billing portal." }, 409);
    }

    const site = (Deno.env.get("SITE_URL") || "").replace(/\/$/, "");
    if (!site) return json({ error: "SITE_URL is not configured for billing return URLs." }, 503);

    const params = new URLSearchParams();
    params.set("customer", subscription.stripe_customer_id);
    params.set("return_url", site + "/dashboard?tab=subscriptions");

    const response = await fetch("https://api.stripe.com/v1/billing_portal/sessions", {
      method: "POST",
      headers: { Authorization: "Bearer " + stripe, "Content-Type": "application/x-www-form-urlencoded" },
      body: params.toString(),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || !payload.url) return json({ error: payload.error?.message || "Stripe billing portal could not be opened." }, 502);
    return json({ url: payload.url });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Subscription management failed." }, 500);
  }
});
