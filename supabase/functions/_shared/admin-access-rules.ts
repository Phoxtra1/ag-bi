// Server-side authorization rules for System Manager (supports both ADMIN_ACCESS_CODE and Console/user_roles).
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

export function hasSystemManagerRole(metadata: unknown): boolean {
  if (!metadata || typeof metadata !== "object") return false;
  const claims = metadata as Record<string, unknown>;
  const role = String(claims.role || claims.system_role || "").toLowerCase();
  const roles = Array.isArray(claims.roles) ? claims.roles.map((value) => String(value).toLowerCase()) : [];
  return ["admin", "system_manager", "system manager", "reviewer", "support"].includes(role) ||
    roles.some((value) => ["admin", "system_manager", "system manager", "reviewer", "support"].includes(value));
}

const DESK_ACCESS: Record<string, string[]> = {
  GET: [
    "infoservice_requests",
    "info_discovery_requests",
    "invoices",
    "appointments",
    "appointment_slots",
    "infoservice_attachments",
    "infoservice_messages",
    "request_activity",
    "payment_records",
    "reports",
    "profiles",
    "intelligence_sectors",
    "intelligence_subsectors",
    "intelligence_sources",
    "intelligence_records",
    "intelligence_verification_logs",
    "platform_audit_logs",
    "platform_contact_settings",
    "information_products",
    "information_product_orders",
    "information_product_entitlements",
    "customer_notifications",
    "business_investment_profiles",
    "industry_analysis_reports",
    "market_signals",
  ],
  PATCH: [
    "infoservice_requests",
    "info_discovery_requests",
    "appointments",
    "invoices",
    "reports",
    "profiles",
    "intelligence_sectors",
    "intelligence_subsectors",
    "intelligence_sources",
    "intelligence_records",
    "information_products",
    "information_product_entitlements",
    "platform_contact_settings",
    "business_investment_profiles",
    "industry_analysis_reports",
    "market_signals",
  ],
  POST: [
    "invoices",
    "reports",
    "request_activity",
    "intelligence_sectors",
    "intelligence_subsectors",
    "intelligence_sources",
    "intelligence_records",
    "information_products",
    "information_product_entitlements",
    "platform_audit_logs",
    "customer_notifications",
    "platform_contact_settings",
    "business_investment_profiles",
    "industry_analysis_reports",
    "market_signals",
  ],
  DELETE: [
    "industry_analysis_reports",
  ],
};

export function deskAccessAllowed(method: string, table: string): boolean {
  return (DESK_ACCESS[method.toUpperCase()] ?? []).includes(table);
}
