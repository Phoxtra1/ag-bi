// Decides what the private admin code unlocks on /admin. Codes shorter than
// MIN_ADMIN_CODE_LENGTH are never accepted, and only the listed desk records can be read or changed.
export const MIN_ADMIN_CODE_LENGTH = 12;

export function adminCodeMatches(provided: unknown, expected: string | undefined | null): boolean {
  if (typeof provided !== "string" || !expected || expected.trim().length < MIN_ADMIN_CODE_LENGTH) return false;
  const a = new TextEncoder().encode(provided.trim());
  const b = new TextEncoder().encode(expected.trim());
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i += 1) diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return diff === 0;
}

const DESK_ACCESS: Record<string, string[]> = {
  GET: ["infoservice_requests", "info_discovery_requests", "invoices", "appointments", "appointment_slots", "infoservice_attachments", "payment_records", "reports", "profiles"],
  PATCH: ["infoservice_requests", "info_discovery_requests", "appointments", "invoices"],
  POST: ["invoices", "reports"],
};

export function deskAccessAllowed(method: string, table: string): boolean {
  return (DESK_ACCESS[method] ?? []).includes(table);
}
