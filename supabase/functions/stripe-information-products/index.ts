import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

async function validSignature(raw: string, header: string, secret: string) {
  const parts = header.split(",").map((x) => x.trim());
  const ts = parts.find((x) => x.startsWith("t="))?.slice(2);
  const sigs = parts.filter((x) => x.startsWith("v1=")).map((x) => x.slice(3));
  if (!ts || !sigs.length || Math.abs(Date.now() / 1000 - Number(ts)) > 300) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const expected = hex(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(ts + "." + raw)));
  return sigs.some((sig) => sig.length === expected.length && sig === expected);
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  try {
    const secret = Deno.env.get("STRIPE_WEBHOOK_SECRET") || "";
    const raw = await req.text();
    const signature = req.headers.get("stripe-signature") || "";
    if (!secret || !(await validSignature(raw, signature, secret))) {
      return new Response("Invalid Stripe signature", { status: 401 });
    }

    const event = JSON.parse(raw);
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
      const session = event.data?.object;
      if (session?.payment_status !== "paid") {
        return new Response("Checkout completed but payment is not paid; awaiting Stripe confirmation.");
      }

      // Branch A: Service Request invoice payment
      if (session.metadata?.type === "service_invoice" && session.metadata?.invoice_id) {
        const { data: inv, error: invErr } = await admin
          .from("invoices")
          .select("*")
          .eq("id", session.metadata.invoice_id)
          .single();
        if (invErr || !inv) return new Response("Invoice not found", { status: 404 });
        if (session.metadata?.user_id !== inv.user_id || session.client_reference_id !== inv.user_id) {
          return new Response("Stripe invoice metadata mismatch", { status: 400 });
        }
        if (Number(session.amount_total) !== Math.round(Number(inv.amount) * 100) || String(session.currency).toUpperCase() !== String(inv.currency).toUpperCase()) {
          return new Response("Stripe invoice amount or currency mismatch", { status: 400 });
        }
        const paymentIntent = typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id || null;
        await admin
          .from("invoices")
          .update({ status: "paid", paid_at: new Date().toISOString(), updated_at: new Date().toISOString() })
          .eq("id", inv.id);
        await admin.from("payment_records").upsert({
          invoice_id: inv.id,
          user_id: inv.user_id,
          provider: "stripe",
          provider_reference: paymentIntent || session.id,
          amount: inv.amount,
          currency: inv.currency,
          status: "succeeded",
          confirmed_at: new Date().toISOString(),
        }, { onConflict: "provider_reference" });
        if (inv.infoservice_request_id) {
          await admin
            .from("infoservice_requests")
            .update({ status: "paid", updated_at: new Date().toISOString() })
            .eq("id", inv.infoservice_request_id);
        }
        return new Response("Verified service invoice payment recorded.");
      }

      // Branch B: Information Product purchase
      const { data: order, error } = await admin
        .from("information_product_orders")
        .select("*")
        .eq("stripe_checkout_session_id", session.id)
        .single();
      if (error || !order) return new Response("Purchase order not found", { status: 404 });
      if (
        session.metadata?.order_id !== order.id ||
        session.metadata?.user_id !== order.user_id ||
        session.metadata?.product_id !== order.product_id ||
        session.client_reference_id !== order.user_id
      ) {
        return new Response("Stripe checkout metadata mismatch", { status: 400 });
      }
      if (Number(session.amount_total) !== Math.round(Number(order.amount) * 100) || String(session.currency).toUpperCase() !== String(order.currency).toUpperCase()) {
        return new Response("Stripe amount or currency mismatch", { status: 400 });
      }

      const paymentIntent = typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id || null;
      const { error: updateError } = await admin
        .from("information_product_orders")
        .update({
          payment_status: "paid",
          stripe_payment_intent_id: paymentIntent,
          paid_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", order.id);
      if (updateError) return new Response("Could not record verified payment", { status: 500 });

      const { data: product } = await admin
        .from("information_products")
        .select("access_duration_days,pricing_method")
        .eq("id", order.product_id)
        .single();
      const days = product?.access_duration_days ?? (product?.pricing_method === "subscription" ? 90 : null);
      const expires = days ? new Date(Date.now() + Number(days) * 86400000).toISOString() : null;
      const { error: grantError } = await admin
        .from("information_product_entitlements")
        .upsert(
          {
            user_id: order.user_id,
            product_id: order.product_id,
            order_id: order.id,
            expires_at: expires,
            access_status: "active",
          },
          { onConflict: "order_id" },
        );
      if (grantError) return new Response("Payment recorded but entitlement grant failed; retry webhook", { status: 500 });
      return new Response("Verified payment and customer access granted.");
    }

    if (event.type === "charge.refunded") {
      const charge = event.data?.object;
      const intent = typeof charge?.payment_intent === "string" ? charge.payment_intent : charge.payment_intent?.id;
      if (intent) {
        const { data: orders } = await admin
          .from("information_product_orders")
          .select("id,user_id,product_id")
          .eq("stripe_payment_intent_id", intent);
        for (const order of orders || []) {
          await admin
            .from("information_product_orders")
            .update({ payment_status: "refunded", updated_at: new Date().toISOString() })
            .eq("id", order.id);
          await admin
            .from("information_product_entitlements")
            .update({ access_status: "revoked" })
            .eq("order_id", order.id);
        }
      }
      return new Response("Refund processed.");
    }

    return new Response("Event ignored.");
  } catch (e) {
    console.error("Stripe product webhook error", e);
    return json({ error: e instanceof Error ? e.message : "Webhook processing failed." }, 500);
  }
});
