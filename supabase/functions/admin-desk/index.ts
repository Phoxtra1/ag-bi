import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { deskAccessAllowed, hasSystemManagerRole } from "../_shared/admin-access-rules.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

// Password-only access. No administrator account or registration is created.
// Every privileged request is independently checked against ADMIN_ACCESS_CODE.
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const input = await req.json().catch(() => ({}));
    const authorization = req.headers.get("Authorization") || "";
    const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
    if (!token) return json({ error: "Sign in through Amineva Global Suite to access System Manager." }, 401);

    const url = Deno.env.get("SUPABASE_URL");
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const anon = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
    if (!url || !service || !anon) return json({ error: "System Manager backend configuration is incomplete." }, 503);

    const identity = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: userData, error: userError } = await identity.auth.getUser(token);
    const user = userData?.user;
    if (userError || !user || !hasSystemManagerRole(user.app_metadata)) {
      return json({ error: "Your Amineva Console account is not authorised for System Manager." }, 403);
    }

    const action = String(input.action || "");
    if (action === "authorize") return json({ ok: true, user_id: user.id });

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
      return json(body);
    }

    const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });

    if (action === "confirm_payment") {
      const { error } = await admin.rpc("confirm_manual_invoice_payment", {
        p_invoice_id: input.invoice_id,
        p_provider_reference: input.reference || null,
      });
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
          request = (await admin.from("infoservice_requests").select("id,email").eq("id", data.infoservice_request_id).maybeSingle()).data;
        }
      } else if (input.request_id) {
        const { data, error } = await admin.from("infoservice_requests").select("id,email").eq("id", input.request_id).single();
        if (error || !data) return json({ error: "Info Services request not found." }, 404);
        request = data;
        to = data.email;
      } else {
        return json({ error: "A request or invoice reference is required." }, 400);
      }

      if (!subject || !body) return json({ error: "Email subject and message are required." }, 400);
      const apiKey = Deno.env.get("RESEND_API_KEY");
      const from = Deno.env.get("RESEND_FROM_EMAIL");
      if (!apiKey || !from) return json({ error: "Email delivery is not configured. Add RESEND_API_KEY and RESEND_FROM_EMAIL as Supabase Edge Function secrets." }, 503);

      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: "Bearer " + apiKey, "Content-Type": "application/json" },
        body: JSON.stringify({ from, to: [to], subject, text: body }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) return json({ error: result.message || "Email could not be sent." }, 502);
      if (invoice) await admin.from("invoices").update({ sent_at: new Date().toISOString() }).eq("id", invoice.id);
      if (request) {
        await admin.from("infoservice_messages").insert({
          request_id: request.id,
          recipient_email: to,
          subject,
          body,
          sent_by: null,
          provider_message_id: result.id,
        });
      }
      return json({ sent: true, id: result.id });
    }

    return json({ error: "Unknown admin desk action." }, 400);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "The admin desk request failed." }, 500);
  }
});
