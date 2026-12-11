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
      return json({ error: "Secure Stripe checkout is not configured. Set Supabase Stripe and backend secrets." }, 503);
    }

    const auth = req.headers.get("Authorization") || "";
    if (!auth.startsWith("Bearer ")) return json({ error: "Sign in before purchasing information." }, 401);
    const identity = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
    const {
      data: { user },
      error: authError,
    } = await identity.auth.getUser(auth.slice(7));
    if (authError || !user) return json({ error: "Your session is invalid. Sign in again." }, 401);

    const input = await req.json();
    const productId = String(input.product_id || "");
    if (!productId) return json({ error: "Select an information product." }, 400);

    const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: product, error } = await admin
      .from("information_products")
      .select("id,title,slug,description,currency,price,pricing_method,access_duration_days,subscription_interval,subscription_interval_count,product_status")
      .eq("id", productId)
      .eq("product_status", "published")
      .single();
    if (error || !product) return json({ error: "This information product is not available for purchase." }, 404);
    if (product.pricing_method === "quote") {
      return json({ error: "This product requires a Service Request for scope and quotation." }, 400);
    }

    if (product.pricing_method === "subscription") {
      const { data: subscriptionRows, error: subscriptionLookupError } = await admin
        .from("information_product_subscriptions")
        .select("id,status,current_period_end")
        .eq("user_id", user.id)
        .eq("product_id", product.id)
        .in("status", ["active","trialing","past_due","unpaid","paused"])
        .order("created_at", { ascending: false })
        .limit(1);
      if (subscriptionLookupError) return json({ error: "Could not check your existing subscription. Please try again." }, 500);
      const existingSubscription = subscriptionRows?.[0];
      if (existingSubscription) {
        return json({
          already_subscribed: true,
          subscription_status: existingSubscription.status,
          manage_url: "/dashboard?tab=subscriptions",
        });
      }
    }

    const { data: ownedRows } = await admin
      .from("information_product_entitlements")
      .select("id,expires_at")
      .eq("user_id", user.id)
      .eq("product_id", product.id)
      .eq("access_status", "active")
      .limit(1);
    const activeOwned = ownedRows?.find((row: any) => !row.expires_at || new Date(row.expires_at).getTime() > Date.now());
    if (activeOwned) {
      return json({ already_owned: true, access_url: `/dashboard?tab=my-information&open=${encodeURIComponent(product.id)}` });
    }

    if (!user.email) return json({ error: "Your customer account needs a verified email address to start Stripe Checkout." }, 400);
    const site = (Deno.env.get("SITE_URL") || "").replace(/\/$/, "");
    if (!site) return json({ error: "SITE_URL is not configured for Stripe return URLs." }, 503);

    const amount = Math.round(Number(product.price) * 100);
    const currency = String(product.currency || "USD").toLowerCase();
    if (!Number.isFinite(amount) || amount < 50) {
      return json({ error: "Product price must be at least Stripe minimum charge ($0.50 USD)." }, 400);
    }

    const { data: order, error: orderError } = await admin
      .from("information_product_orders")
      .insert({
        user_id: user.id,
        product_id: product.id,
        amount: Number(product.price),
        currency: currency.toUpperCase(),
        payment_status: "pending",
      })
      .select("id")
      .single();
    if (orderError || !order) return json({ error: "Could not create a purchase record." }, 500);

    const isSub = product.pricing_method === "subscription";
    const subDays = product.access_duration_days || 90;
    const interval = ["week","month","year"].includes(product.subscription_interval)
      ? String(product.subscription_interval)
      : "month";
    const intervalCount = Math.max(1, Math.min(12, Number(product.subscription_interval_count) || 3));
    const intervalLabel = intervalCount === 1
      ? interval
      : interval === "month" && intervalCount === 3
        ? "quarter"
        : interval + "s × " + intervalCount;
    const itemDesc = isSub
      ? "Recurring sector intelligence subscription (" + intervalLabel + "; access entitlement " + subDays + " days): " + String(product.description || "")
      : String(product.description || "Amineva Info Solution Product");

    const params = new URLSearchParams();
    params.set("mode", isSub ? "subscription" : "payment");
    params.set(
      "success_url",
      `${site}/dashboard?purchase=success&session_id={CHECKOUT_SESSION_ID}&product_id=${encodeURIComponent(product.id)}`,
    );
    params.set("cancel_url", `${site}/directory?purchase=cancelled`);
    params.set("customer_email", user.email);
    params.set("client_reference_id", user.id);
    params.set("metadata[type]", "information_product");
    params.set("metadata[pricing_method]", product.pricing_method);
    params.set("metadata[user_id]", user.id);
    params.set("metadata[product_id]", product.id);
    params.set("metadata[order_id]", order.id);
    params.set("line_items[0][quantity]", "1");
    params.set("line_items[0][price_data][currency]", currency);
    params.set("line_items[0][price_data][unit_amount]", String(amount));
    params.set("line_items[0][price_data][product_data][name]", product.title);
    params.set("line_items[0][price_data][product_data][description]", itemDesc);
    if (isSub) {
      params.set("line_items[0][price_data][recurring][interval]", interval);
      params.set("line_items[0][price_data][recurring][interval_count]", String(intervalCount));
      params.set("subscription_data[metadata][type]", "information_product");
      params.set("subscription_data[metadata][user_id]", user.id);
      params.set("subscription_data[metadata][product_id]", product.id);
      params.set("subscription_data[metadata][order_id]", order.id);
    }

    const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: { Authorization: "Bearer " + stripe, "Content-Type": "application/x-www-form-urlencoded" },
      body: params.toString(),
    });
    const payload = await response.json();
    if (!response.ok || !payload.url) {
      await admin.from("information_product_orders").update({ payment_status: "failed" }).eq("id", order.id);
      return json({ error: payload.error?.message || "Stripe could not start checkout." }, 502);
    }

    const { error: updateError } = await admin
      .from("information_product_orders")
      .update({ stripe_checkout_session_id: payload.id })
      .eq("id", order.id);
    if (updateError) {
      return json({ error: "Stripe session created but purchase record could not be linked. Contact support before retrying." }, 500);
    }
    return json({ checkout_url: payload.url, order_id: order.id });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Checkout could not be initialized." }, 500);
  }
});
