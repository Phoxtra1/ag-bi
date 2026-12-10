# Stripe Information Product Payments

## Supabase Edge Function secrets

Configure these in the Supabase project Edge Function secrets (never in Vite/browser env or Git):
- `STRIPE_SECRET_KEY` — Stripe secret API key for the project, use test key in test mode.
- `STRIPE_WEBHOOK_SECRET` — signing secret for the Stripe webhook endpoint below.
- `SITE_URL` — deployed Amineva Info Solution origin, for example `https://your-site.example`.
- Standard `SUPABASE_URL`, `SUPABASE_ANON_KEY` (or publishable key), and `SUPABASE_SERVICE_ROLE_KEY` must also be configured.

## Stripe webhook

Create a Stripe webhook destination pointing to:

`https://<supabase-project-ref>.supabase.co/functions/v1/stripe-information-products`

Subscribe to `checkout.session.completed`, `checkout.session.async_payment_succeeded`, and `charge.refunded`. Copy that endpoint's signing secret into `STRIPE_WEBHOOK_SECRET`. The function verifies the `Stripe-Signature` HMAC and timestamp against the raw request body; do not disable signature verification.

## Deploy

Apply migrations `202612100002_information_product_catalog.sql` and `202612100003_product_purchase_entitlements.sql`. Deploy `information-product-checkout`, `stripe-information-products`, and `information-product-access` Edge Functions. The Stripe webhook has JWT verification disabled at the gateway because Stripe does not send a customer JWT; the function performs Stripe signature validation itself. Checkout and product access still validate the authenticated Supabase customer token.

## Customer purchase and delivery

Directory product purchase button calls `information-product-checkout`. Checkout session metadata links the Stripe session to the user, product, and purchase order. The webhook grants the entitlement only after Stripe reports paid and the session metadata, amount, and currency match the order. Customer Dashboard lists paid orders and calls `information-product-access`, which checks the active entitlement and expiry before returning private `deliverable_content`. Product deliverable content is not granted to anonymous or ordinary authenticated directory reads.

Refund events mark orders refunded and revoke the linked product entitlement. Failed, incomplete, or return-page visits alone never grant access.

## Manual verification checklist

- Use Stripe test mode and a test customer/payment method.
- Confirm checkout creates a pending order before payment.
- Confirm successful Stripe webhook changes order to paid and creates one entitlement.
- Confirm Dashboard displays paid product and access endpoint returns its private content.
- Confirm a customer without entitlement receives HTTP 403.
- Confirm invalid webhook signature receives HTTP 401 and does not grant access.
- Confirm amount/currency/metadata mismatch does not grant access.
- Confirm refund webhook revokes entitlement.
- Configure Stripe live keys and production webhook only after test-mode checks pass.