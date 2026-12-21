import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  Cpu,
  ExternalLink,
  Globe2,
  Lightbulb,
  LoaderCircle,
  LockKeyhole,
  Printer,
  Search,
  Target,
  Users,
} from "lucide-react";
import { backend } from "@/lib/backend";
import {
  formatMoney,
  INDUSTRY_REPORT_TYPES,
  niceLabel,
  type IndustryAnalysisReport,
  type InformationProduct,
  type Notice,
} from "./types";

export function IndustryAnalysisView({
  allProducts,
  ownedProductIds,
  setNotice,
  onOpenServiceRequest,
  onPurchaseProduct,
  buyingProductId,
}: {
  allProducts: InformationProduct[];
  ownedProductIds: Set<string>;
  setNotice: (n: Notice) => void;
  onOpenServiceRequest: (topic?: string) => void;
  onPurchaseProduct: (product: InformationProduct) => void;
  buyingProductId: string | null;
}) {
  const [reports, setReports] = useState<IndustryAnalysisReport[]>([]);
  const [catalogProducts, setCatalogProducts] = useState<InformationProduct[]>([]);
  const [serverOwnedIds, setServerOwnedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const [selectedReport, setSelectedReport] = useState<IndustryAnalysisReport | null>(null);
  const [entitled, setEntitled] = useState(true);
  const [linkedProduct, setLinkedProduct] = useState<InformationProduct | null>(null);

  const [search, setSearch] = useState("");
  const [industryFilter, setIndustryFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [countryFilter, setCountryFilter] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    backend
      .industryAnalysis("list_reports")
      .then((res) => {
        if (!active) return;
        setReports(res?.reports || []);
        setCatalogProducts(res?.products || []);
        setServerOwnedIds(res?.owned_product_ids || []);
      })
      .catch(async () => {
        // Fallback to public preview columns if edge function is not yet deployed
        try {
          const rows = await backend.table<IndustryAnalysisReport>(
            "industry_analysis_reports",
            "select=id,slug,title,industry_name,sector_id,subsector,report_type,geography,country,executive_summary,preview_highlights,is_premium,linked_product_id,author_name,sources_summary,publication_status,last_verified_at,published_at,updated_at&publication_status=eq.published&order=published_at.desc",
          );
          if (active) setReports(rows || []);
        } catch {
          if (active) setReports([]);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const effectiveOwnedIds = useMemo(
    () => new Set([...ownedProductIds, ...serverOwnedIds]),
    [ownedProductIds, serverOwnedIds],
  );

  const industries = useMemo(
    () => Array.from(new Set(reports.map((r) => r.industry_name).filter(Boolean))).sort(),
    [reports],
  );

  const filteredReports = useMemo(() => {
    const q = search.trim().toLowerCase();
    const loc = countryFilter.trim().toLowerCase();
    return reports.filter((r) => {
      if (industryFilter !== "all" && r.industry_name !== industryFilter) return false;
      if (typeFilter !== "all" && r.report_type !== typeFilter) return false;
      if (loc && ![r.country, r.geography].filter(Boolean).join(" ").toLowerCase().includes(loc)) return false;
      if (q) {
        const hay = [
          r.title,
          r.industry_name,
          r.subsector,
          r.executive_summary,
          r.country,
          r.geography,
          ...(r.preview_highlights || []),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [reports, search, industryFilter, typeFilter, countryFilter]);

  async function openReport(r: IndustryAnalysisReport) {
    setSelectedReport(r);
    setLoadingDetail(true);
    setLinkedProduct(null);
    try {
      const res = await backend.industryAnalysis("get_report", { report_id: r.id });
      setSelectedReport(res?.report || r);
      setEntitled(Boolean(res?.entitled));
      setLinkedProduct(
        res?.linked_product ||
          catalogProducts.find((p) => p.id === r.linked_product_id) ||
          allProducts.find((p) => p.id === r.linked_product_id) ||
          null,
      );
    } catch (err: any) {
      setNotice({ kind: "info", text: err?.message || "Showing public preview. Full report requires deployed backend." });
      setEntitled(!r.is_premium);
    } finally {
      setLoadingDetail(false);
    }
  }

  if (selectedReport) {
    const r = selectedReport;
    const isUnlocked = entitled && (!r.is_premium || effectiveOwnedIds.has(String(r.linked_product_id)));
    return (
      <div className="container py-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5935a8] hover:underline"
            onClick={() => setSelectedReport(null)}
          >
            <ArrowLeft size={14} /> Back to Industry Analysis Reports
          </button>
          <div className="flex flex-wrap gap-2">
            {isUnlocked && (
              <button
                type="button"
                className="btn btn-secondary btn-small"
                onClick={() => window.print()}
              >
                <Printer size={14} /> Print / Save PDF
              </button>
            )}
            <button
              type="button"
              className="btn btn-primary btn-small"
              onClick={() => onOpenServiceRequest(`Deep-dive Briefing: ${r.title}`)}
            >
              <ClipboardList size={14} /> Request Custom Briefing
            </button>
          </div>
        </div>

        <article className="rounded-2xl border border-[#e7e0f0] bg-white p-6 shadow-sm space-y-6">
          <div className="border-b border-[#f0ebf6] pb-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#eee8fb] px-2.5 py-0.5 text-[11px] font-semibold text-[#5935a8]">
                {r.industry_name}
                {r.subsector ? ` / ${r.subsector}` : ""}
              </span>
              <span className="rounded-full border border-[#e2d9ee] bg-[#faf8fd] px-2.5 py-0.5 text-[11px] font-medium text-[#382052]">
                {INDUSTRY_REPORT_TYPES.find((t) => t.id === r.report_type)?.label || niceLabel(r.report_type)}
              </span>
              {(r.country || r.geography) && (
                <span className="text-xs text-[#6b7080]">
                  <Globe2 size={12} className="inline mr-1" />
                  {[r.country, r.geography].filter(Boolean).join(" · ")}
                </span>
              )}
              {isUnlocked ? (
                <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-[#e9f8f1] px-2.5 py-0.5 text-[11px] font-semibold text-[#166d46]">
                  <CheckCircle2 size={12} /> Full Analysis
                </span>
              ) : (
                <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-[#fffaf0] border border-[#eadcc3] px-2.5 py-0.5 text-[11px] font-semibold text-[#7a5821]">
                  <LockKeyhole size={12} /> Premium Report
                </span>
              )}
            </div>
            <h1 className="mt-3 text-2xl font-bold text-[#241638] sm:text-3xl">{r.title}</h1>
            <p className="mt-2 text-sm leading-relaxed text-[#4b3a5a]">{r.executive_summary}</p>
            <div className="mt-3 text-xs text-[#6b7080]">
              Published by <b>{r.author_name || "Amineva Global Analysis Desk"}</b>
              {r.published_at ? ` · ${new Date(r.published_at).toLocaleDateString()}` : ""}
            </div>
          </div>

          {Array.isArray(r.preview_highlights) && r.preview_highlights.length > 0 && (
            <div className="grid gap-2 rounded-xl border border-[#f0ebf6] bg-[#faf8fd] p-4 sm:grid-cols-2">
              {r.preview_highlights.map((h, i) => (
                <div key={i} className="flex items-start gap-2 text-xs text-[#382052]">
                  <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-[#7650c8]" />
                  <span>{h}</span>
                </div>
              ))}
            </div>
          )}

          {loadingDetail ? (
            <div className="loading">
              <LoaderCircle className="spin" /> Loading analysis report…
            </div>
          ) : !isUnlocked ? (
            <div className="rounded-xl border border-[#d8c8ee] bg-[#f5f1fc] p-6 flex flex-wrap items-center justify-between gap-4">
              <div className="max-w-xl">
                <h2 className="text-lg font-bold text-[#241638]">Unlock Complete Industry Analysis</h2>
                <p className="mt-1 text-xs text-[#4b3a5a]">
                  Includes full competitive landscape, named competitor matrix, identified opportunities, opportunity gaps,
                  technology adoption roadmap, strategic recommendations, and info-gathering sources.
                </p>
              </div>
              {linkedProduct ? (
                effectiveOwnedIds.has(linkedProduct.id) ? (
                  <Link
                    className="btn btn-primary btn-small"
                    to={`/dashboard?tab=my-information&open=${encodeURIComponent(linkedProduct.id)}`}
                  >
                    Open in Dashboard
                  </Link>
                ) : (
                  <button
                    type="button"
                    className="btn btn-primary btn-small"
                    disabled={buyingProductId === linkedProduct.id}
                    onClick={() => onPurchaseProduct(linkedProduct)}
                  >
                    Unlock for {formatMoney(linkedProduct.price, (linkedProduct.currency || "USD").toUpperCase())}
                  </button>
                )
              ) : (
                <button
                  type="button"
                  className="btn btn-primary btn-small"
                  onClick={() => onOpenServiceRequest(`Unlock Industry Analysis: ${r.title}`)}
                >
                  Request Full Report
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-6">
              {/* Competitive Landscape & Competitors */}
              {(r.competitive_landscape || (r.competitors && r.competitors.length > 0)) && (
                <section className="space-y-3">
                  <div className="flex items-center gap-2">
                    <Users size={18} className="text-[#5935a8]" />
                    <h2 className="text-lg font-bold text-[#241638]">Competitive Landscape &amp; Competitors</h2>
                  </div>
                  {r.competitive_landscape && (
                    <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#4b3a5a]">
                      {r.competitive_landscape}
                    </p>
                  )}
                  {Array.isArray(r.competitors) && r.competitors.length > 0 && (
                    <div className="grid gap-3 md:grid-cols-2">
                      {r.competitors.map((c, idx) => (
                        <div key={idx} className="rounded-xl border border-[#e7e0f0] bg-[#faf8fd] p-4 space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <h3 className="text-sm font-bold text-[#241638]">{c.name}</h3>
                            {c.country && (
                              <span className="rounded-full bg-white border border-[#e2d9ee] px-2 py-0.5 text-[10px] font-semibold text-[#5935a8]">
                                {c.country}
                              </span>
                            )}
                          </div>
                          {c.market_share_note && (
                            <p className="text-[11px] font-semibold text-[#5935a8]">{c.market_share_note}</p>
                          )}
                          {c.positioning && <p className="text-xs text-[#4b3a5a]">{c.positioning}</p>}
                          {c.strengths && (
                            <p className="text-xs text-[#166d46]">
                              <b>Strengths:</b> {c.strengths}
                            </p>
                          )}
                          {c.weaknesses && (
                            <p className="text-xs text-[#8a322a]">
                              <b>Limitations:</b> {c.weaknesses}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}

              {/* Opportunities */}
              {Array.isArray(r.opportunities) && r.opportunities.length > 0 && (
                <section className="space-y-3">
                  <div className="flex items-center gap-2">
                    <Target size={18} className="text-[#166d46]" />
                    <h2 className="text-lg font-bold text-[#241638]">Identified Opportunities</h2>
                  </div>
                  <div className="grid gap-3 md:grid-cols-2">
                    {r.opportunities.map((o, idx) => (
                      <div key={idx} className="rounded-xl border border-[#d6ede2] bg-[#f4fbf8] p-4 space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="text-sm font-bold text-[#164b34]">{o.title}</h3>
                          {o.impact_level && (
                            <span className="rounded-full bg-[#e9f8f1] px-2 py-0.5 text-[10px] font-semibold uppercase text-[#166d46]">
                              {o.impact_level} impact
                            </span>
                          )}
                        </div>
                        <p className="text-xs leading-relaxed text-[#2d5a46]">{o.description}</p>
                        {o.target_segment && (
                          <p className="text-[11px] font-medium text-[#166d46]">
                            <b>Target Segment:</b> {o.target_segment}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Opportunity Gaps */}
              {Array.isArray(r.opportunity_gaps) && r.opportunity_gaps.length > 0 && (
                <section className="space-y-3">
                  <div className="flex items-center gap-2">
                    <AlertCircle size={18} className="text-[#9a722e]" />
                    <h2 className="text-lg font-bold text-[#241638]">Opportunity Gaps</h2>
                  </div>
                  <div className="space-y-2.5">
                    {r.opportunity_gaps.map((g, idx) => (
                      <div key={idx} className="rounded-xl border border-[#eadcc3] bg-[#fffaf0] p-4 space-y-1.5">
                        <h3 className="text-sm font-bold text-[#7a5821]">{g.gap_title}</h3>
                        <div className="grid gap-2 text-xs text-[#694c1c] sm:grid-cols-3">
                          {g.current_state && (
                            <div>
                              <b>Current State:</b> {g.current_state}
                            </div>
                          )}
                          {g.unmet_need && (
                            <div>
                              <b>Unmet Need:</b> {g.unmet_need}
                            </div>
                          )}
                          {g.barrier && (
                            <div>
                              <b>Primary Barrier:</b> {g.barrier}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Technology Maximization & Adoption */}
              {Array.isArray(r.technology_solutions) && r.technology_solutions.length > 0 && (
                <section className="space-y-3">
                  <div className="flex items-center gap-2">
                    <Cpu size={18} className="text-[#5935a8]" />
                    <h2 className="text-lg font-bold text-[#241638]">
                      Technology Maximization &amp; Adoption to Close Gaps
                    </h2>
                  </div>
                  <div className="grid gap-3 md:grid-cols-2">
                    {r.technology_solutions.map((t, idx) => (
                      <div key={idx} className="rounded-xl border border-[#d8c8ee] bg-[#f5f1fc] p-4 space-y-1.5">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-[#5935a8]">
                          Closes Gap: {t.gap_addressed || "Industry bottleneck"}
                        </div>
                        <h3 className="text-sm font-bold text-[#241638]">{t.technology}</h3>
                        {t.adoption_approach && (
                          <p className="text-xs text-[#4b3a5a]">
                            <b>Adoption Approach:</b> {t.adoption_approach}
                          </p>
                        )}
                        {t.expected_impact && (
                          <p className="text-xs text-[#166d46]">
                            <b>Expected Impact:</b> {t.expected_impact}
                          </p>
                        )}
                        {t.readiness_note && (
                          <p className="text-[11px] text-[#6b7080]">
                            <b>Readiness:</b> {t.readiness_note}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Recommendations & Narrative */}
              {r.recommendations && (
                <section className="rounded-xl border border-[#e7e0f0] bg-[#faf8fd] p-4 space-y-1.5">
                  <div className="flex items-center gap-2">
                    <Lightbulb size={16} className="text-[#5935a8]" />
                    <h2 className="text-sm font-bold text-[#241638]">Strategic Recommendations</h2>
                  </div>
                  <p className="whitespace-pre-wrap text-xs leading-relaxed text-[#4b3a5a]">{r.recommendations}</p>
                </section>
              )}

              {r.full_report_markdown && (
                <section className="space-y-2 border-t border-[#f0ebf6] pt-4">
                  <h2 className="text-sm font-bold text-[#241638]">Detailed Report Notes</h2>
                  <p className="whitespace-pre-wrap text-xs leading-relaxed text-[#4b3a5a]">{r.full_report_markdown}</p>
                </section>
              )}

              {/* Info Gathering Notes & Sources */}
              {(r.info_gathering_notes || (r.sources_summary && r.sources_summary.length > 0)) && (
                <section className="rounded-xl border border-[#f0ebf6] bg-white p-4 space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#6b7080]">
                    Info Gathering Methodology &amp; Sources
                  </h3>
                  {r.info_gathering_notes && <p className="text-xs text-[#5c6270]">{r.info_gathering_notes}</p>}
                  {Array.isArray(r.sources_summary) && r.sources_summary.length > 0 && (
                    <ul className="space-y-1 pt-1 text-xs">
                      {r.sources_summary.map((s, idx) => (
                        <li key={idx} className="flex flex-wrap items-center gap-2 text-[#382052]">
                          <b>{s.institution}</b>
                          <span className="text-[#5c6270]">— {s.reference}</span>
                          {s.url && (
                            <a
                              href={s.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-semibold text-[#5935a8] hover:underline"
                            >
                              Source <ExternalLink size={11} />
                            </a>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              )}
            </div>
          )}
        </article>
      </div>
    );
  }

  return (
    <div className="container py-8 space-y-6">
      <section className="rounded-2xl border border-[#e7e0f0] bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <div className="eyebrow">CROSS-INDUSTRY INFO GATHERING &amp; ANALYSIS</div>
            <h1 className="mt-1.5 text-2xl font-bold text-[#241638] sm:text-3xl">Industry Analysis Reports</h1>
            <p className="mt-1.5 text-sm text-[#5c6270]">
              Manually gathered and analyzed reports across industries — examining competitive landscapes, named
              competitors, opportunity gaps, and how technology adoption closes those gaps.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-small"
            onClick={() => onOpenServiceRequest("Custom Industry Analysis & Opportunity Gap Report")}
          >
            <ClipboardList size={14} /> Request Industry Report
          </button>
        </div>

        <div className="mt-5 grid gap-3 border-t border-[#f0ebf6] pt-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="relative flex items-center">
            <Search size={14} className="absolute left-3 text-[#6b7080]" />
            <input
              className="h-9 w-full rounded-lg border border-[#d6d8e0] bg-[#faf8fd] pl-8 pr-3 text-xs"
              placeholder="Search reports, gaps, technologies..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <select
            aria-label="Filter by industry"
            className="h-9 rounded-lg border border-[#d6d8e0] bg-white px-2.5 text-xs"
            value={industryFilter}
            onChange={(e) => setIndustryFilter(e.target.value)}
          >
            <option value="all">All industries ({industries.length})</option>
            {industries.map((ind) => (
              <option key={ind} value={ind}>
                {ind}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by report type"
            className="h-9 rounded-lg border border-[#d6d8e0] bg-white px-2.5 text-xs"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
          >
            <option value="all">All report types</option>
            {INDUSTRY_REPORT_TYPES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
          <input
            className="h-9 rounded-lg border border-[#d6d8e0] bg-white px-2.5 text-xs"
            placeholder="Country or region..."
            value={countryFilter}
            onChange={(e) => setCountryFilter(e.target.value)}
          />
        </div>
      </section>

      {loading ? (
        <div className="loading">
          <LoaderCircle className="spin" /> Loading published industry reports…
        </div>
      ) : filteredReports.length ? (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredReports.map((r) => {
            const unlocked = !r.is_premium || effectiveOwnedIds.has(String(r.linked_product_id));
            return (
              <article
                key={r.id}
                className="flex flex-col justify-between rounded-2xl border border-[#e7e0f0] bg-white p-5 shadow-sm transition hover:border-[#cbb8f5]"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="eyebrow">
                      {r.industry_name}
                      {r.country ? ` · ${r.country}` : r.geography ? ` · ${r.geography}` : ""}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        unlocked ? "bg-[#e9f8f1] text-[#166d46]" : "bg-[#fffaf0] text-[#7a5821] border border-[#eadcc3]"
                      }`}
                    >
                      {unlocked ? "Open Report" : "Premium"}
                    </span>
                  </div>
                  <h2 className="mt-2 text-lg font-bold text-[#241638]">{r.title}</h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#5c6270]">{r.executive_summary}</p>
                  {Array.isArray(r.preview_highlights) && r.preview_highlights.length > 0 && (
                    <ul className="mt-3 space-y-1">
                      {r.preview_highlights.slice(0, 3).map((h, i) => (
                        <li key={i} className="flex items-start gap-1.5 text-[11px] text-[#382052]">
                          <CheckCircle2 size={12} className="mt-0.5 shrink-0 text-[#7650c8]" />
                          <span>{h}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#f0ebf6] pt-3">
                  <span className="text-[11px] text-[#6b7080]">
                    {INDUSTRY_REPORT_TYPES.find((t) => t.id === r.report_type)?.label || niceLabel(r.report_type)}
                    {r.published_at ? ` · ${new Date(r.published_at).toLocaleDateString()}` : ""}
                  </span>
                  <button type="button" className="btn btn-primary btn-small" onClick={() => void openReport(r)}>
                    <BarChart3 size={13} /> Read Analysis
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="empty-state large">
          <BarChart3 size={28} />
          <h2>No published industry reports yet</h2>
          <p>
            Reports gathered and published through System Manager — covering competitive landscapes, opportunity gaps,
            and technology adoption across industries — will appear here.
          </p>
          <button
            type="button"
            className="btn btn-primary btn-small mt-3"
            onClick={() => onOpenServiceRequest("Custom Industry Competitive & Opportunity Gap Analysis")}
          >
            Request a Custom Industry Analysis
          </button>
        </div>
      )}
    </div>
  );
}
