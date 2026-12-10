// Server-side authorization rules for the password-only System Manager.
export const MIN_ADMIN_CODE_LENGTH = 12;

export function adminCodeMatches(provided: unknown, expected: string | undefined | null): boolean {
  if (typeof provided !== "string" || typeof expected !== "string") return false;
  const candidate = provided.trim();
  const secret = expected.trim();
  if (secret.length < MIN_ADMIN_CODE_LENGTH || candidate.length !== secret.length) return false;
  const a = new TextEncoder().encode(candidate);
  const b = new TextEncoder().encode(secret);
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a[i] ^ b[i];
  return diff === 0;
}

const DESK_ACCESS: Record<string, string[]> = {
  GET: ["infoservice_requests", "info_discovery_requests", "invoices", "appointments", "appointment_slots", "infoservice_attachments", "payment_records", "reports", "profiles", "intelligence_sectors", "intelligence_sources", "intelligence_records"],
  PATCH: ["infoservice_requests", "info_discovery_requests", "appointments", "invoices", "intelligence_sectors", "intelligence_sources", "intelligence_records"],
  POST: ["invoices", "reports", "intelligence_sectors", "intelligence_sources", "intelligence_records"],
};

export function deskAccessAllowed(method: string, table: string): boolean {
  return (DESK_ACCESS[method.toUpperCase()] ?? []).includes(table);
}
