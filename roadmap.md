# AG-BI Roadmap

## Product direction

Build a business intelligence and information infrastructure that acquires, processes, assesses, verifies, organizes and commercializes business and industry information.

## Phase 1 — Architecture consolidation

- Keep one active React/TypeScript application architecture.
- Keep Supabase as the active application backend.
- Retire the legacy Appwrite module platform and its duplicate screens/functions.
- Preserve customer authentication, Info Services, customer dashboard, System Manager, Stripe payments, Paystack appointment payments, email delivery, database migrations and audit records.
- Use the existing Amineva Suite Console administrator gateway; do not add a second `/admin` access-code prompt.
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

- Create canonical business/entity profiles with normalized names, registration identifiers, sector and geographic attributes.
- Track source-backed evidence, provenance, publication dates, contradictory claims and evidence review status.
- Generate AI-assisted entity relationship suggestions from accepted evidence; keep suggestions unverified until a human reviewer confirms them.
- Introduce auditable verification decisions and evidence-linked review queues.
- Maintain immutable record snapshots, version numbers, freshness indicators and automatic review dates.
- Add structured full-text search across records and entity profiles.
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
