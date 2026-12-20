import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  BadgeCheck,
  Building2,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  ExternalLink,
  Factory,
  FileText,
  Globe2,
  Landmark,
  LoaderCircle,
  LockKeyhole,
  Mail,
  MapPin,
  Phone,
  Printer,
  Scale,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { backend } from "@/lib/backend";
import {
  formatMoney,
  niceLabel,
  type DirectoryRecord,
  type InformationProduct,
  type Notice,
} from "./types";

type ContinentOption = {
  id: string;
  label: string;
  available: boolean;
  note: string;
};

type CountryProfileSummary = {
  id: string;
  continent: string;
  country_code: string;
  country_name: string;
  availability_status: string;
  research_status: string;
  verification_status: string;
  publication_status: string;
  is_premium: boolean;
  linked_product_id: string | null;
  preview_data: Record<string, any>;
  government_agencies_public: Array<{ name: string; mandate: string; url?: string }>;
  direct_assistance_public: Record<string, any>;
  sources_summary: Array<{ institution: string; reference: string; url?: string }>;
  last_verified_at: string | null;
  published_at: string | null;
  updated_at: string | null;
  full_profile_data?: Record<string, any> | null;
};

const DEFAULT_CONTINENTS: ContinentOption[] = [
  { id: "Africa", label: "Africa", available: true, note: "Active" },
  { id: "Asia", label: "Asia", available: false, note: "Unavailable — Coming later" },
  { id: "Europe", label: "Europe", available: false, note: "Unavailable — Coming later" },
  { id: "North America", label: "North America", available: false, note: "Unavailable — Coming later" },
  { id: "South America", label: "South America", available: false, note: "Unavailable — Coming later" },
  { id: "Oceania", label: "Oceania", available: false, note: "Unavailable — Coming later" },
];

type ProfileSection =
  | "environment"
  | "industries"
  | "eligibility"
  | "incentives"
  | "legal"
  | "agencies"
  | "assistance"
  | "checklist";

type InvestorType = "all" | "foreign" | "local" | "free_zone";

const SECTION_TABS: { id: ProfileSection; label: string; icon: React.ComponentType<{ size?: number }> }[] = [
  { id: "environment", label: "A. Business Environment", icon: Globe2 },
  { id: "industries", label: "B. Priority Industries", icon: Building2 },
  { id: "eligibility", label: "C. Eligibility & Registration", icon: ShieldCheck },
  { id: "incentives", label: "D. Manufacturing Incentives", icon: Factory },
  { id: "legal", label: "E. Legal & Regulatory", icon: Scale },
  { id: "agencies", label: "F. Government Agencies", icon: Landmark },
  { id: "assistance", label: "G. Direct Business Assistance", icon: ClipboardList },
  { id: "checklist", label: "H. Pre-Investment Checklist", icon: ClipboardCheck },
];

const SNAPSHOT_LABELS: Array<{ key: string; label: string }> = [
  { key: "currency", label: "Currency" },
  { key: "legal_system", label: "Legal System" },
  { key: "standard_cit", label: "Standard CIT" },
  { key: "manufacturing_cit", label: "Manufacturing CIT" },
  { key: "free_zone_holiday", label: "Free Zone Holiday" },
  { key: "foreign_non_trading_min", label: "Foreign Non-Trading Min" },
  { key: "foreign_trading_min", label: "Foreign Trading Min" },
  { key: "foreign_land_tenure", label: "Foreign Land Tenure" },
  { key: "trade_blocs", label: "Trade Access" },
];

export function BusinessInvestmentView({
  user,
  records,
  allProducts,
  ownedProductIds,
  setNotice,
  onOpenServiceRequest,
  onOpenAppointment,
  onPurchaseProduct,
  buyingProductId,
}: {
  user: any;
  records: DirectoryRecord[];
  allProducts: InformationProduct[];
  ownedProductIds: Set<string>;
  setNotice: (n: Notice) => void;
  onOpenServiceRequest: (topic?: string) => void;
  onOpenAppointment: (topic?: string) => void;
  onPurchaseProduct: (product: InformationProduct) => void;
  buyingProductId: string | null;
}) {
  const navigate = useNavigate();

  const [continents, setContinents] = useState<ContinentOption[]>(DEFAULT_CONTINENTS);
  const [selectedContinent, setSelectedContinent] = useState<string>("Africa");
  const [profiles, setProfiles] = useState<CountryProfileSummary[]>([]);
  const [selectedCountryCode, setSelectedCountryCode] = useState<string>("");
  const [activeProfile, setActiveProfile] = useState<CountryProfileSummary | null>(null);
  const [entitled, setEntitled] = useState(false);
  const [relatedProducts, setRelatedProducts] = useState<InformationProduct[]>([]);
  const [ghanaContact, setGhanaContact] = useState<Record<string, any> | null>(null);
  const [catalogProducts, setCatalogProducts] = useState<InformationProduct[]>([]);
  const [serverOwnedIds, setServerOwnedIds] = useState<string[]>([]);
  const [activeSection, setActiveSection] = useState<ProfileSection>("environment");
  const [investorType, setInvestorType] = useState<InvestorType>("all");
  const [sectionSearch, setSectionSearch] = useState("");
  const [incentiveFilter, setIncentiveFilter] = useState<"all" | "automatic_statutory" | "discretionary_approval">("all");
  const [legalStatusFilter, setLegalStatusFilter] = useState<"all" | "current_law" | "administrative_guidance" | "outdated_repealed">("all");
  const [checkedSteps, setCheckedSteps] = useState<Record<string, boolean>>({});
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [loadingCountry, setLoadingCountry] = useState(false);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  // Voluntary market signal contribution
  const [signalOpen, setSignalOpen] = useState(false);
  const [signalTitle, setSignalTitle] = useState("");
  const [signalIndustry, setSignalIndustry] = useState("");
  const [signalSourceUrl, setSignalSourceUrl] = useState("");
  const [signalSummary, setSignalSummary] = useState("");
  const [submittingSignal, setSubmittingSignal] = useState(false);

  useEffect(() => {
    let active = true;
    setLoadingCatalog(true);
    setCatalogError(null);
    backend
      .businessInvestment("list_catalog")
      .then((res) => {
        if (!active) return;
        setContinents(Array.isArray(res?.continents) && res.continents.length ? res.continents : DEFAULT_CONTINENTS);
        const profs: CountryProfileSummary[] = res?.profiles || [];
        setProfiles(profs);
        setCatalogProducts(res?.products || []);
        setServerOwnedIds(res?.owned_product_ids || []);
        setGhanaContact(res?.ghana_contact || null);
        const firstAfrica = profs.find((p) => p.continent === "Africa");
        if (firstAfrica) {
          setSelectedCountryCode(firstAfrica.country_code);
        }
      })
      .catch((err: any) => {
        if (!active) return;
        setCatalogError(err?.message || "Business & Investment profiles could not be loaded.");
      })
      .finally(() => {
        if (active) setLoadingCatalog(false);
      });
    return () => {
      active = false;
    };
  }, [user?.id]);

  const continentObj = useMemo(
    () => continents.find((c) => c.id === selectedContinent) || continents[0],
    [continents, selectedContinent],
  );

  const countriesForContinent = useMemo(
    () => profiles.filter((p) => p.continent === selectedContinent),
    [profiles, selectedContinent],
  );

  useEffect(() => {
    if (!continentObj?.available) {
      setActiveProfile(null);
      return;
    }
    const match = countriesForContinent.find((c) => c.country_code === selectedCountryCode) || countriesForContinent[0];
    if (!match) {
      setActiveProfile(null);
      return;
    }
    if (match.country_code !== selectedCountryCode) {
      setSelectedCountryCode(match.country_code);
      return;
    }

    let active = true;
    setLoadingCountry(true);
    backend
      .businessInvestment("get_country_profile", { country_code: match.country_code })
      .then((res) => {
        if (!active) return;
        setActiveProfile(res?.profile || match);
        setEntitled(Boolean(res?.entitled));
        setRelatedProducts(res?.related_products || []);
        if (res?.ghana_contact) setGhanaContact(res.ghana_contact);
        if (Array.isArray(res?.owned_product_ids)) setServerOwnedIds(res.owned_product_ids);
      })
      .catch((err: any) => {
        if (!active) return;
        setNotice({ kind: "error", text: err?.message || "Could not load country investment profile." });
      })
      .finally(() => {
        if (active) setLoadingCountry(false);
      });

    return () => {
      active = false;
    };
  }, [selectedContinent, selectedCountryCode, countriesForContinent, continentObj?.available, setNotice]);

  const effectiveOwnedIds = useMemo(
    () => new Set([...ownedProductIds, ...serverOwnedIds]),
    [ownedProductIds, serverOwnedIds],
  );

  const linkedProduct = useMemo(() => {
    if (!activeProfile?.linked_product_id) return null;
    return (
      relatedProducts.find((p) => p.id === activeProfile.linked_product_id) ||
      catalogProducts.find((p) => p.id === activeProfile.linked_product_id) ||
      allProducts.find((p) => p.id === activeProfile.linked_product_id) ||
      null
    );
  }, [activeProfile?.linked_product_id, relatedProducts, catalogProducts, allProducts]);

  // Preserve & surface any existing published Intelligence Directory records for the selected country
  const preservedCountryRecords = useMemo(() => {
    if (!activeProfile) return [];
    const countryLower = activeProfile.country_name.toLowerCase();
    return records.filter(
      (r) =>
        (r.country || "").toLowerCase().includes(countryLower) ||
        (r.geography || "").toLowerCase().includes(countryLower),
    );
  }, [records, activeProfile]);

  const combinedCountryProducts = useMemo(() => {
    const map = new Map<string, InformationProduct>();
    [...relatedProducts, ...catalogProducts].forEach((p) => {
      if (
        !activeProfile ||
        (p.geography || "").toLowerCase().includes(activeProfile.country_name.toLowerCase()) ||
        p.id === activeProfile.linked_product_id
      ) {
        map.set(p.id, p);
      }
    });
    return Array.from(map.values());
  }, [relatedProducts, catalogProducts, activeProfile]);

  async function submitVoluntarySignal(e: React.FormEvent) {
    e.preventDefault();
    if (!user) {
      navigate("/login?next=/directory?tab=business-investment");
      return;
    }
    setSubmittingSignal(true);
    try {
      await backend.businessInvestment("submit_signal", {
        title: signalTitle,
        continent: selectedContinent,
        country: activeProfile?.country_name || "",
        industry: signalIndustry,
        source_url: signalSourceUrl,
        summary: signalSummary,
      });
      setSignalTitle("");
      setSignalIndustry("");
      setSignalSourceUrl("");
      setSignalSummary("");
      setSignalOpen(false);
      setNotice({
        kind: "success",
        text: "Thank you. Your market signal contribution has been routed to System Manager for verification before publication.",
      });
    } catch (err: any) {
      setNotice({ kind: "error", text: err?.message || "Could not submit market signal." });
    } finally {
      setSubmittingSignal(false);
    }
  }

  const full = activeProfile?.full_profile_data || null;
  const preview = activeProfile?.preview_data || {};
  const snapshot = (full?.snapshot || preview?.snapshot || null) as Record<string, string> | null;

  useEffect(() => {
    if (!activeProfile?.country_code) return;
    try {
      const saved = localStorage.getItem(`amineva-invest-checklist-${activeProfile.country_code}`);
      setCheckedSteps(saved ? JSON.parse(saved) : {});
    } catch {
      setCheckedSteps({});
    }
  }, [activeProfile?.country_code]);

  function toggleChecklistStep(stepKey: string) {
    setCheckedSteps((prev) => {
      const next = { ...prev, [stepKey]: !prev[stepKey] };
      if (activeProfile?.country_code) {
        try {
          localStorage.setItem(`amineva-invest-checklist-${activeProfile.country_code}`, JSON.stringify(next));
        } catch {
          // ignore storage quota errors
        }
      }
      return next;
    });
  }

  const checklistItems = useMemo(() => {
    const raw: Array<{ step: string; authority?: string; applies_to?: string; details?: string }> =
      Array.isArray(full?.pre_investment_checklist) ? full!.pre_investment_checklist : [];
    return raw.filter((item) => {
      const target = (item.applies_to || "all").toLowerCase();
      if (investorType === "all" || target === "all") return true;
      if (investorType === "foreign" || investorType === "free_zone") return target === "foreign" || target === "all";
      if (investorType === "local") return target === "local" || target === "all";
      return true;
    });
  }, [full?.pre_investment_checklist, investorType]);

  const completedChecklistCount = checklistItems.filter((item) => checkedSteps[item.step]).length;

  const filteredIndustries = useMemo(() => {
    const list: any[] = Array.isArray(full?.priority_industries) ? full!.priority_industries : [];
    const q = sectionSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter((ind) =>
      [ind.sector, ind.suitability, ind.rationale, ...(ind.opportunities || []), ...(ind.barriers || [])]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q),
    );
  }, [full?.priority_industries, sectionSearch]);

  const filteredIncentives = useMemo(() => {
    const list: any[] = Array.isArray(full?.manufacturing_incentives) ? full!.manufacturing_incentives : [];
    const q = sectionSearch.trim().toLowerCase();
    return list.filter((inc) => {
      if (incentiveFilter !== "all" && inc.approval_nature !== incentiveFilter) return false;
      if (investorType === "free_zone") {
        const hay = `${inc.incentive_name} ${inc.relevant_law_section} ${inc.manufacturing_activity}`.toLowerCase();
        if (!hay.includes("free zone") && !hay.includes("export") && !hay.includes("machinery") && !hay.includes("capital")) {
          return false;
        }
      }
      if (q) {
        const hay = [
          inc.incentive_name,
          inc.manufacturing_activity,
          inc.eligibility_conditions,
          inc.tax_rate_or_exemption,
          inc.responsible_institution,
          inc.relevant_law_section,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [full?.manufacturing_incentives, incentiveFilter, investorType, sectionSearch]);

  const filteredLaws = useMemo(() => {
    const list: any[] = Array.isArray(full?.legal_regulatory_framework) ? full!.legal_regulatory_framework : [];
    const q = sectionSearch.trim().toLowerCase();
    return list.filter((law) => {
      if (legalStatusFilter !== "all" && law.status !== legalStatusFilter) return false;
      if (q) {
        const hay = [law.category, law.title, law.summary].filter(Boolean).join(" ").toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [full?.legal_regulatory_framework, legalStatusFilter, sectionSearch]);

  return (
    <div className="container py-8 space-y-6">
      {/* Header & Organised Continent / Country Filtering */}
      <section className="rounded-2xl border border-[#e7e0f0] bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <div className="eyebrow">BUSINESS &amp; INVESTMENT INTELLIGENCE</div>
            <h1 className="mt-1.5 text-2xl font-bold text-[#241638] sm:text-3xl">
              Business &amp; Investment
            </h1>
            <p className="mt-1.5 text-sm text-[#5c6270]">
              Verified country investment environments, sector suitability, local vs. foreign eligibility rules,
              manufacturing tax &amp; customs incentives, statutory frameworks, and direct establishment support.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="btn btn-secondary btn-small"
              onClick={() => onOpenAppointment(activeProfile ? `Investment Consultation — ${activeProfile.country_name}` : "Investment Consultation")}
            >
              <CalendarDays size={14} /> Book Consultation
            </button>
            <button
              type="button"
              className="btn btn-primary btn-small"
              onClick={() => onOpenServiceRequest(activeProfile ? `Business Establishment & Advisory — ${activeProfile.country_name}` : "Business Establishment")}
            >
              <ClipboardList size={14} /> Request Business Assistance
            </button>
          </div>
        </div>

        {/* Continent & Country Dropdown Navigation */}
        <div className="mt-6 grid gap-4 border-t border-[#f0ebf6] pt-5 sm:grid-cols-2 lg:grid-cols-3">
          <label className="block text-xs font-semibold text-[#382052]">
            Continent
            <select
              aria-label="Select continent"
              className="mt-1.5 h-10 w-full rounded-lg border border-[#d6d8e0] bg-[#faf8fd] px-3 text-sm font-medium text-[#241638]"
              value={selectedContinent}
              onChange={(e) => setSelectedContinent(e.target.value)}
            >
              {continents.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label} {c.available ? "(Active)" : "— Unavailable (Coming later)"}
                </option>
              ))}
            </select>
          </label>

          {continentObj?.available ? (
            <label className="block text-xs font-semibold text-[#382052]">
              Country Profile ({countriesForContinent.length} available)
              <select
                aria-label="Select country"
                className="mt-1.5 h-10 w-full rounded-lg border border-[#d6d8e0] bg-white px-3 text-sm font-medium text-[#241638]"
                value={selectedCountryCode}
                onChange={(e) => {
                  setSelectedCountryCode(e.target.value);
                  setActiveSection("environment");
                }}
                disabled={!countriesForContinent.length}
              >
                {countriesForContinent.length ? (
                  countriesForContinent.map((p) => (
                    <option key={p.id} value={p.country_code}>
                      {p.country_name} ({niceLabel(p.verification_status)})
                    </option>
                  ))
                ) : (
                  <option value="">No verified country profiles published yet</option>
                )}
              </select>
            </label>
          ) : (
            <div className="flex items-center rounded-lg border border-dashed border-[#e2d9ee] bg-[#faf8fd] px-4 py-2 text-xs text-[#6b7080]">
              Country profiles for <b className="mx-1 text-[#241638]">{selectedContinent}</b> are currently unavailable
              and marked as coming later.
            </div>
          )}

          <div className="flex items-end">
            <button
              type="button"
              onClick={() => setSignalOpen((v) => !v)}
              className="h-10 w-full rounded-lg border border-[#e2d9ee] bg-[#f5f1fc] px-3 text-xs font-semibold text-[#5935a8] transition hover:bg-[#ebe3fb]"
            >
              <Sparkles size={13} className="mr-1.5 inline" />
              {signalOpen ? "Hide Signal Contribution Form" : "Submit Regulatory / Market Update Tip"}
            </button>
          </div>
        </div>

        {signalOpen && (
          <form onSubmit={submitVoluntarySignal} className="mt-4 space-y-3 rounded-xl border border-[#e2d9ee] bg-[#faf8fd] p-4">
            <div className="flex items-center justify-between">
              <b className="text-xs uppercase tracking-wider text-[#5935a8]">
                Voluntary Market Signal Contribution (Verified before publication)
              </b>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <input
                required
                className="h-9 rounded-md border border-[#d6d8e0] bg-white px-3 text-xs"
                placeholder="Signal headline (e.g. New tariff circular)"
                value={signalTitle}
                onChange={(e) => setSignalTitle(e.target.value)}
              />
              <input
                className="h-9 rounded-md border border-[#d6d8e0] bg-white px-3 text-xs"
                placeholder="Industry / sector"
                value={signalIndustry}
                onChange={(e) => setSignalIndustry(e.target.value)}
              />
              <input
                type="url"
                className="h-9 rounded-md border border-[#d6d8e0] bg-white px-3 text-xs"
                placeholder="Official source URL (optional)"
                value={signalSourceUrl}
                onChange={(e) => setSignalSourceUrl(e.target.value)}
              />
            </div>
            <textarea
              required
              rows={2}
              className="w-full rounded-md border border-[#d6d8e0] bg-white p-2.5 text-xs"
              placeholder="Describe the regulatory, tax, incentive, or market development and its reference..."
              value={signalSummary}
              onChange={(e) => setSignalSummary(e.target.value)}
            />
            <button type="submit" disabled={submittingSignal} className="btn btn-primary btn-small">
              {submittingSignal ? "Submitting…" : "Send to Verification Queue"}
            </button>
          </form>
        )}
      </section>

      {loadingCatalog ? (
        <div className="loading">
          <LoaderCircle className="spin" /> Loading Business &amp; Investment profiles…
        </div>
      ) : catalogError ? (
        <div className="rounded-xl border border-[#f2c9c4] bg-[#fff5f4] p-5 text-sm text-[#8a322a]">
          <AlertTriangle size={18} className="mb-1 inline mr-2" />
          {catalogError}
        </div>
      ) : !continentObj?.available ? (
        <div className="empty-state large">
          <Globe2 size={28} />
          <h2>{selectedContinent} — Coming Later</h2>
          <p>
            {selectedContinent} investment intelligence is not active yet. Select <b>Africa</b> in the continent
            dropdown to access verified country profiles, or submit a Service Request for custom country research.
          </p>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            <button type="button" className="btn btn-primary btn-small" onClick={() => setSelectedContinent("Africa")}>
              Switch to Africa
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-small"
              onClick={() => onOpenServiceRequest(`Custom Country Investment Briefing — ${selectedContinent}`)}
            >
              Request Country Briefing
            </button>
          </div>
        </div>
      ) : !activeProfile ? (
        <div className="empty-state large">
          <Globe2 size={28} />
          <h2>No published country profile selected</h2>
          <p>
            Only verified and approved country profiles are published here. Incomplete profiles are never activated as
            premium products.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Country Verification & Metadata Banner */}
          <section className="rounded-2xl border border-[#e7e0f0] bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#eee8fb] px-2.5 py-0.5 text-[11px] font-semibold text-[#5935a8]">
                    <BadgeCheck size={13} /> Verification: {niceLabel(activeProfile.verification_status)}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#e2d9ee] bg-[#faf8fd] px-2.5 py-0.5 text-[11px] font-semibold text-[#382052]">
                    Profile Status: {niceLabel(activeProfile.research_status)}
                  </span>
                  <span className="text-xs text-[#6b7080]">
                    Last Verified:{" "}
                    <b>
                      {activeProfile.last_verified_at
                        ? new Date(activeProfile.last_verified_at).toLocaleDateString()
                        : "Pending"}
                    </b>{" "}
                    · Updated:{" "}
                    <b>
                      {activeProfile.updated_at
                        ? new Date(activeProfile.updated_at).toLocaleDateString()
                        : "Current"}
                    </b>
                  </span>
                </div>
                <h2 className="mt-2.5 text-2xl font-bold text-[#241638]">
                  {activeProfile.country_name} — Business &amp; Investment Profile
                </h2>
                <p className="mt-1 text-sm font-medium text-[#5935a8]">{preview.headline || ""}</p>
                <p className="mt-2 text-sm leading-relaxed text-[#5c6270]">{preview.summary || ""}</p>
              </div>

              <div className="flex flex-col items-end gap-2">
                {entitled ? (
                  <>
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#e9f8f1] px-3 py-1.5 text-xs font-semibold text-[#166d46]">
                      <CheckCircle2 size={14} /> Full Profile Unlocked
                    </span>
                    <button
                      type="button"
                      className="btn btn-secondary btn-small"
                      onClick={() => window.print()}
                    >
                      <Printer size={13} /> Print / Save Brief
                    </button>
                  </>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#eadcc3] bg-[#fffaf0] px-3 py-1.5 text-xs font-semibold text-[#7a5821]">
                    <LockKeyhole size={14} /> Premium Dossier
                  </span>
                )}
              </div>
            </div>

            {/* Investor Type Tailoring Switcher */}
            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#f0ebf6] pt-4">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#5935a8] mr-1">
                Tailor rules for:
              </span>
              {(
                [
                  { id: "all", label: "All Investors" },
                  { id: "foreign", label: "Foreign Investor / JV" },
                  { id: "local", label: "Local Citizen Investor" },
                  { id: "free_zone", label: "Export / Free Zone (≥70%)" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setInvestorType(opt.id)}
                  className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                    investorType === opt.id
                      ? "bg-[#241638] text-white"
                      : "border border-[#e2d9ee] bg-[#faf8fd] text-[#382052] hover:bg-[#eee8fb]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* At-a-Glance Regulatory Snapshot Strip */}
            {snapshot && (
              <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {SNAPSHOT_LABELS.filter((item) => snapshot[item.key]).map((item) => (
                  <div
                    key={item.key}
                    className="rounded-lg border border-[#e7e0f0] bg-[#faf8fd] px-3 py-2"
                  >
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-[#6b7080]">
                      {item.label}
                    </div>
                    <div className="mt-0.5 text-xs font-bold text-[#241638]">{snapshot[item.key]}</div>
                  </div>
                ))}
              </div>
            )}

            {Array.isArray(preview.key_highlights) && preview.key_highlights.length > 0 && (
              <div className="mt-4 grid gap-2 rounded-xl border border-[#f0ebf6] bg-[#faf8fd] p-4 sm:grid-cols-2">
                {preview.key_highlights.map((h: string, i: number) => (
                  <div key={i} className="flex items-start gap-2 text-xs text-[#382052]">
                    <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-[#7650c8]" />
                    <span>{h}</span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {loadingCountry ? (
            <div className="loading">
              <LoaderCircle className="spin" /> Verifying country access…
            </div>
          ) : entitled && full ? (
            /* FULL ENTITLED COUNTRY PROFILE (SECTIONS A - G) */
            <section className="rounded-2xl border border-[#e7e0f0] bg-white p-6 shadow-sm space-y-5">
              <div className="flex flex-wrap gap-2 border-b border-[#f0ebf6] pb-3">
                {SECTION_TABS.map((t) => {
                  const Icon = t.icon;
                  const active = activeSection === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setActiveSection(t.id)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                        active
                          ? "bg-[#241638] text-white"
                          : "border border-[#e7e0f0] bg-[#faf8fd] text-[#382052] hover:bg-[#f0ebf8]"
                      }`}
                    >
                      <Icon size={14} /> {t.label}
                    </button>
                  );
                })}
              </div>

              {activeSection === "environment" && full.business_environment && (
                <div className="space-y-4">
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="rounded-xl border border-[#f0ebf6] p-4">
                      <h3 className="text-sm font-bold text-[#241638]">General Business Environment</h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#4b3a5a]">
                        {full.business_environment.general_environment}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#f0ebf6] p-4">
                      <h3 className="text-sm font-bold text-[#241638]">Economic Conditions</h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#4b3a5a]">
                        {full.business_environment.economic_conditions}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#f0ebf6] p-4">
                      <h3 className="text-sm font-bold text-[#241638]">Government Economic Priorities</h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#4b3a5a]">
                        {full.business_environment.government_priorities}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#f0ebf6] p-4">
                      <h3 className="text-sm font-bold text-[#241638]">Political &amp; Regulatory Developments</h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#4b3a5a]">
                        {full.business_environment.political_regulatory_developments}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#f0ebf6] p-4">
                      <h3 className="text-sm font-bold text-[#241638]">Infrastructure &amp; Operating Conditions</h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#4b3a5a]">
                        {full.business_environment.infrastructure_operating_conditions}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#f0ebf6] p-4">
                      <h3 className="text-sm font-bold text-[#241638]">Market Accessibility</h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#4b3a5a]">
                        {full.business_environment.market_accessibility}
                      </p>
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#eadcc3] bg-[#fffaf0] p-4">
                    <h3 className="text-sm font-bold text-[#7a5821]">Key Investment Risks</h3>
                    <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-[#694c1c]">
                      {(full.business_environment.investment_risks || []).map((risk: string, idx: number) => (
                        <li key={idx}>{risk}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              {activeSection === "industries" && Array.isArray(full.priority_industries) && (
                <div className="space-y-4">
                  <div className="relative max-w-md">
                    <Search size={14} className="absolute left-3 top-2.5 text-[#6b7080]" />
                    <input
                      className="h-9 w-full rounded-lg border border-[#d6d8e0] bg-[#faf8fd] pl-8 pr-3 text-xs"
                      placeholder="Filter priority industries or opportunities..."
                      value={sectionSearch}
                      onChange={(e) => setSectionSearch(e.target.value)}
                    />
                  </div>
                  <div className="grid gap-4 md:grid-cols-2">
                    {filteredIndustries.map((ind: any, idx: number) => (
                    <article key={idx} className="rounded-xl border border-[#e7e0f0] bg-[#faf8fd] p-4 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-bold text-[#241638]">{ind.sector}</h3>
                        <span className="rounded-full bg-[#eee8fb] px-2.5 py-0.5 text-[11px] font-semibold text-[#5935a8]">
                          {ind.suitability}
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed text-[#4b3a5a]">{ind.rationale}</p>
                      <div className="text-xs">
                        <b className="text-[#241638]">Opportunities:</b>{" "}
                        <span className="text-[#5c6270]">{(ind.opportunities || []).join(" · ")}</span>
                      </div>
                      <div className="text-xs">
                        <b className="text-[#241638]">Barriers to Entry:</b>{" "}
                        <span className="text-[#5c6270]">{(ind.barriers || []).join(" · ")}</span>
                      </div>
                      <div className="text-xs">
                        <b className="text-[#7a5821]">Associated Risks:</b>{" "}
                        <span className="text-[#694c1c]">{(ind.risks || []).join(" · ")}</span>
                      </div>
                    </article>
                    ))}
                  </div>
                </div>
              )}

              {activeSection === "eligibility" && full.eligibility && (
                <div className="space-y-4">
                  <div className="grid gap-4 md:grid-cols-2">
                    <div
                      className={`rounded-xl border p-4 space-y-2 ${
                        investorType === "local" ? "border-[#5935a8] bg-[#f5f1fc] ring-1 ring-[#cbb8f5]" : "border-[#e7e0f0]"
                      }`}
                    >
                      <div className="eyebrow">
                        LOCAL INVESTORS (CITIZENS){investorType === "local" ? " · SELECTED" : ""}
                      </div>
                      <p className="text-xs text-[#4b3a5a]">
                        <b>Minimum Capital:</b> {full.eligibility.local_investors?.minimum_capital}
                      </p>
                      <p className="text-xs text-[#4b3a5a]">
                        <b>Ownership &amp; Reserved Sectors:</b>{" "}
                        {full.eligibility.local_investors?.ownership_and_reserved_activities}
                      </p>
                      <p className="text-xs text-[#4b3a5a]">
                        <b>Registration &amp; Compliance:</b>{" "}
                        {full.eligibility.local_investors?.registration_and_compliance}
                      </p>
                    </div>

                    <div
                      className={`rounded-xl border p-4 space-y-2 ${
                        investorType === "foreign" || investorType === "free_zone"
                          ? "border-[#5935a8] bg-[#f5f1fc] ring-1 ring-[#cbb8f5]"
                          : "border-[#d8c8ee] bg-[#faf8fd]"
                      }`}
                    >
                      <div className="eyebrow">
                        FOREIGN INVESTORS &amp; JOINT VENTURES
                        {investorType === "foreign" || investorType === "free_zone" ? " · SELECTED" : ""}
                      </div>
                      <p className="text-xs font-semibold text-[#5935a8]">
                        {full.eligibility.foreign_investors?.capital_thresholds_note}
                      </p>
                      <p className="text-xs text-[#4b3a5a]">
                        <b>Non-Trading Sectors:</b> {full.eligibility.foreign_investors?.non_trading_sectors}
                      </p>
                      <p className="text-xs text-[#4b3a5a]">
                        <b>Trading Enterprises:</b> {full.eligibility.foreign_investors?.trading_enterprises}
                      </p>
                      <p className="text-xs text-[#4b3a5a]">
                        <b>Joint Venture Rules:</b> {full.eligibility.foreign_investors?.joint_venture_rules}
                      </p>
                      <p className="text-xs text-[#4b3a5a]">
                        <b>Reserved Activities:</b> {full.eligibility.foreign_investors?.reserved_activities}
                      </p>
                      <p className="text-xs text-[#4b3a5a]">
                        <b>Work Permits &amp; Quotas:</b> {full.eligibility.foreign_investors?.work_permits_and_quotas}
                      </p>
                    </div>
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="rounded-xl border border-[#f0ebf6] p-4">
                      <h3 className="text-sm font-bold text-[#241638]">Registration &amp; Regulatory Approvals</h3>
                      <ol className="mt-2 space-y-1.5 text-xs text-[#4b3a5a]">
                        {(full.eligibility.registration_steps || []).map((step: string, idx: number) => (
                          <li key={idx}>{step}</li>
                        ))}
                      </ol>
                    </div>
                    <div className="rounded-xl border border-[#f0ebf6] p-4">
                      <h3 className="text-sm font-bold text-[#241638]">Required Documentation</h3>
                      <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-[#4b3a5a]">
                        {(full.eligibility.required_documentation || []).map((doc: string, idx: number) => (
                          <li key={idx}>{doc}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )}

              {activeSection === "incentives" && Array.isArray(full.manufacturing_incentives) && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#d8c8ee] bg-[#f5f1fc] p-3 text-xs text-[#4b2d7f]">
                    <span>
                      Every incentive distinguishes <b>Automatic Statutory Entitlements</b> from{" "}
                      <b>Discretionary Approvals</b> and cites the governing statute.
                    </span>
                    <div className="flex flex-wrap gap-2">
                      <input
                        className="h-8 rounded border border-[#d6d8e0] bg-white px-2.5 text-xs text-[#241638]"
                        placeholder="Search incentive or law..."
                        value={sectionSearch}
                        onChange={(e) => setSectionSearch(e.target.value)}
                      />
                      <select
                        className="h-8 rounded border border-[#d6d8e0] bg-white px-2 text-xs text-[#241638]"
                        value={incentiveFilter}
                        onChange={(e) => setIncentiveFilter(e.target.value as any)}
                      >
                        <option value="all">All approval types</option>
                        <option value="automatic_statutory">Automatic Statutory</option>
                        <option value="discretionary_approval">Discretionary Approval</option>
                      </select>
                    </div>
                  </div>
                  {filteredIncentives.map((inc: any, idx: number) => (
                    <article key={idx} className="rounded-xl border border-[#e7e0f0] p-4 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-bold text-[#241638]">{inc.incentive_name}</h3>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            inc.approval_nature === "automatic_statutory"
                              ? "bg-[#e9f8f1] text-[#166d46]"
                              : "bg-[#fff4df] text-[#9a722e]"
                          }`}
                        >
                          {inc.approval_nature === "automatic_statutory"
                            ? "Automatic Statutory Entitlement"
                            : "Discretionary Approval Required"}
                        </span>
                      </div>

                      <div className="grid gap-2 text-xs text-[#4b3a5a] sm:grid-cols-2">
                        <div>
                          <b>Applicable Activity:</b> {inc.manufacturing_activity}
                        </div>
                        <div>
                          <b>Tax Rate / Exemption:</b> {inc.tax_rate_or_exemption}
                        </div>
                        <div>
                          <b>Eligibility Conditions:</b> {inc.eligibility_conditions}
                        </div>
                        <div>
                          <b>Duration:</b> {inc.duration}
                        </div>
                        <div>
                          <b>Minimum Investment:</b> {inc.minimum_investment}
                        </div>
                        <div>
                          <b>Geographical Restrictions:</b> {inc.geographical_restrictions}
                        </div>
                        <div>
                          <b>Required Approvals:</b> {inc.required_approvals}
                        </div>
                        <div>
                          <b>Responsible Institution:</b> {inc.responsible_institution}
                        </div>
                      </div>
                      <div className="rounded-lg bg-[#faf8fd] p-3 text-xs text-[#4b3a5a]">
                        <div>
                          <b>Application Procedure:</b> {inc.application_procedure}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                          <span>
                            <b>Legal Basis:</b> {inc.relevant_law_section}
                          </span>
                          {inc.official_source_url && (
                            <a
                              href={inc.official_source_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-semibold text-[#5935a8] hover:underline"
                            >
                              Official Source <ExternalLink size={12} />
                            </a>
                          )}
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}

              {activeSection === "legal" && Array.isArray(full.legal_regulatory_framework) && (
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-2">
                    <input
                      className="h-9 flex-1 min-w-[200px] rounded-lg border border-[#d6d8e0] bg-[#faf8fd] px-3 text-xs"
                      placeholder="Search laws, statutes, rules, or regulations..."
                      value={sectionSearch}
                      onChange={(e) => setSectionSearch(e.target.value)}
                    />
                    <select
                      className="h-9 rounded-lg border border-[#d6d8e0] bg-white px-2.5 text-xs"
                      value={legalStatusFilter}
                      onChange={(e) => setLegalStatusFilter(e.target.value as any)}
                    >
                      <option value="all">All Legal Statuses</option>
                      <option value="current_law">Current Law</option>
                      <option value="administrative_guidance">Administrative Guidance</option>
                      <option value="outdated_repealed">Outdated / Repealed</option>
                    </select>
                  </div>
                  {filteredLaws.map((law: any, idx: number) => (
                    <div key={idx} className="rounded-xl border border-[#e7e0f0] p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="eyebrow">{law.category}</span>
                          <h3 className="text-sm font-bold text-[#241638]">{law.title}</h3>
                        </div>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            law.status === "current_law"
                              ? "bg-[#e9f8f1] text-[#166d46]"
                              : law.status === "outdated_repealed"
                                ? "bg-[#fbeceb] text-[#a44d48]"
                                : "bg-[#edf3fc] text-[#426ca0]"
                          }`}
                        >
                          {niceLabel(law.status)}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#4b3a5a]">{law.summary}</p>
                      {law.official_url && (
                        <a
                          href={law.official_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#5935a8] hover:underline"
                        >
                          Official Reference <ExternalLink size={12} />
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {activeSection === "agencies" && (
                <div className="grid gap-3 md:grid-cols-2">
                  {(full.government_agencies || activeProfile.government_agencies_public || []).map((ag: any, idx: number) => (
                    <div key={idx} className="flex items-start justify-between gap-3 rounded-xl border border-[#e7e0f0] p-4">
                      <div>
                        <h3 className="text-sm font-bold text-[#241638]">{ag.name}</h3>
                        <p className="mt-0.5 text-xs text-[#5c6270]">{ag.mandate}</p>
                      </div>
                      {ag.url && (
                        <a
                          href={ag.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#5935a8] hover:underline"
                        >
                          Portal <ExternalLink size={12} />
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {activeSection === "assistance" && (
                <DirectAssistanceBlock
                  countryCode={activeProfile.country_code}
                  countryName={activeProfile.country_name}
                  ghanaContact={ghanaContact}
                  agencies={full.government_agencies || activeProfile.government_agencies_public || []}
                  directPublic={activeProfile.direct_assistance_public}
                  onOpenServiceRequest={onOpenServiceRequest}
                  onOpenAppointment={onOpenAppointment}
                />
              )}

              {activeSection === "checklist" && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#d8c8ee] bg-[#f5f1fc] p-4">
                    <div>
                      <div className="eyebrow">BEFORE YOU INVEST</div>
                      <h3 className="text-sm font-bold text-[#241638]">
                        {activeProfile.country_name} Regulatory &amp; Compliance Readiness Checklist
                      </h3>
                      <p className="text-xs text-[#4b3a5a]">
                        Progress is saved in your browser for{" "}
                        {investorType === "all" ? "all investors" : niceLabel(investorType) + " investors"}.
                      </p>
                    </div>
                    <div className="text-right">
                      <div className="text-lg font-bold text-[#5935a8]">
                        {completedChecklistCount} / {checklistItems.length}
                      </div>
                      <div className="text-[11px] text-[#6b7080]">steps checked</div>
                    </div>
                  </div>
                  {checklistItems.length > 0 && (
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#eee8fb]">
                      <div
                        className="h-full bg-[#5935a8] transition-all"
                        style={{ width: `${Math.round((completedChecklistCount / checklistItems.length) * 100)}%` }}
                      />
                    </div>
                  )}
                  <div className="space-y-2.5">
                    {checklistItems.map((item, idx) => {
                      const checked = Boolean(checkedSteps[item.step]);
                      return (
                        <label
                          key={idx}
                          className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition ${
                            checked
                              ? "border-[#bfe3d2] bg-[#f4fbf8]"
                              : "border-[#e7e0f0] bg-white hover:border-[#cbb8f5]"
                          }`}
                        >
                          <input
                            type="checkbox"
                            className="mt-1 h-4 w-4 accent-[#5935a8]"
                            checked={checked}
                            onChange={() => toggleChecklistStep(item.step)}
                          />
                          <div className="space-y-0.5 text-xs">
                            <div className="flex flex-wrap items-center gap-2">
                              <b className={`text-sm ${checked ? "line-through text-[#4d7564]" : "text-[#241638]"}`}>
                                {idx + 1}. {item.step}
                              </b>
                              {item.authority && (
                                <span className="rounded-full bg-[#eee8fb] px-2 py-0.5 text-[10px] font-semibold text-[#5935a8]">
                                  {item.authority}
                                </span>
                              )}
                              {item.applies_to && item.applies_to !== "all" && (
                                <span className="rounded-full border border-[#eadcc3] bg-[#fffaf0] px-2 py-0.5 text-[10px] font-semibold text-[#7a5821]">
                                  {niceLabel(item.applies_to)}
                                </span>
                              )}
                            </div>
                            {item.details && <p className="text-[#4b3a5a] leading-relaxed">{item.details}</p>}
                          </div>
                        </label>
                      );
                    })}
                    {!checklistItems.length && (
                      <p className="rounded-xl border border-dashed p-5 text-center text-xs text-[#6b7080]">
                        No specific checklist items configured for this country profile yet.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </section>
          ) : (
            /* LOCKED PREMIUM PREVIEW + PUBLIC AGENCIES + GHANA ASSISTANCE + PURCHASE OPTIONS */
            <div className="space-y-6">
              <section className="rounded-2xl border border-[#d8c8ee] bg-white p-6 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="max-w-2xl">
                    <div className="eyebrow">PREMIUM COUNTRY INTELLIGENCE</div>
                    <h3 className="mt-1 text-lg font-bold text-[#241638]">
                      Unlock Full {activeProfile.country_name} Investment Dossier (Sections A–H)
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#5c6270]">
                      Gain verified full access to Business Environment, 11 Priority Industry Evaluations, Local vs.
                      Foreign Eligibility Rules, Manufacturing Tax &amp; Customs Incentives, Constitutional &amp;
                      Statutory Framework, and Operational Procedures.
                    </p>
                    {Array.isArray(preview.covered_sections) && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {preview.covered_sections.map((sec: string) => (
                          <span
                            key={sec}
                            className="rounded-md border border-[#e7e0f0] bg-[#faf8fd] px-2.5 py-1 text-[11px] font-medium text-[#382052]"
                          >
                            {sec}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {linkedProduct ? (
                    <div className="rounded-xl border border-[#e2d9ee] bg-[#faf8fd] p-4 min-w-[240px]">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-[#5935a8]">
                        {niceLabel(linkedProduct.pricing_method)}
                      </div>
                      <div className="mt-1 text-2xl font-bold text-[#241638]">
                        {formatMoney(linkedProduct.price, (linkedProduct.currency || "USD").toUpperCase())}
                      </div>
                      <div className="mt-3 flex flex-col gap-2">
                        {effectiveOwnedIds.has(linkedProduct.id) ? (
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
                            {buyingProductId === linkedProduct.id ? "Connecting…" : "Unlock Country Profile"}
                          </button>
                        )}
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-primary btn-small"
                      onClick={() => onOpenServiceRequest(`Full Investment Profile — ${activeProfile.country_name}`)}
                    >
                      Request Country Dossier
                    </button>
                  )}
                </div>
              </section>

              <section className="rounded-2xl border border-[#e7e0f0] bg-white p-6 shadow-sm space-y-4">
                <h3 className="text-base font-bold text-[#241638]">
                  Direct Business Assistance &amp; Verified Government Agencies ({activeProfile.country_name})
                </h3>
                <DirectAssistanceBlock
                  countryCode={activeProfile.country_code}
                  countryName={activeProfile.country_name}
                  ghanaContact={ghanaContact}
                  agencies={activeProfile.government_agencies_public || []}
                  directPublic={activeProfile.direct_assistance_public}
                  onOpenServiceRequest={onOpenServiceRequest}
                  onOpenAppointment={onOpenAppointment}
                />
              </section>
            </div>
          )}

          {/* Related Commercial Investment Products & Regulatory Subscriptions */}
          {combinedCountryProducts.length > 0 && (
            <section className="rounded-2xl border border-[#e7e0f0] bg-white p-6 shadow-sm space-y-4">
              <div>
                <div className="eyebrow">ANALYSIS REPORTS &amp; SUBSCRIPTIONS</div>
                <h3 className="mt-1 text-lg font-bold text-[#241638]">
                  {activeProfile.country_name} Reports, Sector Briefs &amp; Regulatory Updates
                </h3>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                {combinedCountryProducts.map((p) => {
                  const owned = effectiveOwnedIds.has(p.id);
                  return (
                    <article key={p.id} className="flex flex-col justify-between rounded-xl border border-[#e7e0f0] p-4">
                      <div>
                        <span className="eyebrow">{niceLabel(p.product_type)}</span>
                        <h4 className="mt-1 text-sm font-bold text-[#241638]">{p.title}</h4>
                        <p className="mt-1 text-xs text-[#5c6270]">{p.description}</p>
                      </div>
                      <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#f0ebf6] pt-3">
                        <b className="text-sm text-[#5935a8]">
                          {p.pricing_method === "quote"
                            ? "Quotation required"
                            : `${formatMoney(p.price, (p.currency || "USD").toUpperCase())}${
                                p.pricing_method === "subscription" ? " / quarter" : ""
                              }`}
                        </b>
                        {owned ? (
                          <Link
                            className="btn btn-primary btn-small"
                            to={`/dashboard?tab=my-information&open=${encodeURIComponent(p.id)}`}
                          >
                            Open in Dashboard
                          </Link>
                        ) : p.pricing_method === "quote" ? (
                          <button
                            type="button"
                            className="btn btn-primary btn-small"
                            onClick={() => onOpenServiceRequest(p.title)}
                          >
                            Request Quote
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-primary btn-small"
                            disabled={buyingProductId === p.id}
                            onClick={() => onPurchaseProduct(p)}
                          >
                            {p.pricing_method === "subscription" ? "Subscribe" : "Select & Purchase"}
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {/* Preserved Directory Intelligence Records for this Country */}
          {preservedCountryRecords.length > 0 && (
            <section className="rounded-2xl border border-[#e7e0f0] bg-white p-6 shadow-sm space-y-3">
              <div>
                <div className="eyebrow">PRESERVED COUNTRY INTELLIGENCE RECORDS</div>
                <h3 className="mt-1 text-base font-bold text-[#241638]">
                  Additional Verified Records for {activeProfile.country_name}
                </h3>
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                {preservedCountryRecords.map((rec) => (
                  <div key={rec.id} className="rounded-xl border border-[#f0ebf6] p-4">
                    <span className="eyebrow">{rec.sector_name}</span>
                    <h4 className="mt-1 text-sm font-bold text-[#241638]">{rec.title}</h4>
                    {rec.summary && <p className="mt-1 text-xs text-[#5c6270]">{rec.summary}</p>}
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}

function DirectAssistanceBlock({
  countryCode,
  countryName,
  ghanaContact,
  agencies,
  directPublic,
  onOpenServiceRequest,
  onOpenAppointment,
}: {
  countryCode: string;
  countryName: string;
  ghanaContact: Record<string, any> | null;
  agencies: Array<{ name: string; mandate: string; url?: string }>;
  directPublic: Record<string, any>;
  onOpenServiceRequest: (topic?: string) => void;
  onOpenAppointment: (topic?: string) => void;
}) {
  const isGhana = countryCode === "GH";

  if (isGhana) {
    return (
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-[#d8c8ee] bg-[#f5f1fc] p-5 space-y-3">
          <div className="eyebrow">OFFICIAL GHANA BUSINESS ASSISTANCE</div>
          <h3 className="text-base font-bold text-[#241638]">
            {ghanaContact?.organization_name || "Amineva Global"} — Ghana Establishment Desk
          </h3>
          <p className="text-xs leading-relaxed text-[#4b3a5a]">
            {ghanaContact?.assistance_scope ||
              "Direct consultation and business establishment support for investors and manufacturers entering or expanding in Ghana."}
          </p>

          <div className="space-y-1.5 rounded-lg bg-white p-3.5 text-xs text-[#241638]">
            {ghanaContact?.contact_person && (
              <div>
                <b>Contact Desk:</b> {ghanaContact.contact_person}
              </div>
            )}
            {ghanaContact?.email && (
              <div className="flex items-center gap-1.5">
                <Mail size={13} className="text-[#5935a8]" />
                <span>{ghanaContact.email}</span>
              </div>
            )}
            {ghanaContact?.phone && (
              <div className="flex items-center gap-1.5">
                <Phone size={13} className="text-[#5935a8]" />
                <span>{ghanaContact.phone}</span>
              </div>
            )}
            {ghanaContact?.office_address && (
              <div className="flex items-center gap-1.5">
                <MapPin size={13} className="text-[#5935a8]" />
                <span>{ghanaContact.office_address}</span>
              </div>
            )}
            {ghanaContact?.consultation_hours && (
              <div>
                <b>Hours:</b> {ghanaContact.consultation_hours}
              </div>
            )}
            {ghanaContact?.website_url && (
              <div className="flex items-center gap-1.5">
                <Globe2 size={13} className="text-[#5935a8]" />
                <a
                  href={ghanaContact.website_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-[#5935a8] hover:underline"
                >
                  {ghanaContact.website_url}
                </a>
              </div>
            )}
            {!ghanaContact?.phone && !ghanaContact?.email && !ghanaContact?.office_address && (
              <p className="text-[11px] text-[#6b7080]">
                Direct inquiries and consultations are routed through Amineva Global&apos;s official Service Request and
                Appointment channels below.
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="btn btn-primary btn-small"
              onClick={() => onOpenAppointment("Ghana Business Establishment Consultation")}
            >
              <CalendarDays size={14} /> Book Paid Consultation
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-small"
              onClick={() => onOpenServiceRequest("Ghana Business Establishment & Regulatory Assistance")}
            >
              <FileText size={14} /> Request Establishment Assistance
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-[#e7e0f0] p-5 space-y-2.5">
          <div className="eyebrow">VERIFIED PUBLIC INSTITUTIONS (GHANA)</div>
          {agencies.slice(0, 6).map((ag, idx) => (
            <div key={idx} className="flex items-center justify-between gap-2 border-b border-[#f0ebf6] pb-2 text-xs">
              <div>
                <b className="text-[#241638]">{ag.name}</b>
                <span className="block text-[11px] text-[#6b7080]">{ag.mandate}</span>
              </div>
              {ag.url && (
                <a
                  href={ag.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0 font-semibold text-[#5935a8] hover:underline"
                >
                  Visit
                </a>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Non-Ghana countries: do NOT imply Amineva Global has local offices unless explicitly configured
  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-[#e7e0f0] bg-[#faf8fd] p-4 text-xs text-[#4b3a5a]">
        {directPublic?.local_representative_note ||
          `Verified government institutions for ${countryName} are listed below. Amineva Global provides desk-based research and cross-border intelligence through Service Requests and does not represent local physical offices in ${countryName} unless explicitly appointed.`}
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {agencies.map((ag, idx) => (
          <div key={idx} className="flex items-center justify-between gap-2 rounded-xl border border-[#e7e0f0] p-3 text-xs">
            <div>
              <b className="text-[#241638]">{ag.name}</b>
              <span className="block text-[11px] text-[#6b7080]">{ag.mandate}</span>
            </div>
            {ag.url && (
              <a
                href={ag.url}
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0 font-semibold text-[#5935a8] hover:underline"
              >
                Official Portal
              </a>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
