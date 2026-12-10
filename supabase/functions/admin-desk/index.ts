import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { adminCodeMatches, deskAccessAllowed, hasSystemManagerRole } from "../_shared/admin-access-rules.ts";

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
    const anon = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
    if (!url || !service || !anon) return json({ error: "System Manager backend configuration is incomplete." }, 503);

    const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });

    let actorId: string | null = null;
    let authMode: "code" | "role" | null = null;

    // 1) Check ADMIN_ACCESS_CODE if supplied
    const expectedCode = Deno.env.get("ADMIN_ACCESS_CODE");
    if (typeof input.code === "string" && input.code.trim()) {
      if (!expectedCode) {
        return json({ error: "ADMIN_ACCESS_CODE is not configured in Edge Function secrets." }, 503);
      }
      if (!adminCodeMatches(input.code, expectedCode)) {
        await new Promise((r) => setTimeout(r, 900));
        return json({ error: "Invalid System Manager access code." }, 401);
      }
      authMode = "code";
    }

    // 2) Otherwise check authenticated user session (app_metadata OR public.user_roles)
    if (!authMode) {
      const authorization = req.headers.get("Authorization") || "";
      const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
      if (!token || token === anon) {
        return json({ error: "Sign in with an authorised staff account or enter the System Manager access code." }, 401);
      }
      const identity = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
      const { data: userData, error: userError } = await identity.auth.getUser(token);
      const user = userData?.user;
      if (userError || !user) {
        return json({ error: "Your session has expired or is invalid. Sign in again or enter the System Manager access code." }, 401);
      }
      let authorized = hasSystemManagerRole(user.app_metadata);
      if (!authorized) {
        const { data: roleRow } = await admin
          .from("user_roles")
          .select("role")
          .eq("user_id", user.id)
          .in("role", ["admin", "reviewer", "support"])
          .limit(1)
          .maybeSingle();
        authorized = Boolean(roleRow);
      }
      if (!authorized) {
        return json({ error: "This account is not authorised for System Manager. Sign in with an admin account or enter the access code." }, 403);
      }
      actorId = user.id;
      authMode = "role";
    }

    const action = String(input.action || "");
    if (action === "authorize" || action === "check") {
      return json({ ok: true, mode: authMode, user_id: actorId });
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
        await admin.from("platform_audit_logs").insert({
          actor_type: authMode === "code" ? "access_code" : "staff_account",
          actor_id: actorId,
          action: `${method}_${table}`,
          entity_type: table,
          entity_id: Array.isArray(body) && body[0]?.id ? String(body[0].id) : null,
          details: { query },
        }).then(() => undefined, () => undefined);
      }
      return json(body);
    }

    if (action === "confirm_payment") {
      const { error } = await admin.rpc("confirm_manual_invoice_payment", {
        p_invoice_id: input.invoice_id,
        p_provider_reference: input.reference || null,
      });
      if (error) return json({ error: error.message }, 400);
      await admin.from("platform_audit_logs").insert({
        actor_type: authMode === "code" ? "access_code" : "staff_account",
        actor_id: actorId,
        action: "confirm_manual_invoice_payment",
        entity_type: "invoices",
        entity_id: String(input.invoice_id || ""),
        details: { reference: input.reference || null },
      }).then(() => undefined, () => undefined);
      return json({ ok: true });
    }

    if (action === "grant_entitlement") {
      const userId = String(input.user_id || "");
      const productId = String(input.product_id || "");
      const reference = String(input.reference || `AUTH-${Date.now()}`).trim();
      if (!userId || !productId) return json({ error: "Customer and product are required." }, 400);

      const { data: product, error: prodErr } = await admin
        .from("information_products")
        .select("id,title,price,currency,access_duration_days")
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
          currency: String(input.currency || product.currency || "GHS").toUpperCase(),
          payment_status: "paid",
          paid_at: new Date().toISOString(),
        })
        .select("id")
        .single();
      if (orderErr || !order) return json({ error: orderErr?.message || "Could not record authorised order." }, 400);

      const days = input.duration_days ? Number(input.duration_days) : product.access_duration_days;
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

      await admin.from("platform_audit_logs").insert({
        actor_type: authMode === "code" ? "access_code" : "staff_account",
        actor_id: actorId,
        action: "grant_entitlement",
        entity_type: "information_product_entitlements",
        entity_id: ent.id,
        details: { user_id: userId, product_id: productId, reference },
      }).then(() => undefined, () => undefined);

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
          sent_by: actorId,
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
