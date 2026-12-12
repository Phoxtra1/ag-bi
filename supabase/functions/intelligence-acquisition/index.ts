import { createClient } from "npm:@supabase/supabase-js@2";
import { authenticateCronRequest } from "../_shared/cron-auth.ts";
import { buildAcquisitionRecords } from "../_shared/intelligence-acquisition.ts";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

type Job = {
  id: string;
  source_id: string;
  attempt_count: number;
  max_attempts: number;
};

async function processJobs(admin: ReturnType<typeof createClient>, jobs: Job[]) {
  const results: Array<Record<string, unknown>> = [];
  const { data: sectors, error: sectorError } = await admin
    .from("intelligence_sectors")
    .select("id,name,slug,description,is_active")
    .eq("is_active", true);
  if (sectorError) throw sectorError;

  for (const job of jobs) {
    const runId = crypto.randomUUID();
    const now = new Date().toISOString();
    const startedAt = Date.now();
    try {
      const { data: source, error: sourceError } = await admin
        .from("intelligence_sources")
        .select("*")
        .eq("id", job.source_id)
        .single();
      if (sourceError || !source) throw new Error(sourceError?.message || "The registered source no longer exists.");
      await admin
        .from("intelligence_sources")
        .update({
          last_acquisition_status: "running",
          last_acquisition_attempt_at: new Date().toISOString(),
          last_acquisition_error: null,
        })
        .eq("id", job.source_id);
      if (!source.is_active || source.access_status !== "approved" || !source.acquisition_enabled) {
        throw new Error("Source acquisition stopped because the source is no longer active, approved and enabled.");
      }
      if (!source.source_url || source.acquisition_mode !== "api") {
        throw new Error("An approved source URL and API acquisition mode are required.");
      }

      const prepared = await buildAcquisitionRecords(source, sectors || [], runId);
      let inserted = 0;
      if (prepared.records.length) {
        const { data, error } = await admin
          .from("intelligence_records")
          .upsert(prepared.records, {
            onConflict: "source_id,acquisition_key",
            ignoreDuplicates: true,
          })
          .select("id");
        if (error) throw error;
        inserted = data?.length || 0;
      }
      const duplicates = Math.max(0, prepared.records.length - inserted);
      const status = prepared.itemsSkipped > 0 ? "partial" : "succeeded";
      const metrics = {
        items_seen: prepared.itemsSeen,
        items_inserted: inserted,
        items_duplicates: duplicates,
        items_skipped: prepared.itemsSkipped,
      };

      const { error: jobUpdateError } = await admin
        .from("intelligence_acquisition_jobs")
        .update({ ...metrics, status, finished_at: now, updated_at: now, error_message: null })
        .eq("id", job.id);
      if (jobUpdateError) throw jobUpdateError;

      await admin
        .from("intelligence_sources")
        .update({
          connection_status: "connected",
          last_successful_update_at: now,
          last_acquisition_attempt_at: now,
          last_acquisition_at: now,
          last_acquisition_status: status,
          last_acquisition_error: null,
          last_acquisition_count: inserted,
        })
        .eq("id", source.id);

      await admin.from("research_source_health_checks").insert({
        source_id: source.id,
        status: status === "succeeded" ? "healthy" : "degraded",
        response_time_ms: Date.now() - startedAt,
        items_seen: prepared.itemsSeen,
        metadata: { job_id: job.id, items_inserted: inserted, items_duplicates: duplicates, items_skipped: prepared.itemsSkipped },
      }).then(() => undefined, () => undefined);

      results.push({ job_id: job.id, source_id: source.id, status, ...metrics });
    } catch (error) {
      const message = (error instanceof Error ? error.message : String(error)).slice(0, 1800);
      const terminal = job.attempt_count >= job.max_attempts;
      const status = terminal ? "failed" : "retry_wait";
      const retryMinutes = Math.min(60, 5 * Math.pow(2, Math.max(0, job.attempt_count - 1)));
      const retryAt = new Date(Date.now() + retryMinutes * 60_000).toISOString();
      await admin
        .from("intelligence_acquisition_jobs")
        .update({
          status,
          updated_at: new Date().toISOString(),
          next_retry_at: retryAt,
          finished_at: terminal ? new Date().toISOString() : null,
          error_message: message,
        })
        .eq("id", job.id);

      await admin
        .from("intelligence_sources")
        .update({
          connection_status: "error",
          last_acquisition_attempt_at: new Date().toISOString(),
          last_acquisition_status: status,
          last_acquisition_error: message,
        })
        .eq("id", job.source_id);

      await admin.from("research_source_health_checks").insert({
        source_id: job.source_id,
        status: "unavailable",
        response_time_ms: Date.now() - startedAt,
        error_code: terminal ? "collection_failed" : "collection_retry",
        error_message: message,
        metadata: { job_id: job.id, attempt_count: job.attempt_count },
      }).then(() => undefined, () => undefined);

      results.push({ job_id: job.id, source_id: job.source_id, status, error: message });
    }
  }
  return results;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const authError = authenticateCronRequest(req);
  if (authError) return authError;

  try {
    const url = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !serviceKey) return json({ error: "Acquisition worker backend configuration is incomplete." }, 503);

    const admin = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const body = await req.json().catch(() => ({}));

    const { data: recovered, error: recoveryError } = await admin.rpc(
      "recover_stale_intelligence_acquisition_jobs",
      { p_stale_minutes: 20 },
    );
    if (recoveryError) throw recoveryError;

    const { data: enqueued, error: enqueueError } = await admin.rpc(
      "enqueue_due_intelligence_acquisition_jobs",
      { p_limit: 25 },
    );
    if (enqueueError) throw enqueueError;

    const { data: jobs, error: claimError } = await admin.rpc(
      "claim_intelligence_acquisition_jobs",
      { p_limit: 3 },
    );
    if (claimError) throw claimError;

    const claimedJobs = (jobs || []) as Job[];
    const run = processJobs(admin, claimedJobs);
    if (body.background === true) {
      EdgeRuntime.waitUntil(run.catch((error) => console.error("Acquisition background worker failed:", error)));
      return json({
        accepted: true,
        recovered: Number(recovered || 0),
        enqueued: Number(enqueued || 0),
        claimed: claimedJobs.length,
      }, 202);
    }

    const results = await run;
    return json({
      ok: true,
      recovered: Number(recovered || 0),
      enqueued: Number(enqueued || 0),
      claimed: claimedJobs.length,
      results,
    });
  } catch (error) {
    console.error("Intelligence acquisition failed:", error);
    return json({ error: error instanceof Error ? error.message : "Acquisition worker failed." }, 500);
  }
});
