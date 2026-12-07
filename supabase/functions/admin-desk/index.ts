import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { adminCodeMatches, deskAccessAllowed } from "../_shared/admin-access-rules.ts";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

// /admin opens without registration. Every call must carry the private admin
// code (ADMIN_ACCESS_CODE); only listed desk records and actions are reachable.
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const input = await req.json().catch(() => ({}));
    const expected = Deno.env.get("ADMIN_ACCESS_CODE");
    if (!expected) return json({ error: "The admin code has not been set yet." }, 503);
    if (!adminCodeMatches(input.code, expected)) {
      await new Promise((r) => setTimeout(r, 1200));
      return json({ error: "That admin code is not correct." }, 401);
    }
    const url = Deno.env.get("SUPABASE_URL")!, service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const action = String(input.action || "");
    if (action === "check") return json({ ok: true });

    if (action === "rest") {
      const method = String(input.method || "GET").toUpperCase(), table = String(input.table || ""), query = String(input.query || "select=*");
      if (!deskAccessAllowed(method, table) || /[\/#]/.test(table)) return json({ error: "This action is not available on the admin desk." }, 403);
      const res = await fetch(`${url}/rest/v1/${table}?${query.replace(/^\?/, "")}`, {
        method,
        headers: { apikey: service, Authorization: `Bearer ${service}`, "Content-Type": "application/json", Prefer: "return=representation" },
        body: method === "GET" ? undefined : JSON.stringify(input.values ?? {}),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) return json({ error: body?.message || "The admin desk request failed." }, res.status);
      return json(body);
    }

    const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });

    if (action === "confirm_payment") {
      const { error } = await admin.rpc("confirm_manual_invoice_payment", { p_invoice_id: input.invoice_id, p_provider_reference: input.reference || null });
      if (error) return json({ error: error.message }, 400);
      return json({ ok: true });
    }

    if (action === "sign_attachment") {
      const path = String(input.path || "");
      const { data, error } = await admin.storage.from("infoservice-attachments").createSignedUrl(path, 3600);
      if (error || !data?.signedUrl) return json({ error: "Could not open this document." }, 400);
      return json({ url: data.signedUrl });
    }

    if (action === "send_message") {
      const apiKey = Deno.env.get("RESEND_API_KEY"), from = Deno.env.get("RESEND_FROM_EMAIL");
      if (!apiKey || !from) return json({ error: "Email sending is not set up yet. Reply to the visitor from your own email for now." }, 503);
      let request: any = null, invoice: any = null, to = "";
      let subject = String(input.subject || "").trim(), body = String(input.body || "").trim();
      if (input.invoice_id) {
        const { data, error } = await admin.from("invoices").select("*").eq("id", input.invoice_id).single();
        if (error || !data) return json({ error: "Quotation or invoice not found." }, 404);
        invoice = data; to = data.customer_email || "";
        if (!to) return json({ error: "This document has no customer email address." }, 400);
        if (data.infoservice_request_id) request = (await admin.from("infoservice_requests").select("id,email").eq("id", data.infoservice_request_id).maybeSingle()).data;
      } else if (input.request_id) {
        const { data, error } = await admin.from("infoservice_requests").select("id,email").eq("id", input.request_id).single();
        if (error || !data) return json({ error: "Info Services request not found." }, 404);
        request = data; to = data.email;
      } else return json({ error: "A request or invoice reference is required." }, 400);
      if (!subject || !body) return json({ error: "Email subject and message are required." }, 400);
      const response = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: "Bearer " + apiKey, "Content-Type": "application/json" }, body: JSON.stringify({ from, to: [to], subject, text: body }) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) return json({ error: result.message || "Email could not be sent." }, 502);
      if (invoice) await admin.from("invoices").update({ sent_at: new Date().toISOString() }).eq("id", invoice.id);
      if (request) await admin.from("infoservice_messages").insert({ request_id: request.id, recipient_email: to, subject, body, sent_by: null, provider_message_id: result.id });
      return json({ sent: true });
    }

    return json({ error: "Unknown admin desk action." }, 400);
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "The admin desk request failed." }, 500);
  }
});
