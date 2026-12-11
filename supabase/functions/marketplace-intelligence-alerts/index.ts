import { createClient } from "npm:@supabase/supabase-js@2";
import { authenticateCronRequest } from "../_shared/cron-auth.ts";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

type Alert = {
  id: string;
  user_id: string;
  alert_name: string;
  keywords: string[];
  sector_id: string | null;
  record_types: string[];
  frequency: "every_15_minutes" | "daily" | "weekly";
  last_checked_at: string | null;
};

function isDue(alert: Alert, now: number): boolean {
  if (!alert.last_checked_at) return true;
  const elapsed = now - new Date(alert.last_checked_at).getTime();
  if (alert.frequency === "every_15_minutes") return elapsed >= 14 * 60_000;
  if (alert.frequency === "daily") return elapsed >= 23 * 60 * 60_000;
  return elapsed >= 6 * 24 * 60 * 60_000;
}

function matchesKeywords(record: Record<string, unknown>, keywords: string[]): boolean {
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
  return keywords.some((term) => searchable.includes(term.toLowerCase().trim()));
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const authError = authenticateCronRequest(req);
  if (authError) return authError;

  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey) return json({ error: "Marketplace alert backend configuration is incomplete." }, 503);

  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const now = new Date();
  const nowMs = now.getTime();
  const { data: alerts, error: alertError } = await admin
    .from("customer_intelligence_alerts")
    .select("id,user_id,alert_name,keywords,sector_id,record_types,frequency,last_checked_at")
    .eq("is_active", true)
    .order("created_at", { ascending: true })
    .limit(1000);
  if (alertError) return json({ error: alertError.message }, 500);

  let processed = 0;
  let notificationsCreated = 0;
  let matchedRecords = 0;
  const errors: Array<{ alert_id: string; error: string }> = [];

  for (const alert of (alerts || []) as Alert[]) {
    if (!isDue(alert, nowMs)) continue;

    const fallbackWindow = alert.frequency === "weekly" ? 7 : 1;
    const since = alert.last_checked_at
      ? new Date(alert.last_checked_at).toISOString()
      : new Date(nowMs - fallbackWindow * 24 * 60 * 60_000).toISOString();

    try {
      let query = admin
        .from("intelligence_records")
        .select("id,title,summary,sector_id,record_type,geography,country,business_type,product_category,information_category,published_at,updated_at")
        .eq("verification_status", "verified")
        .eq("publication_status", "published")
        .gte("published_at", since)
        .order("published_at", { ascending: false })
        .limit(250);

      if (alert.sector_id) query = query.eq("sector_id", alert.sector_id);
      if (alert.record_types?.length) query = query.in("record_type", alert.record_types);

      const { data: records, error: recordsError } = await query;
      if (recordsError) throw recordsError;

      const matches = (records || []).filter((record) => matchesKeywords(record, alert.keywords || []));
      if (matches.length) {
        const deliveries = matches.map((record) => ({
          alert_id: alert.id,
          record_id: record.id,
          user_id: alert.user_id,
        }));
        const { data: inserted, error: deliveryError } = await admin
          .from("customer_intelligence_alert_deliveries")
          .upsert(deliveries, {
            onConflict: "alert_id,record_id",
            ignoreDuplicates: true,
          })
          .select("record_id");
        if (deliveryError) throw deliveryError;

        const newIds = new Set((inserted || []).map((row) => row.record_id));
        const newMatches = matches.filter((record) => newIds.has(record.id));
        if (newMatches.length) {
          const notifications = newMatches.map((record) => ({
            user_id: alert.user_id,
            event_type: "intelligence_alert",
            title: "New intelligence matches your alert",
            message: record.title + ' matches "' + alert.alert_name + '".',
            link_tab: "alerts",
            related_id: record.id,
          }));
          const { error: notificationError } = await admin
            .from("customer_notifications")
            .insert(notifications);
          if (notificationError) throw notificationError;
          notificationsCreated += notifications.length;
          matchedRecords += newMatches.length;
        }
      }

      const { error: updateError } = await admin
        .from("customer_intelligence_alerts")
        .update({ last_checked_at: now.toISOString(), updated_at: now.toISOString() })
        .eq("id", alert.id);
      if (updateError) throw updateError;
      processed++;
    } catch (error) {
      errors.push({
        alert_id: alert.id,
        error: (error instanceof Error ? error.message : String(error)).slice(0, 1200),
      });
    }
  }

  return json({
    ok: errors.length === 0,
    alerts_checked: processed,
    records_matched: matchedRecords,
    notifications_created: notificationsCreated,
    errors,
  }, errors.length ? 207 : 200);
});
