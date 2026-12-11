import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { deskAccessAllowed } from "../_shared/admin-access-rules.ts";

const encoder = new TextEncoder();
const toHex = (buffer: ArrayBuffer) => Array.from(new Uint8Array(buffer)).map((value) => value.toString(16).padStart(2, "0")).join("");
const safeEqual = (a: string, b: string) => {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
};
async function validSuiteSession(token: unknown): Promise<boolean> {
  if (typeof token !== "string" || token.length > 4096) return false;
  const secret = Deno.env.get("SEAL_SESSION_SECRET");
  if (!secret) throw new Error("SEAL_SESSION_SECRET is not configured for Suite single sign-on.");
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [payload, signature] = parts;
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const expected = toHex(await crypto.subtle.sign("HMAC", key, encoder.encode(payload)));
  if (!safeEqual(expected, signature)) return false;
  try {
    const base64 = payload.replace(/-/g, "+").replace(/_/g, "/");
    const decoded = atob(base64 + "=".repeat((4 - (base64.length % 4)) % 4));
    const session = JSON.parse(decoded);
    return session?.aid === "suite-manager" && session?.pos === "System Administrator" && Number(session?.exp) > Date.now();
  } catch { return false; }
}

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
    const input = await req.json().catch(() => ({}));
    const url = Deno.env.get("SUPABASE_URL");
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !service) return json({ error: "System Manager backend configuration is incomplete." }, 503);

    const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
    let suiteAllowed = false;
    try { suiteAllowed = await validSuiteSession(input.suite_token); }
    catch (error) { return json({ error: error instanceof Error ? error.message : "Suite authentication is not configured." }, 503); }
    if (!suiteAllowed) return json({ error: "Open System Manager from the Amineva Suite Console and sign in there first." }, 401);

    const action = String(input.action || "");

    if (action === "run_entity_mapping") {
      const entityId = String(input.entity_id || "");
      if (!entityId) return json({ error: "An entity ID is required." }, 400);
      const response = await fetch(url + "/functions/v1/intelligence-entity-mapping", {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: service, Authorization: "Bearer " + service },
        body: JSON.stringify({ entity_id: entityId }),
      });
      const result = await response.json().catch(() => ({ error: "The entity mapping worker returned an unreadable response." }));
      return json(result, response.status);
    }

    if (action === "run_acquisition") {
      const cronSecret = Deno.env.get("LOVABLE_CRON_SECRET");
      if (!cronSecret) return json({ error: "The acquisition worker secret is not configured." }, 503);
      const response = await fetch(url + "/functions/v1/intelligence-acquisition", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: service,
          Authorization: "Bearer " + cronSecret,
        },
        body: JSON.stringify({ trigger: "system_manager", background: true }),
      });
      const result = await response.json().catch(() => ({ error: "The acquisition worker returned an unreadable response." }));
      return json(result, response.status);
    }

    if (action === "rest") {
      const method = String(input.method || "GET").toUpperCase();
      const table = String(input.table || "");
      const query = String(input.query || "select=*");
      if (!deskAccessAllowed(method, table) || /[\/#]/.test(table)) {
        return json({ error: "This administrative operation is not permitted." }, 403);
      }
      const response = await fetch(`${url}/rest/v1/${table}?${query.replace(/^\?/, "")}`, {
        method,
        headers: {
          apikey: service,
          Authorization: `Bearer ${service}`,
          "Content-Type": "application/json",
          Prefer: "return=representation",
        },
        body: method === "GET" ? undefined : JSON.stringify(input.values ?? {}),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) return json({ error: body?.message || "The administrative data request failed." }, response.status);
      if (method !== "GET" && table !== "platform_audit_logs") {
        await admin
          .from("platform_audit_logs")
          .insert({
            actor_type: "system_manager",
            actor_id: null,
            action: `${method}_${table}`,
            entity_type: table,
            entity_id: Array.isArray(body) && body[0]?.id ? String(body[0].id) : null,
            details: { query },
          })
          .then(() => undefined, () => undefined);
      }
      return json(body);
    }

    if (action === "confirm_payment") {
      const { error } = await admin.rpc("confirm_manual_invoice_payment", {
        p_invoice_id: input.invoice_id,
        p_provider_reference: input.reference || null,
      });
      if (error) return json({ error: error.message }, 400);
      return json({ ok: true });
    }

    if (action === "grant_entitlement") {
      const userId = String(input.user_id || "");
      const productId = String(input.product_id || "");
      const reference = String(input.reference || `AUTH-${Date.now()}`).trim();
      if (!userId || !productId) return json({ error: "Customer and product are required." }, 400);

      const { data: product, error: prodErr } = await admin
        .from("information_products")
        .select("id,title,price,currency,access_duration_days,pricing_method")
        .eq("id", productId)
        .single();
      if (prodErr || !product) return json({ error: "Information product not found." }, 404);

      const { data: order, error: orderErr } = await admin
        .from("information_product_orders")
        .insert({
          user_id: userId,
          product_id: product.id,
          stripe_checkout_session_id: `ADMIN-${reference}`,
          amount: Number(input.amount ?? product.price ?? 0),
          currency: String(input.currency || product.currency || "USD").toUpperCase(),
          payment_status: "paid",
          paid_at: new Date().toISOString(),
        })
        .select("id")
        .single();
      if (orderErr || !order) return json({ error: orderErr?.message || "Could not record authorised order." }, 400);

      const days = input.duration_days
        ? Number(input.duration_days)
        : (product.access_duration_days ?? (product.pricing_method === "subscription" ? 90 : null));
      const expiresAt = days ? new Date(Date.now() + Number(days) * 86400000).toISOString() : null;
      const { data: ent, error: entErr } = await admin
        .from("information_product_entitlements")
        .insert({
          user_id: userId,
          product_id: product.id,
          order_id: order.id,
          expires_at: expiresAt,
          access_status: "active",
        })
        .select("*")
        .single();
      if (entErr) return json({ error: entErr.message }, 400);

      return json({ ok: true, order, entitlement: ent });
    }

    if (action === "sign_attachment") {
      const path = String(input.path || "");
      const { data, error } = await admin.storage.from("infoservice-attachments").createSignedUrl(path, 3600);
      if (error || !data?.signedUrl) return json({ error: "Could not open this document." }, 400);
      return json({ url: data.signedUrl });
    }

    if (action === "send_message") {
      let request: any = null;
      let invoice: any = null;
      let to = "";
      let subject = String(input.subject || "").trim();
      let body = String(input.body || "").trim();

      if (input.invoice_id) {
        const { data, error } = await admin.from("invoices").select("*").eq("id", input.invoice_id).single();
        if (error || !data) return json({ error: "Quotation or invoice not found." }, 404);
        invoice = data;
        to = data.customer_email || "";
        if (!to) return json({ error: "This document has no customer email address." }, 400);
        if (!subject) subject = `${data.document_type === "invoice" ? "Invoice" : "Quotation"} ${data.invoice_number} — Amineva Global`;
        if (!body) body = `Dear ${data.customer_name || "Client"},\n\nReference: ${data.invoice_number}\nDescription: ${data.description}\nAmount: ${data.currency} ${Number(data.amount).toFixed(2)}\nTerms: ${data.terms || "As agreed."}\n\nAmineva Global — Info Solutions`;
        if (data.infoservice_request_id) {
          request = (await admin.from("infoservice_requests").select("id,email,user_id,request_reference").eq("id", data.infoservice_request_id).maybeSingle()).data;
        }
      } else if (input.request_id) {
        const { data, error } = await admin.from("infoservice_requests").select("id,email,user_id,request_reference").eq("id", input.request_id).single();
        if (error || !data) return json({ error: "Info Services request not found." }, 404);
        request = data;
        to = data.email;
      } else {
        return json({ error: "A request or invoice reference is required." }, 400);
      }

      if (!subject || !body) return json({ error: "Email subject and message are required." }, 400);
      const apiKey = Deno.env.get("RESEND_API_KEY");
      const from = Deno.env.get("RESEND_FROM_EMAIL");

      let providerMessageId: string | null = null;
      let emailSent = false;
      if (apiKey && from) {
        const response = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { Authorization: "Bearer " + apiKey, "Content-Type": "application/json" },
          body: JSON.stringify({ from, to: [to], subject, text: body }),
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) return json({ error: result.message || "Email could not be sent." }, 502);
        providerMessageId = result.id || null;
        emailSent = true;
      } else if (!request?.user_id) {
        return json({ error: "Email delivery is not configured (RESEND_API_KEY / RESEND_FROM_EMAIL) and this guest request has no Customer Dashboard account." }, 503);
      }

      if (invoice && emailSent) await admin.from("invoices").update({ sent_at: new Date().toISOString() }).eq("id", invoice.id);
      if (request) {
        await admin.from("infoservice_messages").insert({
          request_id: request.id,
          recipient_email: to,
          subject,
          body,
          sent_by: null,
          provider_message_id: providerMessageId,
        });
        if (request.user_id) {
          await admin.from("customer_notifications").insert({
            user_id: request.user_id,
            event_type: "request_message",
            title: subject,
            message: body.slice(0, 240),
            link_tab: "service-requests",
            related_id: request.id,
          }).then(() => undefined, () => undefined);
        }
      }
      return json({ sent: emailSent, stored_in_dashboard: Boolean(request?.user_id), id: providerMessageId });
    }

    return json({ error: "Unknown admin desk action." }, 400);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "The admin desk request failed." }, 500);
  }
});
