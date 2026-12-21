# AG-BI — Amineva Global Business Intelligence

AG-BI is Amineva Global's business intelligence and information platform. It is being developed to acquire, organize, assess, verify and commercialize useful business and industry information.

The active product is a business information directory and intelligence marketplace supported by a customer workspace and an administrative operations centre.

## Product capabilities

- **Information Directory:** searchable business and industry intelligence, published records and commercial information products.
- **Customer Dashboard:** customer profile, service requests, reports, purchases, payment verification and product entitlements.
- **Info Services:** trade and supplier information, company/document/claim verification, and tailored business information requests.
- **System Manager:** source and intelligence record management, verification and publication review, product catalog, requests, appointments, quotations, payments, customer access and audit history.
- **Intelligence foundation:** sectors, subsectors, canonical business/entity profiles, source-backed evidence, relationship suggestions, immutable record versions, verification history and searchable structured records.
- **Automated intelligence acquisition:** scheduled RSS, Atom and permitted JSON API connectors, source-specific collection rules, extraction, rule-based classification, per-source deduplication, job monitoring and retry/recovery. New material remains unverified until reviewed.
- **Phase 3 processing:** business/entity identity profiles, evidence registers, human-reviewed AI relationship suggestions, automatic record version history, verification audit trails and full-text search indexing.
- **Commercial intelligence marketplace:** search-gated popular searches, public verified company/supplier profiles, confirmed buyer/seller intelligence, packaged datasets and reports, Stripe recurring subscriptions and customer-specific verified-intelligence alerts.
- **Predictive market analytics:** source-evidenced monthly market indicators, minimum-history checks, transparent trend forecasts, error measures and human-reviewed publication.
- **Scale and innovation model:** reusable sector/country data structures, institutional and enterprise access pathways, partner-led market expansion and measurable impact reporting.

## Active architecture

- React, TypeScript and Vite frontend.
- Supabase Auth and Postgres as the application backend.
- Supabase Edge Functions for privileged server-side operations and integrations.
- Lovable Cloud integration for the managed AI/auth experience.
- Stripe for information-product checkout and payment-confirmed entitlements.
- Paystack for the existing consultation/appointment payment flow.
- Resend for configured transactional email delivery.

The active application is mounted from `src/App.tsx`. The older Appwrite module system and its separate UI are retired and are not part of the active product architecture.

## Payment integrity

Do not replace or bypass the existing Stripe checkout, Stripe webhook/payment confirmation, order records or entitlement flow. Product access must continue to be granted only after server-side payment confirmation.

The existing Paystack appointment/consultation flow is separate and must also remain intact. See [Stripe information product payments](docs/STRIPE_INFORMATION_PRODUCT_PAYMENTS.md).

## Database and deployment

- Supabase migrations are maintained in `supabase/migrations/` and must be applied in chronological order.
- Edge Functions are maintained in `supabase/functions/`.
- Frontend public configuration belongs in deployment environment variables, not committed `.env` files.
- Never expose service-role keys, Stripe secret keys, webhook signing secrets, Paystack secret keys or other private credentials in browser code.
- Configure `GEMINI_API_KEY` as an AG-BI Edge Function secret to enable evidence-grounded AI entity relationship suggestions. Suggestions remain unverified until a human reviewer confirms them.
- Use `.env.example` as the local configuration template.

## Administration security

The `/admin` System Manager is entered through the existing Amineva Suite Console administrator gateway. Suite passes its short-lived signed SEAL session to the embedded AG-BI app; the `admin-desk` function validates the HMAC signature and expiry using `SEAL_SESSION_SECRET`. No second access-code prompt is shown. Configure the same `SEAL_SESSION_SECRET` value in the AGSuite and AG-BI Supabase Edge Function secrets. The admin desk also enforces its explicit table/method allowlist in `supabase/functions/_shared/admin-access-rules.ts`.

## Development

```bash
npm install
npm run dev
npm run lint
npm run build
```

## Product direction

AG-BI is not a general-purpose conspiracy, classified-information or universal research search product. Its direction is business and industry intelligence: supplier and buyer information, company profiles, trade and supply information, market developments, opportunities, risks and commercial datasets.

Automated acquisition now has a repository implementation. See [Automated Intelligence Acquisition](docs/INTELLIGENCE_ACQUISITION.md) for connector rules, secret configuration, deployment and operations. Additional connectors and richer extraction can be added source by source as access terms are approved.

See [Commercial Intelligence Marketplace](docs/COMMERCIAL_INTELLIGENCE_MARKETPLACE.md) for company profile publication rules, buyer/seller relationships, datasets/reports, recurring Stripe subscriptions, customer alerts and deployment configuration.


See [Innovation and Startup Application](docs/INNOVATION_STARTUP_APPLICATION.md) for the technology architecture, differentiation, scaling strategy, institutional access model, measurable impact framework and a draft innovation-led startup application.