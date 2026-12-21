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


function stripeTimestamp(value: unknown): string | null {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? new Date(number * 1000).toISOString() : null;
}

async function retrieveStripeSubscription(subscriptionId: string, stripeSecret: string) {
  if (!stripeSecret) throw new Error("STRIPE_SECRET_KEY is not configured for recurring subscription verification.");
  const response = await fetch("https://api.stripe.com/v1/subscriptions/" + encodeURIComponent(subscriptionId), {
    headers: { Authorization: "Bearer " + stripeSecret },
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || !payload.id) {
    throw new Error(payload.error?.message || "Stripe subscription details could not be retrieved.");
  }
  return payload;
}

async function syncInformationProductSubscription(
  admin: any,
  subscription: any,
  forcedStatus?: string,
) {
  const subscriptionId = String(subscription?.id || "");
  if (!subscriptionId) throw new Error("Stripe subscription ID is missing.");

  const metadata = subscription.metadata || {};
  let order: any = null;
  if (metadata.order_id) {
    const result = await admin
      .from("information_product_orders")
      .select("*")
      .eq("id", String(metadata.order_id))
      .maybeSingle();
    if (result.error) throw result.error;
    order = result.data;
  }
  if (!order) {
    const lookup = await admin
      .from("information_product_subscriptions")
      .select("order_id")
      .eq("stripe_subscription_id", subscriptionId)
      .maybeSingle();
    if (lookup.error) throw lookup.error;
    if (lookup.data?.order_id) {
      const result = await admin.from("information_product_orders").select("*").eq("id", lookup.data.order_id).maybeSingle();
      if (result.error) throw result.error;
      order = result.data;
    }
  }
  if (!order) throw new Error("The purchase order linked to this Stripe subscription was not found.");

  if (
    metadata.user_id && String(metadata.user_id) !== String(order.user_id) ||
    metadata.product_id && String(metadata.product_id) !== String(order.product_id)
  ) {
    throw new Error("Stripe subscription metadata does not match the purchase order.");
  }

  const { data: product, error: productError } = await admin
    .from("information_products")
    .select("access_duration_days,pricing_method,subscription_interval,subscription_interval_count")
    .eq("id", order.product_id)
    .single();
  if (productError || !product) throw new Error("The subscribed information product was not found.");
  if (product.pricing_method !== "subscription") throw new Error("The Stripe subscription is linked to a non-subscription product.");

  const firstItem = subscription.items?.data?.[0] || {};
  const recurring = firstItem.price?.recurring || {};
  const interval = ["week","month","year"].includes(recurring.interval)
    ? recurring.interval
    : product.subscription_interval || "month";
  const intervalCount = Math.max(1, Math.min(12, Number(recurring.interval_count || product.subscription_interval_count) || 3));
  const currentPeriodStart = stripeTimestamp(subscription.current_period_start ?? firstItem.current_period_start);
  const currentPeriodEnd = stripeTimestamp(subscription.current_period_end ?? firstItem.current_period_end);
  const customerId = typeof subscription.customer === "string"
    ? subscription.customer
    : subscription.customer?.id || null;
  const status = forcedStatus || subscription.status || "incomplete";

  const { error: subscriptionError } = await admin
    .from("information_product_subscriptions")
    .upsert({
      user_id: order.user_id,
      product_id: order.product_id,
      order_id: order.id,
      stripe_subscription_id: subscriptionId,
      stripe_customer_id: customerId,
      status,
      billing_interval: interval,
      billing_interval_count: intervalCount,
      current_period_start: currentPeriodStart,
      current_period_end: currentPeriodEnd,
      cancel_at_period_end: Boolean(subscription.cancel_at_period_end),
      canceled_at: stripeTimestamp(subscription.canceled_at),
      updated_at: new Date().toISOString(),
    }, { onConflict: "stripe_subscription_id" });
  if (subscriptionError) throw subscriptionError;

  if (order.payment_status === "paid" && ["active","trialing","past_due"].includes(status)) {
    const fallbackDays = Number(product.access_duration_days || 90);
    const expiresAt = currentPeriodEnd || new Date(Date.now() + fallbackDays * 86400000).toISOString();
    const { error: entitlementError } = await admin
      .from("information_product_entitlements")
      .upsert({
        user_id: order.user_id,
        product_id: order.product_id,
        order_id: order.id,
        expires_at: expiresAt,
        access_status: "active",
      }, { onConflict: "order_id" });
    if (entitlementError) throw entitlementError;
  }

  if (["canceled","incomplete_expired","unpaid"].includes(status)) {
    const { error: revokeError } = await admin
      .from("information_product_entitlements")
      .update({ access_status: status === "canceled" ? "revoked" : "expired" })
      .eq("order_id", order.id);
    if (revokeError) throw revokeError;
  }

  return { order, product, currentPeriodEnd, status };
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
    const stripeApiSecret = Deno.env.get("STRIPE_SECRET_KEY") || "";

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
      const subscriptionId = typeof session.subscription === "string"
        ? session.subscription
        : session.subscription?.id || null;
      const isRecurring = session.mode === "subscription" || session.metadata?.pricing_method === "subscription";
      const { error: updateError } = await admin
        .from("information_product_orders")
        .update({
          payment_status: "paid",
          stripe_payment_intent_id: paymentIntent,
          stripe_subscription_id: subscriptionId,
          paid_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", order.id);
      if (updateError) return new Response("Could not record verified payment", { status: 500 });

      if (isRecurring) {
        if (!subscriptionId) return new Response("Stripe checkout completed without a subscription ID", { status: 400 });
        const subscription = await retrieveStripeSubscription(subscriptionId, stripeApiSecret);
        const synced = await syncInformationProductSubscription(admin, subscription);
        if (!["active","trialing"].includes(synced.status)) {
          return new Response("Initial subscription payment was recorded; awaiting Stripe subscription activation.");
        }
        return new Response("Verified recurring payment and subscription access activated.");
      }

      const { data: product } = await admin
        .from("information_products")
        .select("access_duration_days,pricing_method")
        .eq("id", order.product_id)
        .single();
      const days = product?.access_duration_days ?? null;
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
      return new Response("Verified one-time payment and customer access granted.");
    }

    if (["customer.subscription.created","customer.subscription.updated","customer.subscription.deleted"].includes(event.type)) {
      const subscription = event.data?.object;
      if (subscription?.metadata?.type !== "information_product") {
        return new Response("Subscription is not an information product; event ignored.");
      }
      const forcedStatus = event.type === "customer.subscription.deleted" ? "canceled" : undefined;
      await syncInformationProductSubscription(admin, subscription, forcedStatus);
      return new Response("Stripe subscription lifecycle recorded.");
    }

    if (event.type === "invoice.paid" || event.type === "invoice.payment_failed") {
      const invoice = event.data?.object;
      const subscriptionId = typeof invoice?.subscription === "string"
        ? invoice.subscription
        : invoice?.subscription?.id || null;
      if (subscriptionId) {
        if (event.type === "invoice.paid") {
          const subscription = await retrieveStripeSubscription(subscriptionId, stripeApiSecret);
          if (subscription?.metadata?.type !== "information_product") {
            return new Response("Subscription invoice is not for an information product; event ignored.");
          }
          await syncInformationProductSubscription(admin, subscription);
          return new Response("Recurring invoice payment recorded and subscription access refreshed.");
        }
        const { error: pastDueError } = await admin
          .from("information_product_subscriptions")
          .update({ status: "past_due", updated_at: new Date().toISOString() })
          .eq("stripe_subscription_id", subscriptionId);
        if (pastDueError) return new Response("Could not update subscription payment status", { status: 500 });
        return new Response("Subscription payment failure recorded; access remains limited to the paid-through period.");
      }
      return new Response("Invoice is not linked to an information product subscription.");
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
