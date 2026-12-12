import React, { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { adminApi } from "@/lib/backend";

type Signal = {
  id: string; title: string; details: string; signal_type: string; geography: string | null;
  source_url: string | null; status: string; created_at: string; reviewer_notes: string | null;
};
type Job = { id: string; job_type: string; status: string; provider: string | null; model_name: string | null; error_message: string | null; created_at: string; finished_at: string | null };
type Finding = { id: string; title: string; finding_type: string; verification_status: string; publication_status: string; confidence: number | null; created_at: string };
type Source = { id: string; name: string; connection_status: string | null; last_acquisition_status: string | null; last_acquisition_at: string | null; last_acquisition_error: string | null; access_status: string; is_active: boolean };
type Health = { id: string; source_id: string; checked_at: string; status: string; http_status: number | null; response_time_ms: number | null; items_seen: number; error_message: string | null };
type CollectionJob = { id: string; source_id: string; status: string; items_seen: number; items_inserted: number; items_duplicates: number; items_skipped: number; error_message: string | null; created_at: string; finished_at: string | null };

const label = (value: string | null | undefined) => (value || "not recorded").replaceAll("_", " ");
const date = (value: string | null | undefined) => value ? new Date(value).toLocaleString() : "—";

export default function ResearchOperations({ setNotice }: { setNotice: (n: {kind:"success"|"error"|"info";text:string}) => void }) {
  const [signals, setSignals] = useState<Signal[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [findings, setFindings] = useState<Finding[]>([]);
  const [sources, setSources] = useState<Source[]>([]);
  const [health, setHealth] = useState<Health[]>([]);
  const [collectionJobs, setCollectionJobs] = useState<CollectionJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [analysingId, setAnalysingId] = useState<string | null>(null);
  const [pane, setPane] = useState<"signals"|"monitor"|"analysis"|"findings">("signals");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [s,j,f,src,h,cj] = await Promise.all([
        adminApi.table<Signal>("market_signal_contributions","select=*&order=created_at.desc&limit=100"),
        adminApi.table<Job>("research_analysis_jobs","select=*&order=created_at.desc&limit=100"),
        adminApi.table<Finding>("research_findings","select=*&order=created_at.desc&limit=100"),
        adminApi.table<Source>("intelligence_sources","select=id,name,connection_status,last_acquisition_status,last_acquisition_at,last_acquisition_error,access_status,is_active&order=name.asc&limit=500"),
        adminApi.table<Health>("research_source_health_checks","select=id,source_id,checked_at,status,http_status,response_time_ms,items_seen,error_message&order=checked_at.desc&limit=100"),
        adminApi.table<CollectionJob>("intelligence_acquisition_jobs","select=id,source_id,status,items_seen,items_inserted,items_duplicates,items_skipped,error_message,created_at,finished_at&order=created_at.desc&limit=50"),
      ]);
      setSignals(s || []); setJobs(j || []); setFindings(f || []); setSources(src || []); setHealth(h || []); setCollectionJobs(cj || []);
    } catch (error: any) {
      setNotice({kind:"error",text:error?.message || "Could not load research operations."});
    } finally { setLoading(false); }
  }, [setNotice]);

  useEffect(() => { void load(); }, [load]);

  const reviewSignal = async (signal: Signal, status: "under_review"|"accepted"|"rejected"|"requires_clarification") => {
    setBusyId(signal.id);
    try {
      await adminApi.update("market_signal_contributions",`id=eq.${signal.id}`,{
        status, reviewed_at: new Date().toISOString(), reviewed_by: "System Manager",
        reviewer_notes: status === "accepted" ? "Accepted for internal research assessment." : status.replaceAll("_"," "),
      });
      setNotice({kind:"success",text:"Market Signal review status updated."});
      await load();
    } catch (error: any) {
      setNotice({kind:"error",text:error?.message || "Could not update Market Signal."});
    } finally { setBusyId(null); }
  };

  const analyseSignal = async (signal: Signal) => {
    setAnalysingId(signal.id);
    try {
      const result = await adminApi.runDipaAnalysis({ contribution_id: signal.id });
      setNotice({kind:"success",text:`Dipa completed the evidence-limited analysis and saved ${result.findings_created || 0} draft finding(s). They still require human review.`});
      await load();
      setPane("analysis");
    } catch (error: any) {
      setNotice({kind:"error",text:error?.message || "Dipa analysis could not be completed."});
    } finally { setAnalysingId(null); }
  };

  const reviewFinding = async (finding: Finding, status: "review"|"rejected") => {
    try {
      await adminApi.update("research_findings", `id=eq.${finding.id}`, {
        publication_status: status, reviewed_at: new Date().toISOString(), reviewed_by: "System Manager",
      });
      setNotice({kind:"success",text:status==="review"?"Finding moved to human review.":"Finding rejected."});
      await load();
    } catch (error: any) { setNotice({kind:"error",text:error?.message || "Could not update finding review status."}); }
  };

  const pending = signals.filter(s => ["submitted","under_review","requires_clarification"].includes(s.status)).length;
  const failed = jobs.filter(j => j.status === "failed").length;
  const needsReview = findings.filter(f => f.publication_status === "review" || f.verification_status === "unverified").length;

  const tabs = [
    ["signals","Market Signals"],["monitor","Research Monitor"],["analysis","Dipa Analysis"],["findings","Research Findings"],
  ] as const;

  return <div className="space-y-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h2 className="text-xl font-semibold">Research Operations</h2><p className="text-sm text-muted-foreground">Internal research workflow, voluntary market contributions, source health and evidence review.</p></div>
      <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}><RefreshCw className="mr-2 h-4 w-4"/>Refresh</Button>
    </div>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Market Signals awaiting review</p><p className="text-2xl font-semibold">{signals.length ? pending : "0"}</p></CardContent></Card>
      <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Analysis jobs recorded</p><p className="text-2xl font-semibold">{jobs.length}</p></CardContent></Card>
      <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Analysis failures</p><p className="text-2xl font-semibold">{failed}</p></CardContent></Card>
      <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Findings requiring review</p><p className="text-2xl font-semibold">{needsReview}</p></CardContent></Card>
    </div>
    <div className="flex flex-wrap gap-2 border-b pb-3">
      {tabs.map(([id,name]) => <Button key={id} size="sm" variant={pane===id?"default":"outline"} onClick={()=>setPane(id)}>{name}</Button>)}
    </div>
    {loading ? <p className="py-8 text-center text-sm text-muted-foreground">Loading recorded research operations…</p> : <>
      {pane==="signals" && <Card><CardHeader><CardTitle>Voluntary Market Signals</CardTitle><CardDescription>Customer submissions remain private and unverified until reviewed. Acceptance does not automatically publish a claim.</CardDescription></CardHeader><CardContent className="space-y-3">
        {signals.map(s=><div key={s.id} className="rounded-lg border p-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="font-medium">{s.title}</p><p className="text-xs text-muted-foreground">{label(s.signal_type)} · {s.geography || "Location not supplied"} · {date(s.created_at)}</p></div><Badge variant={s.status==="accepted"?"default":"outline"}>{label(s.status)}</Badge></div>
          <p className="whitespace-pre-wrap text-sm">{s.details}</p>
          {s.source_url && <a className="text-xs text-primary underline" href={s.source_url} target="_blank" rel="noreferrer">Supporting source</a>}
          {["submitted","under_review","requires_clarification"].includes(s.status) && <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" disabled={busyId===s.id} onClick={()=>void reviewSignal(s,"under_review")}>Review</Button>
            <Button size="sm" disabled={busyId===s.id} onClick={()=>void reviewSignal(s,"accepted")}>Accept for research</Button>
            <Button size="sm" variant="destructive" disabled={busyId===s.id} onClick={()=>void reviewSignal(s,"rejected")}>Reject</Button>
          </div>}
          {s.status==="accepted" && <Button size="sm" variant="outline" disabled={analysingId===s.id} onClick={()=>void analyseSignal(s)}>{analysingId===s.id?"Dipa analysing…":"Analyse with Dipa"}</Button>}
        </div>)}
        {!signals.length && <p className="text-sm text-muted-foreground">No Market Signal submissions have been received.</p>}
      </CardContent></Card>}
      {pane==="monitor" && <><Card><CardHeader><CardTitle>Source Health & Collection Monitor</CardTitle><CardDescription>Displays source status saved by the acquisition worker. No synthetic uptime or collection figures.</CardDescription></CardHeader><CardContent className="space-y-2">
        {sources.map(s=>{const recent=health.filter(h=>h.source_id===s.id).slice(0,3);return <div key={s.id} className="border-b py-3"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="font-medium">{s.name}</p><p className="text-xs text-muted-foreground">Access: {label(s.access_status)} · Last collection: {date(s.last_acquisition_at)}</p>{s.last_acquisition_error && <p className="mt-1 text-xs text-destructive">{s.last_acquisition_error}</p>}</div><div className="flex items-center gap-2"><Badge variant={s.connection_status==="connected"?"default":"outline"}>{label(s.connection_status)}</Badge><Badge variant="outline">{label(s.last_acquisition_status)}</Badge></div></div>{recent.length>0 && <div className="mt-2 flex flex-wrap gap-2">{recent.map(h=><span key={h.id} className="rounded bg-muted px-2 py-1 text-[11px] text-muted-foreground">{label(h.status)} · {date(h.checked_at)} · {h.response_time_ms===null?"—":h.response_time_ms+" ms"} · {h.items_seen} items</span>)}</div>}</div>})}
        {!sources.length && <p className="text-sm text-muted-foreground">No registered sources found.</p>}
      </CardContent></Card>
      <Card><CardHeader><CardTitle>Collection Job History</CardTitle><CardDescription>Real scheduled and manual acquisition jobs, including counts and recorded errors.</CardDescription></CardHeader><CardContent className="space-y-2">
        {collectionJobs.map(j=>{const source=sources.find(s=>s.id===j.source_id);return <div key={j.id} className="border-b py-3"><div className="flex flex-wrap justify-between gap-2"><p className="font-medium">{source?.name || j.source_id}</p><Badge variant={j.status==="failed"?"destructive":"outline"}>{label(j.status)}</Badge></div><p className="text-xs text-muted-foreground">{date(j.created_at)} · {j.items_seen} seen · {j.items_inserted} new · {j.items_duplicates} duplicates · {j.items_skipped} skipped</p>{j.error_message && <p className="mt-1 text-xs text-destructive">{j.error_message}</p>}</div>})}
        {!collectionJobs.length && <p className="text-sm text-muted-foreground">No acquisition jobs have been recorded yet.</p>}
      </CardContent></Card></>}
      {pane==="analysis" && <Card><CardHeader><CardTitle>Dipa Analysis Queue</CardTitle><CardDescription>Auditable analysis jobs. The queue is empty until a permitted research task is submitted to the analysis worker.</CardDescription></CardHeader><CardContent className="space-y-2">
        {jobs.map(j=><div key={j.id} className="border-b py-3"><div className="flex flex-wrap justify-between gap-2"><p className="font-medium">{label(j.job_type)}</p><Badge variant={j.status==="failed"?"destructive":"outline"}>{label(j.status)}</Badge></div><p className="text-xs text-muted-foreground">{j.provider || "Provider not recorded"} {j.model_name ? "· "+j.model_name : ""} · {date(j.created_at)}</p>{j.error_message && <p className="mt-1 text-xs text-destructive">{j.error_message}</p>}</div>)}
        {!jobs.length && <p className="text-sm text-muted-foreground">No analysis jobs have been run yet.</p>}
      </CardContent></Card>}
      {pane==="findings" && <Card><CardHeader><CardTitle>Evidence-backed Research Findings</CardTitle><CardDescription>AI interpretations and observations are not publishable until reviewed and corroborated.</CardDescription></CardHeader><CardContent className="space-y-2">
        {findings.map(f=><div key={f.id} className="border-b py-3"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="font-medium">{f.title}</p><p className="text-xs text-muted-foreground">{label(f.finding_type)} · Confidence: {f.confidence===null?"not supplied":Math.round(f.confidence*100)+"%"} · {date(f.created_at)}</p></div><div className="flex gap-2"><Badge variant="outline">{label(f.verification_status)}</Badge><Badge variant="outline">{label(f.publication_status)}</Badge></div></div>{f.publication_status==="draft" && <div className="mt-2 flex gap-2"><Button size="sm" variant="outline" onClick={()=>void reviewFinding(f,"review")}>Move to human review</Button><Button size="sm" variant="destructive" onClick={()=>void reviewFinding(f,"rejected")}>Reject</Button></div>}</div>)}
        {!findings.length && <p className="text-sm text-muted-foreground">No research findings recorded.</p>}
      </CardContent></Card>}
    </>}
  </div>;
}
