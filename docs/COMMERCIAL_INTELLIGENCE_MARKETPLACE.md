# Commercial Intelligence Marketplace

This phase turns selected, verified intelligence into searchable company profiles, buyer/seller intelligence, packaged datasets and reports, recurring subscriptions and customer-specific alerts. It extends the existing Information Directory, Central Intelligence Database, Product Manager, Customer Dashboard and Stripe checkout; it does not create a second customer or payment system.

## Information Directory search

The popular-search suggestions are hidden on first page load. Search results continue to filter live as a visitor types. The suggestions appear after the visitor submits a search using the Search button or Enter. Clearing the search filters resets the suggestions to the hidden state.

The directory also searches the public company/supplier profile views alongside the existing verified records and commercial product catalogue.

## Public company and supplier profiles

System Manager > Intelligence Data Management > Business & Entity Intelligence is the canonical registry for company and organization identity. A manager can assign a marketplace role (company, buyer, seller/supplier or buyer-and-seller), a public summary, product/service categories and deliberate visibility.

Turning visibility on does not immediately publish the profile. Public directory eligibility requires all of the following:

1. Entity type is business or organization.
2. Entity status is active.
3. Marketplace visibility is enabled and a marketplace role is selected.
4. The entity has at least one confirmed entity-to-record link.
5. The linked Central Intelligence Database record is verified and published.
6. The linked source evidence has been accepted by a reviewer before the link is confirmed.

Only sanitized fields appear publicly: business display name, public summary, buyer/seller role, product categories, website, sector, city/region/country and verification/publish dates. Internal registration numbers, contact records, unreviewed evidence, notes and source metadata are not exposed in the public view.

Buyer/seller pairings also require a confirmed relationship with accepted evidence and both parties must have profiles deliberately published with compatible roles. Relationship suggestions by themselves are not public buyer/seller intelligence.

To publish a profile, create/select the canonical entity, add source-backed evidence and select the related central record, review/accept the evidence, confirm the entity-record link, set its marketplace role and public summary, then enable visibility.

## Commercial product packaging

System Manager > Commercial Information Products manages the saleable catalogue. Existing product types remain: structured dataset, verified directory, industry report, market brief and sector subscription.

Each product can declare geographic coverage, covered start/end dates, record count, refresh frequency, methodology, scope and public sample preview. These descriptions are public catalogue metadata; the full deliverable remains protected behind the existing customer entitlement check.

Do not publish an unverified record as a paid information asset. Records linked to a product must continue to meet the existing verified and approved/published checks. Standalone compiled products still require human content review before publication.

## One-time access and recurring subscriptions

One-time purchases continue to use Stripe Checkout payment mode and the existing webhook-confirmed order/entitlement process.

Products whose pricing method is subscription now create real Stripe Checkout subscription sessions. The Product Manager configures a recurring interval (week, month or year) and interval count (1-12); the default is every three months. The access entitlement expires at the paid-through Stripe billing period end, not simply at an arbitrary frontend date.

After Stripe confirms checkout, the Stripe webhook retrieves and records the subscription, creates/refreshes the entitlement and handles later lifecycle events. Subscription updates and renewals are driven by `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid` and `invoice.payment_failed` webhook events. A failed recurring payment moves the subscription to past_due and does not extend the already-paid entitlement period. Cancellation/unpaid events revoke access.

Customers manage renewals and cancellation using the Stripe Billing Portal from Customer Dashboard > My Subscriptions > Manage billing. The portal only opens a subscription belonging to the signed-in customer.

### Stripe event configuration

Configure the existing `stripe-information-products` webhook endpoint to deliver:

- `checkout.session.completed`
- `checkout.session.async_payment_succeeded`
- `customer.subscription.created`
- `customer.subscription.updated`
- `customer.subscription.deleted`
- `invoice.paid`
- `invoice.payment_failed`
- `charge.refunded` (retain the existing refund event)

Keep `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` in Supabase Edge Function secrets. Never expose them in the browser or store them in product metadata.

## Customer-specific intelligence alerts

Customers can create, pause, resume and delete their own alert rules in Customer Dashboard > Intelligence Alerts. An alert may combine an industry sector, record types and one or more keywords. It supports every-15-minute, daily and weekly checking.

The scheduled worker runs every 15 minutes. It only searches intelligence records whose `verification_status` is verified and `publication_status` is published. Matches are delivered to the customer's existing in-app Notifications centre; an alert never unlocks a paid dataset or report.

Delivery receipts and customer notifications are written atomically through the service-role-only `deliver_customer_intelligence_alert` database function. This avoids losing or duplicating alert notifications when a scheduled job retries.

Email digests are not included in this phase. The customer notification centre is the configured delivery channel.

## Deployment

1. Apply `202612110002_commercial_intelligence_marketplace.sql` after the acquisition and Phase 3 migrations.
2. Deploy `information-product-checkout`, `stripe-information-products`, `information-product-billing-portal` and `marketplace-intelligence-alerts` Edge Functions.
3. Confirm `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `SITE_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` and the existing Supabase auth secrets are configured.
4. Add the Stripe subscription lifecycle and invoice events listed above to the existing webhook endpoint.
5. The marketplace alert scheduler reuses the existing Vault secrets named `project_url` and `lovable_cron_secret`; the matching `LOVABLE_CRON_SECRET` must already be set in Edge Function secrets.
6. Configure company roles and public summaries, accept source-backed evidence, confirm record links and publish only verified records before making profiles visible.
7. Package and publish products from System Manager, then test one-time payment and recurring subscription flows with Stripe test mode before enabling live prices.
8. Create customer alert rules and confirm notifications appear only for newly verified and published matching records.

The repository preview/build does not apply the Supabase migration, configure Stripe webhook events or update Edge Function secrets. The commercial features become operational after those deployment steps are completed.
