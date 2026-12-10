// Server-side authorization rules for the Amineva Console System Manager role.
export function hasSystemManagerRole(metadata: unknown): boolean {
  if (!metadata || typeof metadata !== "object") return false;
  const claims = metadata as Record<string, unknown>;
  const role = String(claims.role || claims.system_role || "").toLowerCase();
  const roles = Array.isArray(claims.roles) ? claims.roles.map((value) => String(value).toLowerCase()) : [];
  return ["admin", "system_manager", "system manager"].includes(role) ||
    roles.some((value) => ["admin", "system_manager", "system manager"].includes(value));
}

const DESK_ACCESS: Record<string, string[]> = {
  GET: ["infoservice_requests", "info_discovery_requests", "invoices", "appointments", "appointment_slots", "infoservice_attachments", "payment_records", "reports", "profiles", "intelligence_sectors", "intelligence_sources", "intelligence_records", "information_products"],
  PATCH: ["infoservice_requests", "info_discovery_requests", "appointments", "invoices", "intelligence_sectors", "intelligence_sources", "intelligence_records", "information_products"],
  POST: ["invoices", "reports", "intelligence_sectors", "intelligence_sources", "intelligence_records", "information_products"],
};

export function deskAccessAllowed(method: string, table: string): boolean {
  return (DESK_ACCESS[method.toUpperCase()] ?? []).includes(table);
}
