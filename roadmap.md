# AG-BI Roadmap

## Product direction

Build a business intelligence and information infrastructure that acquires, processes, assesses, verifies, organizes and commercializes business and industry information.

## Phase 1 — Architecture consolidation

- Keep one active React/TypeScript application architecture.
- Keep Supabase as the active application backend.
- Retire the legacy Appwrite module platform and its duplicate screens/functions.
- Preserve customer authentication, Info Services, customer dashboard, System Manager, Stripe payments, Paystack appointment payments, email delivery, database migrations and audit records.
- Enforce the System Manager access code server-side on every administrative request.
- Keep historical Supabase migrations intact; do not rewrite already-applied migrations.
- Align repository documentation with the business intelligence direction.

## Phase 2 — Automated intelligence acquisition

- Build source connector contracts and source-specific schedules.
- Prioritize official APIs, permitted feeds, licensed datasets and approved public sources.
- Add scheduled jobs, retry handling, rate-limit controls and acquisition logs.
- Extract, normalize, classify and deduplicate records.
- Retain source URLs, timestamps, collection metadata and licensing/usage constraints.
- Provide acquisition health and failure monitoring.

## Phase 3 — Intelligence processing and verification

- Match businesses, products, suppliers, buyers and related entities.
- Track evidence, provenance, confidence and contradictory claims.
- Introduce human review queues and auditable verification decisions.
- Maintain record versions, freshness indicators and review schedules.
- Prevent AI-generated inferences from being presented as verified facts.

## Phase 4 — Commercial intelligence marketplace

- Expand directory search and filters across sectors and subsectors.
- Package verified profiles, datasets, market briefs and industry reports.
- Preserve payment-confirmed delivery and customer entitlements.
- Add customer alerts, subscriptions and enterprise access where commercially justified.
- Measure product usage, customer demand and data quality.

## Phase 5 — Scale and innovation evidence

- Expand sector and country coverage.
- Develop time-series and predictive analysis only where sufficient evidence exists.
- Establish institutional, data-provider and industry partnerships.
- Measure automation coverage, freshness, accuracy, customer outcomes and revenue.
- Prepare technical and commercial evidence for suitable innovation-led startup programs.
