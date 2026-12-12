# Research Operations

Research Operations extends the existing AG-BI System Manager and Information Directory. It does not replace the current customer workspace, intelligence repository, source registry, reports, marketplace, authentication or payment services.

## Seven-part operating model

1. **Internal Research Engine** — the existing scheduled acquisition worker collects from approved RSS, Atom and permitted JSON API sources. Collection is bounded, deduplicated and monitored. It does not bypass access controls.
2. **Source Manager** — the existing Intelligence Manager controls source registration, approval, connector settings and collection schedules.
3. **Intelligence Database** — the existing intelligence sectors, records, entities, aliases, evidence and version history remain the canonical repository.
4. **Market Signals** — customers may voluntarily submit market observations, buyer demand, supplier updates, price changes, trade updates, opportunities and risks from the Information Directory. Submissions are private and start as `submitted`; they are not public directory records.
5. **AI Analyst — Dipa** — the System Manager can run Gemini-backed analysis on an accepted Market Signal or an existing intelligence record. Dipa creates auditable analysis jobs and draft findings. Supplied text is treated as untrusted input. Evidence IDs are retained only when they match accepted evidence already stored for the record. Analysis does not itself verify or publish a claim.
6. **Research Monitor** — the System Manager shows the actual source acquisition status and historical source-health checks written by the acquisition worker. No uptime, volume or progress metrics are fabricated.
7. **Report Generator** — existing report creation, information products, Stripe checkout, payment-confirmed entitlements and customer delivery remain the report and commercial distribution path. A report-version table is provided for immutable snapshots as versioning is wired into report release.

## Review and publication rules

- Market Signal acceptance means it may enter internal research; it does not mean the claim is verified.
- Dipa findings are saved with `publication_status = draft`.
- Findings with no accepted evidence remain `unverified`.
- Human review is required before findings can be approved or published.
- Only the existing verified and approved publication workflow may expose content in the Information Directory.
- Customer-specific reports and private submissions are never exposed as public directory entries.

## Database additions

Migration: `supabase/migrations/202612120002_research_operations_and_market_signals.sql`

- `market_signal_contributions`
- `research_analysis_jobs`
- `research_findings`
- `research_source_health_checks`
- `research_report_versions`

The migration is additive and does not delete or rewrite existing records. Market Signal inserts are restricted to the authenticated contributor's own account. Operational tables are restricted to service-role access and the authenticated System Manager gateway.

## Dipa configuration

Set these as Supabase Edge Function secrets in the **AG-BI / Info Solution project**:

- `GEMINI_API_KEY` — required for Dipa analysis.
- `DIPA_GEMINI_MODEL` — optional model override; defaults to `gemini-2.5-flash`.

The Dipa action is invoked through the existing `admin-desk` function and requires the existing signed Amineva Suite System Manager session. Do not place the Gemini key in frontend environment variables or commit it to Git.

## Deployment order and safeguards

1. Confirm the correct Info Solution Supabase project and its migration history.
2. Inspect migration history before applying the new migration. The repository currently contains two older files with the same `202612110001` version prefix; resolve that history carefully without renaming an already-applied migration or rewriting deployed history.
3. Apply the new additive migration only to the confirmed Info Solution backend.
4. Deploy the updated `admin-desk` and `intelligence-acquisition` Edge Functions.
5. Configure the Dipa secrets above.
6. Verify a test Market Signal, admin review, Dipa job, draft finding and source-health event in the non-production environment before release.

Do not apply this migration to the DataLens Supabase project. Do not reset the database, replace payment functions, or merge this work into `main` before the review and backend checks are complete.
