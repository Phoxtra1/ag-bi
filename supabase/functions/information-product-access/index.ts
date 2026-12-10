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
    const auth = req.headers.get("Authorization") || "";
    if (!auth.startsWith("Bearer ")) return json({ error: "Sign in to access purchased information." }, 401);

    const identity = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
    const {
      data: { user },
      error,
    } = await identity.auth.getUser(auth.slice(7));
    if (error || !user) return json({ error: "Invalid customer session." }, 401);

    const body = await req.json();
    const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });

    // Mode 1: Verify completed Stripe checkout session server-side against Stripe API before granting entitlement
    if (body.action === "verify_checkout") {
      const sessionId = String(body.session_id || "").trim();
      if (!sessionId) return json({ error: "Checkout session reference is required." }, 400);
      const stripe = Deno.env.get("STRIPE_SECRET_KEY") || "";
      if (!stripe) return json({ error: "Stripe configuration missing on server." }, 503);

      const stripeRes = await fetch(`https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`, {
        headers: { Authorization: "Bearer " + stripe },
      });
      const session = await stripeRes.json().catch(() => null);
      if (!stripeRes.ok || !session) return json({ error: "Could not verify Stripe session." }, 400);
      if (session.payment_status !== "paid") {
        return json({ error: "Stripe has not confirmed payment for this session.", payment_status: session.payment_status }, 402);
      }

      const { data: order, error: orderErr } = await admin
        .from("information_product_orders")
        .select("*")
        .eq("stripe_checkout_session_id", session.id)
        .eq("user_id", user.id)
        .single();
      if (orderErr || !order) return json({ error: "Purchase order not found for this account." }, 404);

      if (
        session.metadata?.user_id !== user.id ||
        session.metadata?.order_id !== order.id ||
        session.metadata?.product_id !== order.product_id ||
        session.client_reference_id !== user.id
      ) {
        return json({ error: "Stripe session metadata mismatch." }, 403);
      }
      if (
        Number(session.amount_total) !== Math.round(Number(order.amount) * 100) ||
        String(session.currency).toUpperCase() !== String(order.currency).toUpperCase()
      ) {
        return json({ error: "Stripe payment amount or currency mismatch." }, 403);
      }

      const paymentIntent =
        typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id || null;

      if (order.payment_status !== "paid") {
        await admin
          .from("information_product_orders")
          .update({
            payment_status: "paid",
            stripe_payment_intent_id: paymentIntent,
            paid_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          })
          .eq("id", order.id);
      }

      const { data: product, error: prodErr } = await admin
        .from("information_products")
        .select("id,title,description,scope,delivery_format,pricing_method,access_duration_days,deliverable_content")
        .eq("id", order.product_id)
        .single();
      if (prodErr || !product) return json({ error: "Purchased product not found." }, 404);

      const days =
        product.access_duration_days ?? (product.pricing_method === "subscription" ? 90 : null);
      const expiresAt = days ? new Date(Date.now() + Number(days) * 86400000).toISOString() : null;

      await admin.from("information_product_entitlements").upsert(
        {
          user_id: user.id,
          product_id: product.id,
          order_id: order.id,
          expires_at: expiresAt,
          access_status: "active",
        },
        { onConflict: "order_id" },
      );

      return json({
        verified: true,
        entitled: true,
        product: {
          id: product.id,
          title: product.title,
          description: product.description,
          scope: product.scope,
          delivery_format: product.delivery_format,
          pricing_method: product.pricing_method,
          access_duration_days: days,
          expires_at: expiresAt,
          content: product.deliverable_content || {},
        },
      });
    }

    // Mode 2: Retrieve already-entitled product content
    const productId = String(body.product_id || "");
    if (!productId) return json({ error: "Product reference is required." }, 400);

    const { data: entitlements } = await admin
      .from("information_product_entitlements")
      .select("id,expires_at,access_status")
      .eq("user_id", user.id)
      .eq("product_id", productId)
      .eq("access_status", "active")
      .order("granted_at", { ascending: false })
      .limit(1);

    const entitlement = entitlements?.[0];
    if (!entitlement) return json({ error: "No active purchase entitlement was found for this product." }, 403);
    if (entitlement.expires_at && new Date(entitlement.expires_at).getTime() < Date.now()) {
      await admin.from("information_product_entitlements").update({ access_status: "expired" }).eq("id", entitlement.id);
      return json({ error: "Your subscription or product access period has expired." }, 403);
    }

    const { data: product, error: productError } = await admin
      .from("information_products")
      .select("id,title,description,scope,delivery_format,pricing_method,access_duration_days,deliverable_content")
      .eq("id", productId)
      .single();
    if (productError || !product) return json({ error: "Purchased information product was not found." }, 404);

    return json({
      entitled: true,
      product: {
        id: product.id,
        title: product.title,
        description: product.description,
        scope: product.scope,
        delivery_format: product.delivery_format,
        pricing_method: product.pricing_method,
        access_duration_days: product.access_duration_days,
        expires_at: entitlement.expires_at,
        content: product.deliverable_content || {},
      },
    });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Could not retrieve purchased information." }, 500);
  }
});
