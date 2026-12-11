# Automated Intelligence Acquisition

This feature extends the existing Central Intelligence Database. It does not replace the source register, verification workflow, public directory or information-product catalogue.

## What runs automatically

- A Supabase Cron job invokes the acquisition Edge Function every five minutes.
- The worker enqueues active, approved sources whose source-specific interval is due.
- A durable Postgres job table tracks queued, running, retry, partial, successful and failed work.
- Workers claim jobs with row locking, process a small batch and recover stale work on later scheduler runs.
- RSS, Atom and JSON API connectors extract source items, apply source-specific rules, classify records and deduplicate items per source.
- Every collected item is stored as an unverified draft. This engine does not verify, approve or publish information.

## Source approval and connectors

A source must be active, have access status Approved, use API acquisition mode, have a valid HTTPS URL and have acquisition enabled. Public accessibility alone does not grant permission to collect, retain or republish content. Review the provider terms, API/feed policy, rate limits, attribution requirements and retention rules before enabling each source.

Supported connectors:

- RSS: RSS and compatible XML feeds.
- Atom: Atom XML feeds.
- JSON API: documented JSON endpoints with configurable field mapping.

The default interval is 360 minutes. Allowed intervals are 15 to 10,080 minutes. Each response is limited to 2 MB, each run processes at most 50 items per source, requests time out after 15 seconds and redirects are limited to three. HTTPS is required. The request host must match the registered source host or an explicitly permitted host in the source rules. Localhost, IP-literal hosts and local/internal hostnames are rejected.

## Source-specific JSON rules

Example JSON API rules (replace the field paths and host with the provider's documented API schema):

```json
{
  "max_items": 30,
  "sector_id": "UUID-FROM-INDUSTRY-SECTOR",
  "country": "Ghana",
  "include_keywords": ["supplier", "manufacturer", "market"],
  "exclude_keywords": ["job advert", "opinion"],
  "items_path": "data.results",
  "fields": {
    "title": "title",
    "summary": "description",
    "url": "url",
    "published_at": "published_at",
    "id": "id",
    "country": "country",
    "geography": "city"
  },
  "store_descriptions": true,
  "allowed_hosts": ["api.example.org"]
}
```

For RSS and Atom, item fields are extracted automatically. Keyword filters, sector selection, country, allowed hosts and maximum item count still apply. The feed item's link is stored as the evidence URL, or the registered feed URL is used when no item link is available.

For API authentication, keep the key in Supabase Edge Function secrets, never in source rules or database rows. Configure api_key_env to an environment variable matching ACQUISITION_*_API_KEY, and api_key_header to Authorization, X-Api-Key or Api-Key. The named secret must exist in the Edge Function environment before the source is enabled.

If a JSON API has no custom items_path or field map, the worker looks for a common results, items, data or entries array and standard title, description, url, published_at, id, country and city fields.

## Scheduler and secrets

The migration enables pg_cron, pg_net and Supabase Vault and schedules a dispatcher every five minutes. Create the following Vault secrets:

- project_url: the project's Supabase API URL.
- lovable_cron_secret: the exact same value configured as the LOVABLE_CRON_SECRET Edge Function secret.

The worker also requires the built-in SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY Edge Function secrets. Do not commit these values, expose them in browser code or place API keys in source rules.

The scheduled dispatcher does nothing until project_url and lovable_cron_secret exist in Vault. If LOVABLE_CRON_SECRET is not already configured, generate a strong random value and set that exact value as both the Edge Function secret and the Vault secret.

## Monitoring and recovery

The System Manager Sources & Feeds pane displays enabled sources, recent acquisition jobs, item counts, duplicates, retries and failures. Run acquisition now starts the worker. The scheduler runs every five minutes, while each source's interval controls its collection frequency.

Failed jobs are retried with increasing delays and stop after three attempts. A job still marked running after 20 minutes is recovered by the next scheduler run. Repeated failures should be reviewed against provider status, terms and rate limits before re-enabling the source.

Deduplication uses a stable SHA-256 key from the item's canonical URL, external ID or normalized title/date, scoped to the registered source. It prevents repeat ingestion from the same source; it does not imply that similar content from different providers is independent.

## Deployment sequence

1. Apply the new migration after the existing database migrations.
2. Deploy the intelligence-acquisition Edge Function, including both shared TypeScript dependencies.
3. Configure LOVABLE_CRON_SECRET as an Edge Function secret and store its matching value plus project_url in Supabase Vault.
4. Add any source-specific API-key secrets required by selected providers.
5. Register each source, review and approve its access terms, configure its connector, sector and collection rules, then enable acquisition.
6. Run acquisition from System Manager and confirm a successful job before relying on the recurring schedule.

Until the migration and Edge Function are deployed and Vault values are configured, Git contains the implementation but the live platform does not collect information.
