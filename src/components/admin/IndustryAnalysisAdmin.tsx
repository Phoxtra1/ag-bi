import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  BarChart3,
  Cpu,
  Globe2,
  Lightbulb,
  Plus,
  RefreshCw,
  Save,
  Target,
  Trash2,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { adminApi } from "@/lib/backend";
import {
  INDUSTRY_REPORT_TYPES,
  type IndustryAnalysisReport,
  type IndustryCompetitor,
  type IndustryOpportunity,
  type IndustryOpportunityGap,
  type IndustryTechSolution,
} from "@/components/platform/types";

type EditorTab = "overview" | "landscape" | "opportunities" | "technology" | "publish";

const slugify = (v: string) =>
  v
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const emptyCompetitor = (): IndustryCompetitor => ({
  name: "",
  country: "",
  positioning: "",
  strengths: "",
  weaknesses: "",
  market_share_note: "",
});

const emptyOpportunity = (): IndustryOpportunity => ({
  title: "",
  description: "",
  target_segment: "",
  impact_level: "high",
});

const emptyGap = (): IndustryOpportunityGap => ({
  gap_title: "",
  current_state: "",
  unmet_need: "",
  barrier: "",
});

const emptyTech = (): IndustryTechSolution => ({
  gap_addressed: "",
  technology: "",
  adoption_approach: "",
  expected_impact: "",
  readiness_note: "",
});

const blankForm = () => ({
  title: "",
  slug: "",
  industry_name: "",
  sector_id: "",
  subsector: "",
  report_type: "full_industry_report",
  geography: "",
  country: "",
  executive_summary: "",
  highlightsText: "",
  info_gathering_notes: "",
  sources: [] as Array<{ institution: string; reference: string; url?: string }>,
  competitive_landscape: "",
  competitors: [] as IndustryCompetitor[],
  opportunities: [] as IndustryOpportunity[],
  opportunity_gaps: [] as IndustryOpportunityGap[],
  technology_solutions: [] as IndustryTechSolution[],
  recommendations: "",
  full_report_markdown: "",
  is_premium: false,
  linked_product_id: "",
  author_name: "Amineva Global Analysis Desk",
  publication_status: "draft",
});

export default function IndustryAnalysisAdmin({
  setNotice,
}: {
  setNotice: (n: { kind: "success" | "error" | "info"; text: string }) => void;
}) {
  const noticeRef = useRef(setNotice);
  noticeRef.current = setNotice;

  const [reports, setReports] = useState<IndustryAnalysisReport[]>([]);
  const [sectors, setSectors] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [tableMissing, setTableMissing] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editorTab, setEditorTab] = useState<EditorTab>("overview");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [form, setForm] = useState(blankForm);

  const load = useCallback(async () => {
    setLoading(true);
    setTableMissing(false);
    try {
      const [secs, prods] = await Promise.all([
        adminApi.table<any>("intelligence_sectors", "select=id,name&order=display_order.asc").catch(() => []),
        adminApi
          .table<any>("information_products", "select=id,title,product_type,product_status&order=created_at.desc")
          .catch(() => []),
      ]);
      setSectors(secs || []);
      setProducts(prods || []);
      try {
        const reps = await adminApi.table<IndustryAnalysisReport>(
          "industry_analysis_reports",
          "select=*&order=updated_at.desc&limit=200",
        );
        setReports(reps || []);
      } catch (err: any) {
        if (/does not exist|schema cache|404/i.test(String(err?.message || ""))) {
          setTableMissing(true);
          setReports([]);
        } else {
          throw err;
        }
      }
    } catch (err: any) {
      noticeRef.current({ kind: "error", text: err?.message || "Could not load Industry Analysis reports." });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function startNew() {
    setEditingId(null);
    setForm(blankForm());
    setEditorTab("overview");
  }

  function editReport(r: IndustryAnalysisReport) {
    setEditingId(r.id);
    setForm({
      title: r.title || "",
      slug: r.slug || "",
      industry_name: r.industry_name || "",
      sector_id: r.sector_id || "",
      subsector: r.subsector || "",
      report_type: r.report_type || "full_industry_report",
      geography: r.geography || "",
      country: r.country || "",
      executive_summary: r.executive_summary || "",
      highlightsText: Array.isArray(r.preview_highlights) ? r.preview_highlights.join("\n") : "",
      info_gathering_notes: r.info_gathering_notes || "",
      sources: Array.isArray(r.sources_summary) ? r.sources_summary : [],
      competitive_landscape: r.competitive_landscape || "",
      competitors: Array.isArray(r.competitors) ? r.competitors : [],
      opportunities: Array.isArray(r.opportunities) ? r.opportunities : [],
      opportunity_gaps: Array.isArray(r.opportunity_gaps) ? r.opportunity_gaps : [],
      technology_solutions: Array.isArray(r.technology_solutions) ? r.technology_solutions : [],
      recommendations: r.recommendations || "",
      full_report_markdown: r.full_report_markdown || "",
      is_premium: Boolean(r.is_premium),
      linked_product_id: r.linked_product_id || "",
      author_name: r.author_name || "Amineva Global Analysis Desk",
      publication_status: r.publication_status || "draft",
    });
    setEditorTab("overview");
  }

  async function save(e: React.FormEvent, overrideStatus?: string) {
    e.preventDefault();
    if (!form.title.trim() || !form.industry_name.trim()) {
      setNotice({ kind: "error", text: "Report title and industry are required." });
      return;
    }
    const nextStatus = overrideStatus || form.publication_status;
    setBusy(true);
    try {
      const payload = {
        title: form.title.trim(),
        slug: slugify(form.slug || form.title),
        industry_name: form.industry_name.trim(),
        sector_id: form.sector_id || null,
        subsector: form.subsector.trim() || null,
        report_type: form.report_type,
        geography: form.geography.trim() || null,
        country: form.country.trim() || null,
        executive_summary: form.executive_summary.trim(),
        preview_highlights: form.highlightsText
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean),
        info_gathering_notes: form.info_gathering_notes.trim() || null,
        sources_summary: form.sources.filter((s) => s.institution.trim() || s.reference.trim()),
        competitive_landscape: form.competitive_landscape.trim() || null,
        competitors: form.competitors.filter((c) => c.name.trim()),
        opportunities: form.opportunities.filter((o) => o.title.trim()),
        opportunity_gaps: form.opportunity_gaps.filter((g) => g.gap_title.trim()),
        technology_solutions: form.technology_solutions.filter((t) => t.technology.trim() || t.gap_addressed.trim()),
        recommendations: form.recommendations.trim() || null,
        full_report_markdown: form.full_report_markdown.trim() || null,
        is_premium: form.is_premium,
        linked_product_id: form.linked_product_id || null,
        author_name: form.author_name.trim() || "Amineva Global Analysis Desk",
        publication_status: nextStatus,
        last_verified_at: nextStatus === "published" ? new Date().toISOString() : null,
        published_at: nextStatus === "published" ? new Date().toISOString() : null,
      };
      if (editingId) {
        await adminApi.update("industry_analysis_reports", `id=eq.${editingId}`, payload);
      } else {
        await adminApi.insert("industry_analysis_reports", payload);
      }
      setNotice({
        kind: "success",
        text:
          nextStatus === "published"
            ? "Industry analysis report published to Information Directory."
            : editingId
              ? "Industry analysis report updated."
              : "Industry analysis draft saved.",
      });
      if (!editingId) startNew();
      await load();
    } catch (err: any) {
      setNotice({ kind: "error", text: err?.message || "Could not save industry analysis report." });
    } finally {
      setBusy(false);
    }
  }

  async function togglePublish(r: IndustryAnalysisReport) {
    const nextStatus = r.publication_status === "published" ? "draft" : "published";
    setBusy(true);
    try {
      await adminApi.update("industry_analysis_reports", `id=eq.${r.id}`, {
        publication_status: nextStatus,
        published_at: nextStatus === "published" ? new Date().toISOString() : r.published_at,
        last_verified_at: nextStatus === "published" ? new Date().toISOString() : r.last_verified_at,
      });
      setNotice({
        kind: "success",
        text: nextStatus === "published" ? `Published "${r.title}".` : `Moved "${r.title}" back to draft.`,
      });
      await load();
    } catch (err: any) {
      setNotice({ kind: "error", text: err?.message || "Could not update publication status." });
    } finally {
      setBusy(false);
    }
  }

  async function deleteReport(r: IndustryAnalysisReport) {
    if (!window.confirm(`Delete "${r.title}"? This cannot be undone.`)) return;
    setBusy(true);
    try {
      await adminApi.remove("industry_analysis_reports", `id=eq.${r.id}`);
      if (editingId === r.id) startNew();
      setNotice({ kind: "info", text: `Deleted "${r.title}".` });
      await load();
    } catch (err: any) {
      setNotice({ kind: "error", text: err?.message || "Could not delete report." });
    } finally {
      setBusy(false);
    }
  }

  const visibleReports = reports.filter((r) => statusFilter === "all" || r.publication_status === statusFilter);

  if (loading) {
    return <div className="py-10 text-center text-sm text-muted-foreground">Loading Industry Analysis &amp; Info Gathering…</div>;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-[#5935a8]" />
            <h2 className="text-xl font-semibold">Info Gathering &amp; Industry Analysis Reports</h2>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Conduct info gathering offline, analyze competitors, competitive landscape, opportunities, opportunity gaps,
            and technology adoption solutions across industries — then publish directly here.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={startNew}>
            <Plus className="mr-1.5 h-3.5 w-3.5" /> New Report
          </Button>
          <Button variant="outline" size="sm" onClick={() => void load()}>
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Refresh
          </Button>
        </div>
      </div>

      {tableMissing && (
        <div className="rounded-xl border border-[#eadcc3] bg-[#fffaf0] p-4 text-xs text-[#7a5821]">
          Run the latest SQL migration{" "}
          <code className="font-mono font-semibold">
            supabase/migrations/202612200001_info_gathering_trade_match_and_investment.sql
          </code>{" "}
          in your Supabase SQL Editor to enable the <code className="font-mono">industry_analysis_reports</code> table.
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Total Reports</p>
            <p className="text-2xl font-semibold">{reports.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Published Live</p>
            <p className="text-2xl font-semibold">
              {reports.filter((r) => r.publication_status === "published").length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Draft / Review</p>
            <p className="text-2xl font-semibold">
              {reports.filter((r) => ["draft", "review"].includes(r.publication_status)).length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Industries Covered</p>
            <p className="text-2xl font-semibold">
              {new Set(reports.map((r) => r.industry_name.toLowerCase())).size}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.35fr_0.65fr]">
        <Card>
          <CardHeader>
            <CardTitle>{editingId ? `Edit Report: ${form.title || "Untitled"}` : "Create & Publish Industry Report"}</CardTitle>
            <CardDescription>
              Structured cross-industry template covering competitive landscape, opportunity gaps, and technology maximization.
            </CardDescription>
            <div className="mt-3 flex flex-wrap gap-1.5 border-t pt-3">
              {(
                [
                  { id: "overview", label: "1. Info Gathering", icon: Globe2 },
                  { id: "landscape", label: "2. Competitors", icon: Users },
                  { id: "opportunities", label: "3. Opportunities & Gaps", icon: Target },
                  { id: "technology", label: "4. Tech Adoption", icon: Cpu },
                  { id: "publish", label: "5. Publish", icon: Lightbulb },
                ] as const
              ).map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setEditorTab(t.id)}
                    className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition ${
                      editorTab === t.id
                        ? "bg-[#241638] text-white"
                        : "border border-[#e7e0f0] bg-[#faf8fd] text-[#382052] hover:bg-[#f0ebf8]"
                    }`}
                  >
                    <Icon size={13} /> {t.label}
                  </button>
                );
              })}
            </div>
          </CardHeader>

          <CardContent>
            <form onSubmit={(e) => void save(e)} className="space-y-4">
              {editorTab === "overview" && (
                <div className="space-y-3">
                  <div className="grid gap-2 sm:grid-cols-2">
                    <label className="block text-xs font-medium">
                      Report Title *
                      <input
                        required
                        className="mt-1 h-9 w-full rounded border bg-background px-2.5 text-xs"
                        value={form.title}
                        onChange={(e) =>
                          setForm((p) => ({
                            ...p,
                            title: e.target.value,
                            slug: editingId ? p.slug : p.slug || slugify(e.target.value),
                          }))
                        }
                        placeholder="e.g. West Africa Cold-Chain Opportunity Gap & Tech Report"
                      />
                    </label>
                    <label className="block text-xs font-medium">
                      Slug
                      <input
                        className="mt-1 h-9 w-full rounded border bg-background px-2.5 text-xs font-mono"
                        value={form.slug}
                        onChange={(e) => setForm((p) => ({ ...p, slug: slugify(e.target.value) }))}
                        placeholder="auto-generated-from-title"
                      />
                    </label>
                  </div>

                  <div className="grid gap-2 sm:grid-cols-3">
                    <label className="block text-xs font-medium">
                      Industry (cross-industry) *
                      <input
                        required
                        list="ia-industry-options"
                        className="mt-1 h-9 w-full rounded border bg-background px-2.5 text-xs"
                        value={form.industry_name}
                        onChange={(e) => {
                          const name = e.target.value;
                          const match = sectors.find((s) => s.name.toLowerCase() === name.toLowerCase());
                          setForm((p) => ({ ...p, industry_name: name, sector_id: match?.id || p.sector_id }));
                        }}
                        placeholder="Any industry (e.g. Manufacturing, Agro-Processing)"
                      />
                      <datalist id="ia-industry-options">
                        {sectors.map((s) => (
                          <option key={s.id} value={s.name} />
                        ))}
                      </datalist>
                    </label>
                    <label className="block text-xs font-medium">
                      Subsector / Niche
                      <input
                        className="mt-1 h-9 w-full rounded border bg-background px-2.5 text-xs"
                        value={form.subsector}
                        onChange={(e) => setForm((p) => ({ ...p, subsector: e.target.value }))}
                        placeholder="e.g. Packaging, Cold Storage"
                      />
                    </label>
                    <label className="block text-xs font-medium">
                      Report Type
                      <select
                        className="mt-1 h-9 w-full rounded border bg-background px-2 text-xs"
                        value={form.report_type}
                        onChange={(e) => setForm((p) => ({ ...p, report_type: e.target.value }))}
                      >
                        {INDUSTRY_REPORT_TYPES.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div className="grid gap-2 sm:grid-cols-2">
                    <label className="block text-xs font-medium">
                      Region / Geography
                      <input
                        className="mt-1 h-9 w-full rounded border bg-background px-2.5 text-xs"
                        value={form.geography}
                        onChange={(e) => setForm((p) => ({ ...p, geography: e.target.value }))}
                        placeholder="e.g. West Africa, Sub-Saharan Africa, Global"
                      />
                    </label>
                    <label className="block text-xs font-medium">
                      Country (optional)
                      <input
                        className="mt-1 h-9 w-full rounded border bg-background px-2.5 text-xs"
                        value={form.country}
                        onChange={(e) => setForm((p) => ({ ...p, country: e.target.value }))}
                        placeholder="e.g. Ghana"
                      />
                    </label>
                  </div>

                  <label className="block text-xs font-medium">
                    Executive Summary *
                    <textarea
                      rows={3}
                      className="mt-1 w-full rounded border bg-background p-2.5 text-xs"
                      value={form.executive_summary}
                      onChange={(e) => setForm((p) => ({ ...p, executive_summary: e.target.value }))}
                      placeholder="Concise summary of the industry findings, key opportunity gap, and tech takeaway."
                    />
                  </label>

                  <label className="block text-xs font-medium">
                    Key Highlights (one bullet per line — visible in public preview)
                    <textarea
                      rows={3}
                      className="mt-1 w-full rounded border bg-background p-2.5 text-xs"
                      value={form.highlightsText}
                      onChange={(e) => setForm((p) => ({ ...p, highlightsText: e.target.value }))}
                      placeholder={"Top 3 players hold 60% of urban capacity\nRural cold-chain gap exceeds 45%\nSolar-hybrid IoT cooling cuts loss by ~30%"}
                    />
                  </label>

                  <label className="block text-xs font-medium">
                    Manual Info Gathering Notes &amp; Methodology
                    <textarea
                      rows={3}
                      className="mt-1 w-full rounded border bg-background p-2.5 text-xs"
                      value={form.info_gathering_notes}
                      onChange={(e) => setForm((p) => ({ ...p, info_gathering_notes: e.target.value }))}
                      placeholder="Describe how information was gathered manually (interviews, trade filings, market visits, institutional reports)..."
                    />
                  </label>

                  <div className="space-y-2 rounded-lg border bg-[#faf8fd] p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#382052]">Sources Cited ({form.sources.length})</span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          setForm((p) => ({ ...p, sources: [...p.sources, { institution: "", reference: "", url: "" }] }))
                        }
                      >
                        <Plus className="mr-1 h-3 w-3" /> Add Source
                      </Button>
                    </div>
                    {form.sources.map((src, idx) => (
                      <div key={idx} className="grid gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]">
                        <input
                          className="h-8 rounded border bg-white px-2 text-xs"
                          placeholder="Institution / Source"
                          value={src.institution}
                          onChange={(e) =>
                            setForm((p) => ({
                              ...p,
                              sources: p.sources.map((x, i) => (i === idx ? { ...x, institution: e.target.value } : x)),
                            }))
                          }
                        />
                        <input
                          className="h-8 rounded border bg-white px-2 text-xs"
                          placeholder="Document / Field Reference"
                          value={src.reference}
                          onChange={(e) =>
                            setForm((p) => ({
                              ...p,
                              sources: p.sources.map((x, i) => (i === idx ? { ...x, reference: e.target.value } : x)),
                            }))
                          }
                        />
                        <input
                          className="h-8 rounded border bg-white px-2 text-xs"
                          placeholder="URL (optional)"
                          value={src.url || ""}
                          onChange={(e) =>
                            setForm((p) => ({
                              ...p,
                              sources: p.sources.map((x, i) => (i === idx ? { ...x, url: e.target.value } : x)),
                            }))
                          }
                        />
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => setForm((p) => ({ ...p, sources: p.sources.filter((_, i) => i !== idx) }))}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-destructive" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {editorTab === "landscape" && (
                <div className="space-y-3">
                  <label className="block text-xs font-medium">
                    Competitive Landscape Overview
                    <textarea
                      rows={4}
                      className="mt-1 w-full rounded border bg-background p-2.5 text-xs"
                      value={form.competitive_landscape}
                      onChange={(e) => setForm((p) => ({ ...p, competitive_landscape: e.target.value }))}
                      placeholder="Summarize market structure, concentration, local vs international players, pricing dynamics, and entry intensity..."
                    />
                  </label>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#382052]">Competitors ({form.competitors.length})</span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setForm((p) => ({ ...p, competitors: [...p.competitors, emptyCompetitor()] }))}
                      >
                        <Plus className="mr-1 h-3 w-3" /> Add Competitor
                      </Button>
                    </div>
                    {form.competitors.map((c, idx) => (
                      <div key={idx} className="space-y-2 rounded-lg border bg-[#faf8fd] p-3">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#5935a8]">
                            Competitor #{idx + 1}
                          </span>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              setForm((p) => ({ ...p, competitors: p.competitors.filter((_, i) => i !== idx) }))
                            }
                          >
                            <Trash2 className="h-3.5 w-3.5 text-destructive" />
                          </Button>
                        </div>
                        <div className="grid gap-2 sm:grid-cols-3">
                          <input
                            className="h-8 rounded border bg-white px-2 text-xs"
                            placeholder="Company / Player Name"
                            value={c.name}
                            onChange={(e) =>
                              setForm((p) => ({
                                ...p,
                                competitors: p.competitors.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)),
                              }))
                            }
                          />
                          <input
                            className="h-8 rounded border bg-white px-2 text-xs"
                            placeholder="Country / Origin"
                            value={c.country || ""}
                            onChange={(e) =>
                              setForm((p) => ({
                                ...p,
                                competitors: p.competitors.map((x, i) => (i === idx ? { ...x, country: e.target.value } : x)),
                              }))
                            }
                          />
                          <input
                            className="h-8 rounded border bg-white px-2 text-xs"
                            placeholder="Est. Share / Scale Note"
                            value={c.market_share_note || ""}
                            onChange={(e) =>
                              setForm((p) => ({
                                ...p,
                                competitors: p.competitors.map((x, i) =>
                                  i === idx ? { ...x, market_share_note: e.target.value } : x,
                                ),
                              }))
                            }
                          />
                        </div>
                        <input
                          className="h-8 w-full rounded border bg-white px-2 text-xs"
                          placeholder="Positioning / Target Customers"
                          value={c.positioning || ""}
                          onChange={(e) =>
                            setForm((p) => ({
                              ...p,
                              competitors: p.competitors.map((x, i) =>
                                i === idx ? { ...x, positioning: e.target.value } : x,
                              ),
                            }))
                          }
                        />
                        <div className="grid gap-2 sm:grid-cols-2">
                          <input
                            className="h-8 rounded border bg-white px-2 text-xs"
                            placeholder="Strengths"
                            value={c.strengths || ""}
                            onChange={(e) =>
                              setForm((p) => ({
                                ...p,
                                competitors: p.competitors.map((x, i) =>
                                  i === idx ? { ...x, strengths: e.target.value } : x,
                                ),
                              }))
                            }
                          />
                          <input
                            className="h-8 rounded border bg-white px-2 text-xs"
                            placeholder="Weaknesses / Limitations"
                            value={c.weaknesses || ""}
                            onChange={(e) =>
                              setForm((p) => ({
                                ...p,
                                competitors: p.competitors.map((x, i) =>
                                  i === idx ? { ...x, weaknesses: e.target.value } : x,
                                ),
                              }))
                            }
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {editorTab === "opportunities" && (
                <div className="space-y-5">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#382052]">
                        Identified Opportunities ({form.opportunities.length})
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          setForm((p) => ({ ...p, opportunities: [...p.opportunities, emptyOpportunity()] }))
                        }
                      >
                        <Plus className="mr-1 h-3 w-3" /> Add Opportunity
                      </Button>
                    </div>
                    {form.opportunities.map((o, idx) => (
                      <div key={idx} className="space-y-2 rounded-lg border bg-[#faf8fd] p-3">
                        <div className="grid gap-2 sm:grid-cols-[1fr_140px_110px_auto]">
                          <input
                            className="h-8 rounded border bg-white px-2 text-xs"
                            placeholder="Opportunity Title"
                            value={o.title}
                            onChange={(e) =>
                              setForm((p) => ({
                                ...p,
                                opportunities: p.opportunities.map((x, i) =>
                                  i === idx ? { ...x, title: e.target.value } : x,
                                ),
                              }))
                            }
                          />
                          <input
                            className="h-8 rounded border bg-white px-2 text-xs"
                            placeholder="Target Segment"
                            value={o.target_segment || ""}
                            onChange={(e) =>
                              setForm((p) => ({
                                ...p,
                                opportunities: p.opportunities.map((x, i) =>
                                  i === idx ? { ...x, target_segment: e.target.value } : x,
                                ),
                              }))
                            }
                          />
                          <select
                            className="h-8 rounded border bg-white px-2 text-xs"
                            value={o.impact_level || "high"}
                            onChange={(e) =>
                              setForm((p) => ({
                                ...p,
                                opportunities: p.opportunities.map((x, i) =>
                                  i === idx ? { ...x, impact_level: e.target.value as any } : x,
                                ),
                              }))
                            }
                          >
                            <option value="high">High Impact</option>
                            <option value="medium">Medium Impact</option>
                            <option value="low">Low Impact</option>
                          </select>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              setForm((p) => ({ ...p, opportunities: p.opportunities.filter((_, i) => i !== idx) }))
                            }
                          >
                            <Trash2 className="h-3.5 w-3.5 text-destructive" />
                          </Button>
                        </div>
                        <textarea
                          rows={2}
                          className="w-full rounded border bg-white p-2 text-xs"
                          placeholder="Describe the market opportunity and evidence..."
                          value={o.description}
                          onChange={(e) =>
                            setForm((p) => ({
                              ...p,
                              opportunities: p.opportunities.map((x, i) =>
                                i === idx ? { ...x, description: e.target.value } : x,
                              ),
                            }))
                          }
                        />
                      </div>
                    ))}
                  </div>

                  <div className="space-y-2 border-t pt-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#382052]">
                        Opportunity Gaps ({form.opportunity_gaps.length})
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          setForm((p) => ({ ...p, opportunity_gaps: [...p.opportunity_gaps, emptyGap()] }))
                        }
                      >
                        <Plus className="mr-1 h-3 w-3" /> Add Opportunity Gap
                      </Button>
                    </div>
                    {form.opportunity_gaps.map((g, idx) => (
                      <div key={idx} className="space-y-2 rounded-lg border border-[#eadcc3] bg-[#fffaf0] p-3">
                        <div className="flex gap-2">
                          <input
                            className="h-8 flex-1 rounded border bg-white px-2 text-xs"
                            placeholder="Opportunity Gap Title (what the industry is missing)"
                            value={g.gap_title}
                            onChange={(e) =>
                              setForm((p) => ({
                                ...p,
                                opportunity_gaps: p.opportunity_gaps.map((x, i) =>
                                  i === idx ? { ...x, gap_title: e.target.value } : x,
                                ),
                              }))
                            }
                          />
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              setForm((p) => ({
                                ...p,
                                opportunity_gaps: p.opportunity_gaps.filter((_, i) => i !== idx),
                              }))
                            }
                          >
                            <Trash2 className="h-3.5 w-3.5 text-destructive" />
                          </Button>
                        </div>
                        <div className="grid gap-2 sm:grid-cols-3">
                          <input
                            className="h-8 rounded border bg-white px-2 text-xs"
                            placeholder="Current State"
                            value={g.current_state || ""}
                            onChange={(e) =>
                              setForm((p) => ({
                                ...p,
                                opportunity_gaps: p.opportunity_gaps.map((x, i) =>
                                  i === idx ? { ...x, current_state: e.target.value } : x,
                                ),
                              }))
                            }
                          />
                          <input
                            className="h-8 rounded border bg-white px-2 text-xs"
                            placeholder="Unmet Market Need"
                            value={g.unmet_need || ""}
                            onChange={(e) =>
                              setForm((p) => ({
                                ...p,
                                opportunity_gaps: p.opportunity_gaps.map((x, i) =>
                                  i === idx ? { ...x, unmet_need: e.target.value } : x,
                                ),
                              }))
                            }
                          />
                          <input
                            className="h-8 rounded border bg-white px-2 text-xs"
                            placeholder="Primary Barrier"
                            value={g.barrier || ""}
                            onChange={(e) =>
                              setForm((p) => ({
                                ...p,
                                opportunity_gaps: p.opportunity_gaps.map((x, i) =>
                                  i === idx ? { ...x, barrier: e.target.value } : x,
                                ),
                              }))
                            }
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {editorTab === "technology" && (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-xs font-semibold text-[#382052]">
                          Technology Maximization &amp; Adoption Solutions ({form.technology_solutions.length})
                        </span>
                        <p className="text-[11px] text-muted-foreground">
                          Show how technology adoption fills each opportunity gap in this industry.
                        </p>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          setForm((p) => ({ ...p, technology_solutions: [...p.technology_solutions, emptyTech()] }))
                        }
                      >
                        <Plus className="mr-1 h-3 w-3" /> Add Tech Solution
                      </Button>
                    </div>

                    {form.technology_solutions.map((t, idx) => (
                      <div key={idx} className="space-y-2 rounded-lg border border-[#d8c8ee] bg-[#f5f1fc] p-3">
                        <div className="flex gap-2">
                          <input
                            className="h-8 flex-1 rounded border bg-white px-2 text-xs"
                            placeholder="Opportunity Gap Addressed"
                            value={t.gap_addressed}
                            onChange={(e) =>
                              setForm((p) => ({
                                ...p,
                                technology_solutions: p.technology_solutions.map((x, i) =>
                                  i === idx ? { ...x, gap_addressed: e.target.value } : x,
                                ),
                              }))
                            }
                          />
                          <input
                            className="h-8 flex-1 rounded border bg-white px-2 text-xs"
                            placeholder="Technology / Maximization Lever (e.g. IoT, ERP, Automation)"
                            value={t.technology}
                            onChange={(e) =>
                              setForm((p) => ({
                                ...p,
                                technology_solutions: p.technology_solutions.map((x, i) =>
                                  i === idx ? { ...x, technology: e.target.value } : x,
                                ),
                              }))
                            }
                          />
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              setForm((p) => ({
                                ...p,
                                technology_solutions: p.technology_solutions.filter((_, i) => i !== idx),
                              }))
                            }
                          >
                            <Trash2 className="h-3.5 w-3.5 text-destructive" />
                          </Button>
                        </div>
                        <div className="grid gap-2 sm:grid-cols-3">
                          <input
                            className="h-8 rounded border bg-white px-2 text-xs"
                            placeholder="Adoption Approach"
                            value={t.adoption_approach || ""}
                            onChange={(e) =>
                              setForm((p) => ({
                                ...p,
                                technology_solutions: p.technology_solutions.map((x, i) =>
                                  i === idx ? { ...x, adoption_approach: e.target.value } : x,
                                ),
                              }))
                            }
                          />
                          <input
                            className="h-8 rounded border bg-white px-2 text-xs"
                            placeholder="Expected Impact"
                            value={t.expected_impact || ""}
                            onChange={(e) =>
                              setForm((p) => ({
                                ...p,
                                technology_solutions: p.technology_solutions.map((x, i) =>
                                  i === idx ? { ...x, expected_impact: e.target.value } : x,
                                ),
                              }))
                            }
                          />
                          <input
                            className="h-8 rounded border bg-white px-2 text-xs"
                            placeholder="Readiness / Cost Note"
                            value={t.readiness_note || ""}
                            onChange={(e) =>
                              setForm((p) => ({
                                ...p,
                                technology_solutions: p.technology_solutions.map((x, i) =>
                                  i === idx ? { ...x, readiness_note: e.target.value } : x,
                                ),
                              }))
                            }
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  <label className="block text-xs font-medium">
                    Strategic Recommendations
                    <textarea
                      rows={4}
                      className="mt-1 w-full rounded border bg-background p-2.5 text-xs"
                      value={form.recommendations}
                      onChange={(e) => setForm((p) => ({ ...p, recommendations: e.target.value }))}
                      placeholder="Actionable recommendations for operators, investors, or new entrants..."
                    />
                  </label>

                  <label className="block text-xs font-medium">
                    Extended Narrative / Full Analysis Notes (optional)
                    <textarea
                      rows={5}
                      className="mt-1 w-full rounded border bg-background p-2.5 font-mono text-xs"
                      value={form.full_report_markdown}
                      onChange={(e) => setForm((p) => ({ ...p, full_report_markdown: e.target.value }))}
                      placeholder="Optional long-form report body or appendices..."
                    />
                  </label>
                </div>
              )}

              {editorTab === "publish" && (
                <div className="space-y-3">
                  <div className="grid gap-2 sm:grid-cols-2">
                    <label className="block text-xs font-medium">
                      Author / Desk
                      <input
                        className="mt-1 h-9 w-full rounded border bg-background px-2.5 text-xs"
                        value={form.author_name}
                        onChange={(e) => setForm((p) => ({ ...p, author_name: e.target.value }))}
                      />
                    </label>
                    <label className="block text-xs font-medium">
                      Publication Status
                      <select
                        className="mt-1 h-9 w-full rounded border bg-background px-2 text-xs"
                        value={form.publication_status}
                        onChange={(e) => setForm((p) => ({ ...p, publication_status: e.target.value }))}
                      >
                        <option value="draft">Draft (internal only)</option>
                        <option value="review">Ready for Review</option>
                        <option value="published">Published (live in Directory)</option>
                        <option value="archived">Archived</option>
                      </select>
                    </label>
                  </div>

                  <label className="flex items-center gap-2 rounded-lg border bg-[#faf8fd] p-3 text-xs font-medium">
                    <input
                      type="checkbox"
                      checked={form.is_premium}
                      onChange={(e) => setForm((p) => ({ ...p, is_premium: e.target.checked }))}
                    />
                    Gate full analysis behind paid commercial product entitlement (preview remains public)
                  </label>

                  {form.is_premium && (
                    <label className="block text-xs font-medium">
                      Linked Commercial Product (for Stripe unlock)
                      <select
                        className="mt-1 h-9 w-full rounded border bg-background px-2 text-xs"
                        value={form.linked_product_id}
                        onChange={(e) => setForm((p) => ({ ...p, linked_product_id: e.target.value }))}
                      >
                        <option value="">Select linked product (or leave blank for Request Access)</option>
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.title} ({p.product_status})
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                </div>
              )}

              <div className="flex flex-wrap gap-2 border-t pt-4">
                <Button type="submit" disabled={busy || tableMissing}>
                  <Save className="mr-1.5 h-3.5 w-3.5" />
                  {busy ? "Saving…" : editingId ? "Save Changes" : "Save Report"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy || tableMissing}
                  onClick={(e) => void save(e, "published")}
                >
                  Save &amp; Publish Now
                </Button>
                {editingId && (
                  <Button type="button" variant="ghost" onClick={startNew}>
                    Cancel Edit
                  </Button>
                )}
              </div>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle>Published &amp; Draft Reports ({visibleReports.length})</CardTitle>
              <select
                className="h-8 rounded border bg-background px-2 text-xs"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="all">All</option>
                <option value="published">Published</option>
                <option value="draft">Draft</option>
                <option value="review">Review</option>
                <option value="archived">Archived</option>
              </select>
            </div>
          </CardHeader>
          <CardContent className="max-h-[680px] space-y-2.5 overflow-auto">
            {visibleReports.map((r) => (
              <div key={r.id} className="rounded-lg border p-3 text-xs space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <b className="text-sm text-[#241638]">{r.title}</b>
                    <div className="text-muted-foreground">
                      {r.industry_name}
                      {r.country ? ` · ${r.country}` : r.geography ? ` · ${r.geography}` : ""}
                      {r.is_premium ? " · Premium" : " · Open"}
                    </div>
                  </div>
                  <Badge variant={r.publication_status === "published" ? "default" : "outline"}>
                    {r.publication_status}
                  </Badge>
                </div>
                <div className="flex flex-wrap gap-1 text-[11px] text-[#5935a8]">
                  <span>{(r.competitors || []).length} competitors</span>·
                  <span>{(r.opportunities || []).length} opportunities</span>·
                  <span>{(r.opportunity_gaps || []).length} gaps</span>·
                  <span>{(r.technology_solutions || []).length} tech levers</span>
                </div>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <Button size="sm" variant="outline" onClick={() => editReport(r)}>
                    Edit
                  </Button>
                  <Button size="sm" variant="outline" disabled={busy} onClick={() => void togglePublish(r)}>
                    {r.publication_status === "published" ? "Unpublish" : "Publish"}
                  </Button>
                  <Button size="sm" variant="ghost" disabled={busy} onClick={() => void deleteReport(r)}>
                    <Trash2 className="h-3.5 w-3.5 text-destructive" />
                  </Button>
                </div>
              </div>
            ))}
            {!visibleReports.length && (
              <p className="py-8 text-center text-xs text-muted-foreground">
                No industry analysis reports yet. Gather information manually, complete the structured analysis tabs, and
                publish your first report.
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
