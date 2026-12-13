import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowRight, AlertCircle, RefreshCw, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { adminApi } from "@/lib/backend";

type Signal = {
  id: string;
  title: string;
  details: string;
  signal_type: string;
  geography: string | null;
  source_url: string | null;
  supporting_reference?: string | null;
  status: string;
  created_at: string;
  reviewer_notes: string | null;
  reviewed_by?: string | null;
  reviewed_at?: string | null;
};

type Job = {
  id: string;
  job_type: string;
  status: string;
  provider: string | null;
  model_name: string | null;
  error_message: string | null;
  created_at: string;
  finished_at: string | null;
};

type Finding = {
  id: string;
  title: string;
  finding_text: string;
  finding_type: string;
  verification_status: string;
  publication_status: string;
  confidence: number | null;
  evidence_ids: string[];
  created_at: string;
};

type Source = {
  id: string;
  name: string;
  connection_status: string | null;
  last_acquisition_status: string | null;
  last_acquisition_at: string | null;
  last_acquisition_error: string | null;
  access_status: string;
  is_active: boolean;
};

type Health = {
  id: string;
  source_id: string;
  checked_at: string;
  status: string;
  http_status: number | null;
  response_time_ms: number | null;
  items_seen: number;
  error_message: string | null;
};

type CollectionJob = {
  id: string;
  source_id: string;
  status: string;
  items_seen: number;
  items_inserted: number;
  items_duplicates: number;
  items_skipped: number;
  error_message: string | null;
  created_at: string;
  finished_at: string | null;
};

type LoadResult<T> = { rows: T[]; error: string | null };
type Notice = { kind: "success" | "error" | "info"; text: string };
type ResearchPane = "signals" | "monitor" | "analysis" | "findings";

async function readTable<T>(table: string, query: string): Promise<LoadResult<T>> {
  try {
    const rows = await adminApi.table<T>(table, query);
    return { rows: rows || [], error: null };
  } catch (error) {
    return {
      rows: [],
      error: error instanceof Error ? error.message : "The table could not be loaded.",
    };
  }
}

const label = (value: string | null | undefined) =>
  (value || "not recorded").replaceAll("_", " ");

const date = (value: string | null | undefined) =>
  value ? new Date(value).toLocaleString() : "—";

const signalStatuses = [
  "submitted",
  "under_review",
  "requires_clarification",
  "accepted",
  "rejected",
];

export default function ResearchOperations({
  setNotice,
  onNavigate,
}: {
  setNotice: (notice: Notice) => void;
  onNavigate?: (tab: "intelligence" | "reports") => void;
}) {
  const [signals, setSignals] = useState<Signal[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [findings, setFindings] = useState<Finding[]>([]);
  const [sources, setSources] = useState<Source[]>([]);
  const [health, setHealth] = useState<Health[]>([]);
  const [collectionJobs, setCollectionJobs] = useState<CollectionJob[]>([]);
  const [loadErrors, setLoadErrors] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [analysingId, setAnalysingId] = useState<string | null>(null);
  const [pane, setPane] = useState<ResearchPane>("signals");
  const [signalSearch, setSignalSearch] = useState("");
  const [signalStatus, setSignalStatus] = useState("all");

  const load = useCallback(async () => {
    setLoading(true);
    const results = await Promise.all([
      readTable<Signal>("market_signal_contributions", "select=*&order=created_at.desc&limit=100"),
      readTable<Job>("research_analysis_jobs", "select=*&order=created_at.desc&limit=100"),
      readTable<Finding>("research_findings", "select=*&order=created_at.desc&limit=100"),
      readTable<Source>(
        "intelligence_sources",
        "select=id,name,connection_status,last_acquisition_status,last_acquisition_at,last_acquisition_error,access_status,is_active&order=name.asc&limit=500",
      ),
      readTable<Health>(
        "research_source_health_checks",
        "select=id,source_id,checked_at,status,http_status,response_time_ms,items_seen,error_message&order=checked_at.desc&limit=100",
      ),
      readTable<CollectionJob>(
        "intelligence_acquisition_jobs",
        "select=id,source_id,status,items_seen,items_inserted,items_duplicates,items_skipped,error_message,created_at,finished_at&order=created_at.desc&limit=50",
      ),
    ]);

    setSignals(results[0].rows);
    setJobs(results[1].rows);
    setFindings(results[2].rows);
    setSources(results[3].rows);
    setHealth(results[4].rows);
    setCollectionJobs(results[5].rows);

    const tableNames = [
      "Market Signal contributions",
      "Dipa analysis jobs",
      "Research findings",
      "registered sources",
      "source health history",
      "acquisition job history",
    ];
    setLoadErrors(
      results.flatMap((result, index) =>
        result.error ? [tableNames[index] + ": " + result.error] : [],
      ),
    );
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const reviewSignal = async (
    signal: Signal,
    status: "under_review" | "accepted" | "rejected" | "requires_clarification",
    reviewerNotes: string,
  ) => {
    setBusyId(signal.id);
    try {
      await adminApi.update("market_signal_contributions", "id=eq." + signal.id, {
        status,
        reviewed_at: new Date().toISOString(),
        reviewed_by: "System Manager",
        reviewer_notes: reviewerNotes.trim(),
      });
      setNotice({
        kind: "success",
        text:
          status === "accepted"
            ? "Market Signal accepted for internal research. It is not verified or published."
            : "Market Signal review status updated.",
      });
      await load();
    } catch (error) {
      setNotice({
        kind: "error",
        text: error instanceof Error ? error.message : "Could not update the Market Signal.",
      });
    } finally {
      setBusyId(null);
    }
  };

  const requestClarification = (signal: Signal) => {
    const reason = window.prompt(
      "What clarification or additional information is required from the contributor?",
    );
    if (!reason?.trim()) return;
    void reviewSignal(signal, "requires_clarification", reason);
  };

  const rejectSignal = (signal: Signal) => {
    const reason = window.prompt("Enter the reason this Market Signal is being rejected.");
    if (!reason?.trim()) return;
    void reviewSignal(signal, "rejected", reason);
  };

  const analyseSignal = async (signal: Signal) => {
    setAnalysingId(signal.id);
    try {
      const result = await adminApi.runDipaAnalysis({ contribution_id: signal.id });
      setNotice({
        kind: "success",
        text:
          "Dipa saved " +
          (result.findings_created || 0) +
          " draft finding(s). Each finding remains subject to evidence review.",
      });
      await load();
      setPane("analysis");
    } catch (error) {
      setNotice({
        kind: "error",
        text: error instanceof Error ? error.message : "Dipa analysis could not be completed.",
      });
    } finally {
      setAnalysingId(null);
    }
  };

  const moveFindingToReview = async (finding: Finding) => {
    try {
      await adminApi.update("research_findings", "id=eq." + finding.id, {
        publication_status: "review",
        reviewed_at: new Date().toISOString(),
        reviewed_by: "System Manager",
      });
      setNotice({
        kind: "success",
        text: "Finding moved to human review. Verification and publication remain separate decisions.",
      });
      await load();
    } catch (error) {
      setNotice({
        kind: "error",
        text: error instanceof Error ? error.message : "Could not update finding review status.",
      });
    }
  };

  const filteredSignals = useMemo(() => {
    const query = signalSearch.trim().toLowerCase();
    return signals.filter((signal) => {
      if (signalStatus !== "all" && signal.status !== signalStatus) return false;
      if (!query) return true;
      return [
        signal.title,
        signal.details,
        signal.signal_type,
        signal.geography || "",
        signal.reviewer_notes || "",
      ]
        .join(" ")
        .toLowerCase()
        .includes(query);
    });
  }, [signals, signalSearch, signalStatus]);

  const pendingSignals = signals.filter((signal) =>
    ["submitted", "under_review", "requires_clarification"].includes(signal.status),
  ).length;
  const failedAnalysisJobs = jobs.filter((job) => job.status === "failed").length;
  const findingsForReview = findings.filter(
    (finding) =>
      finding.publication_status === "draft" ||
      finding.publication_status === "review" ||
      finding.verification_status === "unverified",
  ).length;
  const approvedSources = sources.filter(
    (source) => source.is_active && source.access_status === "approved",
  ).length;
  const signalsAvailable = !loadErrors.some((error) => error.startsWith("Market Signal contributions:"));
  const jobsAvailable = !loadErrors.some((error) => error.startsWith("Dipa analysis jobs:"));
  const findingsAvailable = !loadErrors.some((error) => error.startsWith("Research findings:"));
  const sourcesAvailable = !loadErrors.some((error) => error.startsWith("registered sources:"));
  const collectionJobsAvailable = !loadErrors.some((error) => error.startsWith("acquisition job history:"));
  const healthAvailable = !loadErrors.some((error) => error.startsWith("source health history:"));

  const tabs: { id: ResearchPane; name: string }[] = [
    { id: "signals", name: "Market Signals" },
    { id: "monitor", name: "Research Monitor" },
    { id: "analysis", name: "Dipa Analysis" },
    { id: "findings", name: "Research Findings" },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">Research Operations</h2>
          <p className="text-sm text-muted-foreground">
            Review contributions, monitor collection activity and inspect Dipa analysis records.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
          <RefreshCw className="mr-2 h-4 w-4" />
          Refresh
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Market Signals awaiting review</p>
            <p className="text-2xl font-semibold">{signalsAvailable ? pendingSignals : "—"}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Approved active sources</p>
            <p className="text-2xl font-semibold">{sourcesAvailable ? approvedSources : "—"}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Dipa analysis jobs</p>
            <p className="text-2xl font-semibold">{jobsAvailable ? jobs.length : "—"}</p>
            <p className="text-xs text-muted-foreground">{jobsAvailable ? failedAnalysisJobs + " recorded failures" : "Job data unavailable"}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Findings requiring review</p>
            <p className="text-2xl font-semibold">{findingsAvailable ? findingsForReview : "—"}</p>
          </CardContent>
        </Card>
      </div>

      {loadErrors.length > 0 && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
          <div className="mb-2 flex items-center gap-2 font-medium">
            <AlertCircle className="h-4 w-4" />
            Some research records could not be loaded
          </div>
          <p className="mb-2 text-xs">
            Available datasets remain visible. This can occur when the additive research migration has not
            yet been applied to the connected AG-BI database.
          </p>
          <ul className="list-disc space-y-1 pl-5 text-xs">
            {loadErrors.map((error) => (
              <li key={error}>{error}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-wrap gap-2 border-b pb-3">
        {tabs.map((tabItem) => (
          <Button
            key={tabItem.id}
            size="sm"
            variant={pane === tabItem.id ? "default" : "outline"}
            onClick={() => setPane(tabItem.id)}
          >
            {tabItem.name}
          </Button>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/30 p-3">
        <p className="text-xs text-muted-foreground">
          Source approval and canonical intelligence records remain in the existing Intelligence &amp; Data
          workspace. Report drafting and release remain in the existing Research &amp; Reports workspace.
        </p>
        {onNavigate && (
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => onNavigate("intelligence")}>
              Source Manager &amp; Data <ArrowRight className="ml-1 h-3 w-3" />
            </Button>
            <Button size="sm" variant="outline" onClick={() => onNavigate("reports")}>
              Research &amp; Reports <ArrowRight className="ml-1 h-3 w-3" />
            </Button>
          </div>
        )}
      </div>

      {loading ? (
        <p className="py-8 text-center text-sm text-muted-foreground">
          Loading recorded research operations…
        </p>
      ) : (
        <>
          {pane === "signals" && (
            <Card>
              <CardHeader>
                <CardTitle>Market Signals &amp; Contributions</CardTitle>
                <CardDescription>
                  Contributions are private and remain unverified until supporting evidence is assessed.
                  Acceptance permits internal research; it does not verify or publish a claim.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  <label className="relative min-w-[220px] flex-1">
                    <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <input
                      aria-label="Search Market Signals"
                      value={signalSearch}
                      onChange={(event) => setSignalSearch(event.target.value)}
                      placeholder="Search contributions"
                      className="h-9 w-full rounded-md border bg-background pl-9 pr-3 text-sm"
                    />
                  </label>
                  <select
                    aria-label="Filter Market Signals by status"
                    value={signalStatus}
                    onChange={(event) => setSignalStatus(event.target.value)}
                    className="h-9 rounded-md border bg-background px-3 text-sm"
                  >
                    <option value="all">All statuses</option>
                    {signalStatuses.map((status) => (
                      <option key={status} value={status}>
                        {label(status)}
                      </option>
                    ))}
                  </select>
                </div>

                {filteredSignals.map((signal) => (
                  <div key={signal.id} className="space-y-2 rounded-lg border p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-medium">{signal.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {label(signal.signal_type)} · {signal.geography || "Location not supplied"} ·{" "}
                          {date(signal.created_at)}
                        </p>
                      </div>
                      <Badge variant={signal.status === "accepted" ? "default" : "outline"}>
                        {label(signal.status)}
                      </Badge>
                    </div>
                    <p className="whitespace-pre-wrap text-sm">{signal.details}</p>
                    {signal.source_url && (
                      <a
                        className="text-xs text-primary underline"
                        href={signal.source_url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Supporting source
                      </a>
                    )}
                    {signal.supporting_reference && (
                      <p className="text-xs text-muted-foreground">
                        Contributor reference: {signal.supporting_reference}
                      </p>
                    )}
                    {signal.reviewer_notes && (
                      <p className="rounded-md bg-muted/50 p-2 text-xs">
                        Review note: {signal.reviewer_notes}
                      </p>
                    )}
                    {["submitted", "under_review", "requires_clarification"].includes(signal.status) && (
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busyId === signal.id}
                          onClick={() =>
                            void reviewSignal(
                              signal,
                              "under_review",
                              "Placed in the System Manager review queue.",
                            )
                          }
                        >
                          Mark under review
                        </Button>
                        <Button
                          size="sm"
                          disabled={busyId === signal.id}
                          onClick={() =>
                            void reviewSignal(
                              signal,
                              "accepted",
                              "Accepted for internal research assessment. Verification remains pending.",
                            )
                          }
                        >
                          Accept for research
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busyId === signal.id}
                          onClick={() => requestClarification(signal)}
                        >
                          Request clarification
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          disabled={busyId === signal.id}
                          onClick={() => rejectSignal(signal)}
                        >
                          Reject
                        </Button>
                      </div>
                    )}
                    {signal.status === "accepted" && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={analysingId === signal.id}
                        onClick={() => void analyseSignal(signal)}
                      >
                        {analysingId === signal.id ? "Dipa analysing…" : "Analyse with Dipa"}
                      </Button>
                    )}
                  </div>
                ))}
                {!filteredSignals.length && (
                  <p className="py-4 text-sm text-muted-foreground">
                    {!signalsAvailable
                      ? "Market Signal records are unavailable. See the data-access warning above."
                      : signals.length
                        ? "No contributions match these filters."
                        : "No Market Signal contributions have been received."}
                  </p>
                )}
              </CardContent>
            </Card>
          )}

          {pane === "monitor" && (
            <div className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>Source Health</CardTitle>
                  <CardDescription>
                    Availability and collection outcomes recorded by the existing acquisition worker.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  {sources.map((source) => {
                    const recent = health.filter((item) => item.source_id === source.id).slice(0, 3);
                    return (
                      <div key={source.id} className="border-b py-3 last:border-0">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <p className="font-medium">{source.name}</p>
                            <p className="text-xs text-muted-foreground">
                              Access: {label(source.access_status)} · Last collection: {date(source.last_acquisition_at)}
                            </p>
                            {source.last_acquisition_error && (
                              <p className="mt-1 text-xs text-destructive">{source.last_acquisition_error}</p>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge variant={source.connection_status === "connected" ? "default" : "outline"}>
                              {label(source.connection_status)}
                            </Badge>
                            <Badge variant="outline">{label(source.last_acquisition_status)}</Badge>
                          </div>
                        </div>
                        {recent.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-2">
                            {recent.map((item) => (
                              <span
                                key={item.id}
                                className="rounded bg-muted px-2 py-1 text-[11px] text-muted-foreground"
                              >
                                {label(item.status)} · {date(item.checked_at)} ·{" "}
                                {item.response_time_ms === null ? "—" : item.response_time_ms + " ms"} ·{" "}
                                {item.items_seen} items
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                  {!healthAvailable && (
                    <p className="text-xs text-muted-foreground">Source health history unavailable. See the data-access warning above.</p>
                  )}
                  {healthAvailable && sources.length > 0 && health.length === 0 && (
                    <p className="text-xs text-muted-foreground">No source health checks have been recorded yet.</p>
                  )}
                  {!sources.length && (
                    <p className="text-sm text-muted-foreground">
                      {sourcesAvailable ? "No registered sources were returned by the database." : "Source registry unavailable. See the data-access warning above."}
                    </p>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Collection Job History</CardTitle>
                  <CardDescription>
                    Recorded scheduled and manual collection jobs, including duplicates, skipped items and failures.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  {collectionJobs.map((job) => {
                    const source = sources.find((item) => item.id === job.source_id);
                    return (
                      <div key={job.id} className="border-b py-3 last:border-0">
                        <div className="flex flex-wrap justify-between gap-2">
                          <p className="font-medium">{source?.name || job.source_id}</p>
                          <Badge variant={job.status === "failed" ? "destructive" : "outline"}>
                            {label(job.status)}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {date(job.created_at)} · {job.items_seen} seen · {job.items_inserted} new ·{" "}
                          {job.items_duplicates} duplicates · {job.items_skipped} skipped
                          {job.finished_at ? " · Finished " + date(job.finished_at) : ""}
                        </p>
                        {job.error_message && (
                          <p className="mt-1 text-xs text-destructive">{job.error_message}</p>
                        )}
                      </div>
                    );
                  })}
                  {!collectionJobs.length && (
                    <p className="text-sm text-muted-foreground">
                      {collectionJobsAvailable ? "No acquisition jobs have been recorded." : "Acquisition job history unavailable. See the data-access warning above."}
                    </p>
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          {pane === "analysis" && (
            <Card>
              <CardHeader>
                <CardTitle>Dipa Analysis Jobs</CardTitle>
                <CardDescription>
                  AI analysis records are auditable drafts. A successful model response does not establish factual verification.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {jobs.map((job) => (
                  <div key={job.id} className="border-b py-3 last:border-0">
                    <div className="flex flex-wrap justify-between gap-2">
                      <p className="font-medium">{label(job.job_type)}</p>
                      <Badge variant={job.status === "failed" ? "destructive" : "outline"}>
                        {label(job.status)}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {job.provider || "Provider not recorded"}
                      {job.model_name ? " · " + job.model_name : ""} · {date(job.created_at)}
                      {job.finished_at ? " · Finished " + date(job.finished_at) : ""}
                    </p>
                    {job.error_message && (
                      <p className="mt-1 text-xs text-destructive">{job.error_message}</p>
                    )}
                  </div>
                ))}
                {!jobs.length && (
                  <p className="text-sm text-muted-foreground">
                    {jobsAvailable ? "No Dipa analysis jobs have been recorded." : "Dipa analysis jobs unavailable. See the data-access warning above."}
                  </p>
                )}
              </CardContent>
            </Card>
          )}

          {pane === "findings" && (
            <Card>
              <CardHeader>
                <CardTitle>Research Findings</CardTitle>
                <CardDescription>
                  Model confidence and source verification are separate fields. Evidence-backed review is required before any finding can be released.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {findings.map((finding) => (
                  <div key={finding.id} className="space-y-2 border-b pb-3 last:border-0">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="font-medium">{finding.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {label(finding.finding_type)} · Model confidence:{" "}
                          {finding.confidence === null
                            ? "not supplied"
                            : Math.round(finding.confidence * 100) + "%"} ·{" "}
                          {date(finding.created_at)}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Badge variant="outline">{label(finding.verification_status)}</Badge>
                        <Badge variant="outline">{label(finding.publication_status)}</Badge>
                      </div>
                    </div>
                    <p className="whitespace-pre-wrap text-sm">{finding.finding_text}</p>
                    {finding.evidence_ids?.length > 0 ? (
                      <p className="break-all text-xs text-muted-foreground">
                        Evidence record IDs: {finding.evidence_ids.join(", ")}
                      </p>
                    ) : (
                      <p className="text-xs text-amber-700">No linked evidence IDs were retained for this finding.</p>
                    )}
                    {finding.publication_status === "draft" && (
                      <Button size="sm" variant="outline" onClick={() => void moveFindingToReview(finding)}>
                        Move to human review
                      </Button>
                    )}
                  </div>
                ))}
                {!findings.length && (
                  <p className="text-sm text-muted-foreground">
                    {findingsAvailable ? "No research findings have been recorded." : "Research findings unavailable. See the data-access warning above."}
                  </p>
                )}
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
