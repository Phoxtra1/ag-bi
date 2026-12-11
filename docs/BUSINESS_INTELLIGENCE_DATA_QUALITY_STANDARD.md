# Business Intelligence Data Quality and Verification Standard

## Purpose

AG-BI collects and organizes business and industry information for discovery, analysis and commercial use. Information quality, source transparency, lawful access and traceability are mandatory.

## Source controls

Every source must have:
- A source name, owner/publisher and canonical URL or API reference.
- A source category and relevant sector coverage.
- An access method and documented usage/licensing constraints.
- An active/paused/revoked status.
- Collection frequency, rate limits and last successful collection time where applicable.

Only public, authorized, licensed or otherwise permitted sources may be connected. Do not bypass access controls or collect restricted personal or confidential information.

## Record provenance

Every acquired record should retain:
- Original source reference and source record identifier where available.
- Collection timestamp and source publication/update timestamp where available.
- Collector/connector identifier and processing version.
- Extracted fields and links to source evidence.
- Record version and duplicate/entity-match references.

## Evidence and verification states

Use explicit states such as:
- **Unverified:** collected but not independently assessed.
- **Under review:** awaiting evidence assessment.
- **Corroborated:** supported by multiple sufficiently independent sources.
- **Verified:** checked against appropriate authoritative evidence for the specific claim.
- **Disputed:** credible sources conflict or a material challenge has been raised.
- **Outdated:** no longer sufficiently current for the intended use.
- **Rejected:** unreliable, out of scope or unsupported.

Verification applies to a specific claim or field, not automatically to every statement about an entity.

## AI processing

AI may extract, classify, summarize, compare, detect duplicates and propose relationships. It must not invent missing values, silently resolve conflicting evidence or convert inference into fact.

Generated summaries must preserve source links and distinguish facts, reported claims, estimates and analytical interpretation.

## Freshness and review

Collection frequency must reflect source update patterns, provider terms and technical limits. Records should carry last-checked dates and review schedules. Failed collection must not be represented as a successful refresh.

## Publication controls

Only records meeting the platform's publication requirements may appear in public directories or paid products. Internal evidence, private notes and restricted source credentials must remain inaccessible to customers.

Corrections and publication decisions must be logged with the reviewer, timestamp, reason and affected record version.
