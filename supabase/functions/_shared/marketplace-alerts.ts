export type AlertFrequency = "every_15_minutes" | "daily" | "weekly";

export function alertIsDue(
  frequency: AlertFrequency,
  lastCheckedAt: string | null,
  now: number,
): boolean {
  if (!lastCheckedAt) return true;
  const elapsed = now - new Date(lastCheckedAt).getTime();
  if (frequency === "every_15_minutes") return elapsed >= 14 * 60_000;
  if (frequency === "daily") return elapsed >= 23 * 60 * 60_000;
  return elapsed >= 6 * 24 * 60 * 60_000;
}

export function recordMatchesAlert(
  record: Record<string, unknown>,
  keywords: string[],
): boolean {
  if (!keywords.length) return true;
  const searchable = [
    record.title,
    record.summary,
    record.geography,
    record.country,
    record.business_type,
    record.product_category,
    record.information_category,
    record.sector_name,
    record.subsector_name,
  ].filter(Boolean).join(" ").toLowerCase();
  return keywords.some((term) => term.trim() && searchable.includes(term.toLowerCase().trim()));
}
