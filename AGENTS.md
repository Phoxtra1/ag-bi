# Active application rules
- Use the active Cloud-backed application in `src/App.tsx`; legacy Appwrite screens are not the active routing tree, so changes must target the served experience.
- `/admin` has no login: aggregate counts are public, and customer records/staff actions go through the `admin-desk` function, which checks the `ADMIN_ACCESS_CODE` secret on every call and only allows the tables in `_shared/admin-access-rules.ts` — so nothing private is reachable without the code.
- Sign-in uses `src/lib/backend.ts` sessions; Google sign-in goes through the managed Lovable client and its session is adopted into that store, so both paths share one session.
- Generate availability server-side in bounded rolling windows, preserving existing slots and atomic capacity checks, so no browser can fabricate bookable inventory.
- Send appointment emails through the shared app-email sender with event-derived idempotency keys; scheduled retries must use managed cron authentication and only mark accepted messages as queued.
- Admin access is granted by adding an email to `public.admin_email_allowlist` (service-role only); triggers assign the admin role on sign-up or insert, so no client can self-promote.
