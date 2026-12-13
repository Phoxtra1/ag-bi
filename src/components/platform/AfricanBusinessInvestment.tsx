import React, { useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Globe2,
  Landmark,
  MapPin,
  Scale,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Users,
} from "lucide-react";
import type { DirectoryRecord } from "./types";

type EligibilityStatus = "qualified" | "under_assessment" | "restricted_high_risk";
type DetailTab = "overview" | "opportunities" | "regulations" | "establishment" | "assistance" | "evidence";
type DataObject = Record<string, unknown>;

type InvestmentProfile = {
  eligibility?: DataObject;
  executive_summary?: string;
  overview?: string;
  market_context?: string;
  investment_requirements?: DataObject;
  sectors?: unknown[];
  regulations?: unknown[];
  legal_references?: unknown[];
  registration_procedure?: unknown[];
  government_institutions?: unknown[];
  professional_representatives?: unknown[];
  risks?: unknown[];
  evidence_sources?: unknown[];
  dipa_analysis?: DataObject;
  [key: string]: unknown;
};

const PROFILE_MARKER = "african_business_investment_country";

const asObject = (value: unknown): DataObject =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as DataObject) : {};

const asItems = (value: unknown): DataObject[] => {
  if (!Array.isArray(value)) return [];
  return value.map((item) => (typeof item === "string" ? { description: item } : asObject(item)));
};

const textValue = (value: unknown): string => {
  if (typeof value === "string" || typeof value === "number") return String(value);
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return "";
};

const firstValue = (...values: unknown[]): string => {
  for (const value of values) {
    const text = textValue(value).trim();
    if (text) return text;
  }
  return "";
};

const humanise = (value: string): string =>
  value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

const dateLabel = (value: unknown): string => {
  const raw = textValue(value);
  if (!raw) return "Not recorded";
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? raw : parsed.toLocaleDateString();
};

const eligibleStatus = (profile: InvestmentProfile): EligibilityStatus => {
  const status = textValue(asObject(profile.eligibility).status).toLowerCase();
  if (status === "qualified") return "qualified";
  if (status === "restricted_high_risk" || status === "restricted" || status === "high_risk") {
    return "restricted_high_risk";
  }
  return "under_assessment";
};

const statusLabel = (status: EligibilityStatus): string => {
  if (status === "qualified") return "Qualified";
  if (status === "restricted_high_risk") return "Restricted / High Risk";
  return "Under Assessment";
};

const statusClass = (status: EligibilityStatus): string => {
  if (status === "qualified") return "border-emerald-200 bg-emerald-50 text-emerald-800";
  if (status === "restricted_high_risk") return "border-rose-200 bg-rose-50 text-rose-800";
  return "border-amber-200 bg-amber-50 text-amber-800";
};

const hasWebUrl = (value: unknown): value is string =>
  typeof value === "string" && /^https?:\/\//i.test(value.trim());

const itemTitle = (item: DataObject): string =>
  firstValue(item.title, item.name, item.topic, item.law_name, item.institution, item.organisation, item.authority, item.description) || "Information item";

const itemUrl = (item: DataObject): string | null => {
  for (const value of [item.official_url, item.source_url, item.url, item.website, item.document_url]) {
    if (hasWebUrl(value)) return value;
  }
  return null;
};

const sectorNamesFor = (profile: InvestmentProfile): string[] =>
  asItems(profile.sectors)
    .map((item) => firstValue(item.name, item.sector, item.industry, item.description))
    .filter(Boolean);

function DetailValue({ label, value }: { label: string; value: unknown }) {
  const display = textValue(value);
  if (!display) return null;
  return (
    <div className="rounded-lg border border-[#eee8f5] bg-white p-3">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-[#766b88]">{label}</p>
      <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-[#332744]">{display}</p>
    </div>
  );
}

function EmptySection({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-[#d9cfe8] bg-[#fbf9fe] p-6 text-sm text-[#6b6179]">
      {children}
    </div>
  );
}

function EvidenceLink({ item }: { item: DataObject }) {
  const url = itemUrl(item);
  return (
    <article className="rounded-lg border border-[#e9e2f1] bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h4 className="text-sm font-semibold text-[#2c203c]">{itemTitle(item)}</h4>
          {firstValue(item.document_type, item.source_type, item.instrument_type) && (
            <p className="mt-1 text-xs text-[#756a83]">
              {humanise(firstValue(item.document_type, item.source_type, item.instrument_type))}
            </p>
          )}
        </div>
        {url ? (
          <a className="inline-flex items-center gap-1 text-xs font-semibold text-[#5935a8] hover:underline" href={url} target="_blank" rel="noreferrer">
            Original source <ArrowUpRight size={13} />
          </a>
        ) : (
          <span className="text-xs text-[#8a8293]">No source link supplied</span>
        )}
      </div>
      {firstValue(item.section, item.article, item.reference, item.citation) && (
        <p className="mt-2 text-xs text-[#554b63]">Reference: {firstValue(item.section, item.article, item.reference, item.citation)}</p>
      )}
      {firstValue(item.checked_at, item.last_verified_at, item.verification_date) && (
        <p className="mt-1 text-xs text-[#756a83]">Last checked: {dateLabel(firstValue(item.checked_at, item.last_verified_at, item.verification_date))}</p>
      )}
      {firstValue(item.notes, item.description, item.excerpt) && (
        <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[#574e64]">{firstValue(item.notes, item.description, item.excerpt)}</p>
      )}
    </article>
  );
}

function CountryDetail({ record, profile, onBack, onRequest }: {
  record: DirectoryRecord;
  profile: InvestmentProfile;
  onBack: () => void;
  onRequest: (topic: string) => void;
}) {
  const [tab, setTab] = useState<DetailTab>("overview");
  const status = eligibleStatus(profile);
  const requirements = asObject(profile.investment_requirements);
  const eligibility = asObject(profile.eligibility);
  const country = record.country || record.title;
  const sectorItems = asItems(profile.sectors);
  const regulations = asItems(profile.regulations);
  const legalReferences = asItems(profile.legal_references);
  const procedures = asItems(profile.registration_procedure);
  const institutions = asItems(profile.government_institutions);
  const representatives = asItems(profile.professional_representatives).filter(
    (item) => item.consent_confirmed === true && item.credentials_verified === true,
  );
  const risks = asItems(profile.risks);
  const evidence = asItems(profile.evidence_sources);
  const dipa = asObject(profile.dipa_analysis);
  const summary = firstValue(profile.executive_summary, profile.overview, record.summary);

  const tabs: { id: DetailTab; label: string; icon: React.ElementType }[] = [
    { id: "overview", label: "Overview", icon: Globe2 },
    { id: "opportunities", label: "Sector opportunities", icon: Building2 },
    { id: "regulations", label: "Regulations & law", icon: Scale },
    { id: "establishment", label: "Establishment", icon: ClipboardCheck },
    { id: "assistance", label: "Investor assistance", icon: Users },
    { id: "evidence", label: "Evidence & updates", icon: FileText },
  ];

  return (
    <div className="mx-auto max-w-[1440px] space-y-5 p-4 sm:p-6">
      <button type="button" onClick={onBack} className="inline-flex items-center gap-2 text-sm font-semibold text-[#5935a8] hover:underline">
        <ArrowLeft size={16} /> Back to country discovery
      </button>

      <section className="rounded-2xl bg-[#241638] p-5 text-white sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#c9b8ff]">Country investment profile</p>
            <h1 className="mt-2 text-2xl font-semibold sm:text-3xl">{country}</h1>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-white/75">{summary || "A country profile is available; its public summary has not been supplied."}</p>
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-white/70">
              <span className="inline-flex items-center gap-1"><MapPin size={13} /> {firstValue(record.geography, country)}</span>
              <span>Last verified: {dateLabel(record.last_verified_at)}</span>
            </div>
          </div>
          <span className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${statusClass(status)}`}>{statusLabel(status)}</span>
        </div>
        {status === "restricted_high_risk" && (
          <div className="mt-5 flex gap-2 rounded-lg border border-rose-200/40 bg-rose-950/30 p-3 text-sm text-rose-100">
            <ShieldAlert size={17} className="mt-0.5 shrink-0" />
            <span>{firstValue(eligibility.risk_summary, eligibility.assessment_summary, "This destination is subject to significant legal, political, security or operational concerns. Review the documented risks before proceeding.")}</span>
          </div>
        )}
        {status === "under_assessment" && (
          <div className="mt-5 rounded-lg border border-amber-100/30 bg-white/5 p-3 text-sm text-white/80">
            This destination is under assessment. Its inclusion is not an investment recommendation and outstanding verification work may remain.
          </div>
        )}
      </section>

      <nav className="flex gap-1 overflow-x-auto rounded-xl border border-[#e9e2f1] bg-white p-1">
        {tabs.map((item) => {
          const Icon = item.icon;
          return (
            <button key={item.id} type="button" onClick={() => setTab(item.id)} className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition ${tab === item.id ? "bg-[#241638] text-white" : "text-[#5e536e] hover:bg-[#f5f1fa]"}`}>
              <Icon size={14} /> {item.label}
            </button>
          );
        })}
      </nav>

      {tab === "overview" && (
        <div className="space-y-4">
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            <DetailValue label="Eligibility assessment" value={firstValue(eligibility.assessment_summary, eligibility.reason, eligibility.notes)} />
            <DetailValue label="Minimum capital" value={requirements.minimum_capital} />
            <DetailValue label="Foreign ownership" value={requirements.foreign_ownership} />
            <DetailValue label="Joint venture requirements" value={requirements.joint_venture} />
            <DetailValue label="Foreign exchange and repatriation" value={requirements.foreign_exchange_and_repatriation} />
            <DetailValue label="Tax overview" value={requirements.tax_obligations} />
          </div>
          {firstValue(profile.market_context) && (
            <section className="rounded-xl border border-[#e9e2f1] bg-white p-5">
              <h2 className="font-semibold text-[#2c203c]">Market context</h2>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[#5c5368]">{textValue(profile.market_context)}</p>
            </section>
          )}
          <section className="rounded-xl border border-[#e9e2f1] bg-white p-5">
            <h2 className="font-semibold text-[#2c203c]">Key investment and operating risks</h2>
            {risks.length ? (
              <div className="mt-3 grid gap-2 md:grid-cols-2">
                {risks.map((risk, index) => (
                  <div key={index} className="rounded-lg bg-[#faf8fd] p-3">
                    <p className="text-sm font-semibold text-[#342744]">{itemTitle(risk)}</p>
                    {firstValue(risk.description, risk.impact, risk.mitigation) && (
                      <p className="mt-1 text-sm leading-relaxed text-[#655a73]">{[risk.description, risk.impact, risk.mitigation].map(textValue).filter(Boolean).join(" · ")}</p>
                    )}
                  </div>
                ))}
              </div>
            ) : <EmptySection>No country-specific risk assessment has been published in this profile.</EmptySection>}
          </section>
        </div>
      )}

      {tab === "opportunities" && (
        <div className="space-y-3">
          {sectorItems.length ? sectorItems.map((sector, index) => (
            <article key={index} className="rounded-xl border border-[#e9e2f1] bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h2 className="text-base font-semibold text-[#2c203c]">{itemTitle(sector)}</h2>
                {firstValue(sector.suitability, sector.opportunity_level) && <span className="rounded-full bg-[#f0ebf8] px-2.5 py-1 text-[11px] font-semibold text-[#5935a8]">{firstValue(sector.suitability, sector.opportunity_level)}</span>}
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[#62586f]">{firstValue(sector.rationale, sector.why_suitable)}</p>
              <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                <DetailValue label="Market demand" value={sector.market_demand || sector.demand} />
                <DetailValue label="Supply gaps" value={sector.supply_gaps} />
                <DetailValue label="Competition" value={sector.competition || sector.market_saturation} />
                <DetailValue label="Infrastructure" value={sector.infrastructure} />
                <DetailValue label="Government incentives" value={sector.incentives} />
                <DetailValue label="Entry barriers" value={sector.entry_barriers} />
                <DetailValue label="Customers and markets" value={sector.customers || sector.target_market} />
                <DetailValue label="Export opportunities" value={sector.export_opportunities} />
                <DetailValue label="Sector risks" value={sector.risks} />
              </div>
              {asItems(sector.evidence).length > 0 && (
                <div className="mt-4 space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-[#766b88]">Supporting evidence</h3>
                  {asItems(sector.evidence).map((item, evidenceIndex) => <EvidenceLink key={evidenceIndex} item={item} />)}
                </div>
              )}
            </article>
          )) : <EmptySection>No sector-level investment opportunity assessments have been published for this country.</EmptySection>}
        </div>
      )}

      {tab === "regulations" && (
        <div className="space-y-4">
          <section className="rounded-xl border border-[#e9e2f1] bg-white p-5">
            <h2 className="font-semibold text-[#2c203c]">Business regulations and requirements</h2>
            {regulations.length ? (
              <div className="mt-3 space-y-3">
                {regulations.map((item, index) => (
                  <article key={index} className="rounded-lg border border-[#eee8f5] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-[#332744]">{itemTitle(item)}</h3>
                      {firstValue(item.applicability, item.requirement_type) && <span className="rounded-full bg-[#f5f1fa] px-2 py-1 text-[11px] font-medium text-[#5a4c6f]">{humanise(firstValue(item.applicability, item.requirement_type))}</span>}
                    </div>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[#5d536c]">{firstValue(item.requirement, item.description, item.details)}</p>
                    <div className="mt-3 grid gap-2 sm:grid-cols-2">
                      <DetailValue label="Legal foundation" value={firstValue(item.law_name, item.legal_basis)} />
                      <DetailValue label="Relevant section" value={firstValue(item.section, item.article)} />
                      <DetailValue label="Authority" value={firstValue(item.authority, item.regulator)} />
                      <DetailValue label="Last verified" value={dateLabel(item.last_verified_at || item.checked_at)} />
                    </div>
                    {itemUrl(item) && <a className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#5935a8] hover:underline" href={itemUrl(item)!} target="_blank" rel="noreferrer">View official document <ArrowUpRight size={13} /></a>}
                  </article>
                ))}
              </div>
            ) : <EmptySection>No detailed regulatory requirements have been published. Missing information is not treated as permission or an exemption.</EmptySection>}
          </section>
          <section className="rounded-xl border border-[#e9e2f1] bg-white p-5">
            <h2 className="font-semibold text-[#2c203c]">Constitutional and statutory references</h2>
            {legalReferences.length ? <div className="mt-3 grid gap-3 md:grid-cols-2">{legalReferences.map((item, index) => <EvidenceLink key={index} item={item} />)}</div> : <EmptySection>No constitutional, statutory or administrative legal references have been published for this country profile.</EmptySection>}
          </section>
        </div>
      )}

      {tab === "establishment" && (
        <div className="space-y-4">
          <section className="rounded-xl border border-[#e9e2f1] bg-white p-5">
            <h2 className="font-semibold text-[#2c203c]">Business establishment requirements</h2>
            <div className="mt-3 grid gap-2 md:grid-cols-2 xl:grid-cols-3">
              <DetailValue label="Registration authority" value={requirements.registration_authority} />
              <DetailValue label="Minimum capital" value={requirements.minimum_capital} />
              <DetailValue label="Local ownership" value={requirements.local_ownership} />
              <DetailValue label="Foreign ownership restrictions" value={requirements.foreign_ownership} />
              <DetailValue label="Licences and permits" value={requirements.licences_and_permits} />
              <DetailValue label="Labour and employment" value={requirements.employment_and_labour} />
              <DetailValue label="Immigration and work permits" value={requirements.immigration_and_work_permits} />
              <DetailValue label="Import and export" value={requirements.import_export} />
              <DetailValue label="Environmental compliance" value={requirements.environmental_compliance} />
            </div>
          </section>
          <section className="rounded-xl border border-[#e9e2f1] bg-white p-5">
            <h2 className="font-semibold text-[#2c203c]">Business registration procedure</h2>
            {procedures.length ? (
              <ol className="mt-3 space-y-3">
                {procedures.map((step, index) => (
                  <li key={index} className="flex gap-3 rounded-lg bg-[#faf8fd] p-3">
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#241638] text-xs font-semibold text-white">{index + 1}</span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-[#332744]">{itemTitle(step)}</p>
                      {firstValue(step.details, step.description) && <p className="mt-1 text-sm text-[#62586f]">{firstValue(step.details, step.description)}</p>}
                      <div className="mt-2 flex flex-wrap gap-3 text-xs text-[#756a83]">
                        {firstValue(step.authority, step.agency) && <span>Authority: {firstValue(step.authority, step.agency)}</span>}
                        {firstValue(step.fee, step.fees) && <span>Fee: {firstValue(step.fee, step.fees)}</span>}
                        {firstValue(step.processing_time, step.duration) && <span>Processing: {firstValue(step.processing_time, step.duration)}</span>}
                      </div>
                      {itemUrl(step) && <a className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#5935a8]" href={itemUrl(step)!} target="_blank" rel="noreferrer">Official procedure <ArrowUpRight size={12} /></a>}
                    </div>
                  </li>
                ))}
              </ol>
            ) : <EmptySection>No verified registration procedure has been added to this profile.</EmptySection>}
          </section>
        </div>
      )}

      {tab === "assistance" && (
        <div className="grid gap-4 xl:grid-cols-2">
          <section className="rounded-xl border border-[#e9e2f1] bg-white p-5">
            <h2 className="flex items-center gap-2 font-semibold text-[#2c203c]"><Landmark size={17} /> Government institutions</h2>
            {institutions.length ? (
              <div className="mt-3 space-y-3">
                {institutions.map((item, index) => (
                  <article key={index} className="rounded-lg border border-[#eee8f5] p-3">
                    <h3 className="text-sm font-semibold text-[#332744]">{itemTitle(item)}</h3>
                    {firstValue(item.role, item.responsibility, item.description) && <p className="mt-1 text-sm text-[#62586f]">{firstValue(item.role, item.responsibility, item.description)}</p>}
                    <div className="mt-2 space-y-1 text-xs text-[#62586f]">
                      {firstValue(item.telephone, item.phone) && <p>Telephone: {firstValue(item.telephone, item.phone)}</p>}
                      {firstValue(item.email, item.contact_email) && <p>Email: {firstValue(item.email, item.contact_email)}</p>}
                    </div>
                    {itemUrl(item) && <a className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#5935a8]" href={itemUrl(item)!} target="_blank" rel="noreferrer">Official channel <ArrowUpRight size={12} /></a>}
                  </article>
                ))}
              </div>
            ) : <EmptySection>No relevant official investment or business-registration agency contacts have been published.</EmptySection>}
          </section>
          <section className="rounded-xl border border-[#e9e2f1] bg-white p-5">
            <h2 className="flex items-center gap-2 font-semibold text-[#2c203c]"><Users size={17} /> Verified local professional representatives</h2>
            <p className="mt-1 text-xs text-[#756a83]">Private professional contacts are displayed only where consent and credential verification are explicitly recorded.</p>
            {representatives.length ? (
              <div className="mt-3 space-y-3">
                {representatives.map((item, index) => (
                  <article key={index} className="rounded-lg border border-[#eee8f5] p-3">
                    <h3 className="text-sm font-semibold text-[#332744]">{itemTitle(item)}</h3>
                    {firstValue(item.organisation, item.organization, item.credentials, item.qualifications) && <p className="mt-1 text-xs text-[#62586f]">{[item.organisation, item.credentials || item.qualifications].map(textValue).filter(Boolean).join(" · ")}</p>}
                    {firstValue(item.services, item.description) && <p className="mt-2 text-sm text-[#62586f]">{firstValue(item.services, item.description)}</p>}
                    <div className="mt-2 space-y-1 text-xs text-[#62586f]">
                      {firstValue(item.location, item.city) && <p>Location: {firstValue(item.location, item.city)}</p>}
                      {firstValue(item.telephone, item.phone) && <p>Telephone: {firstValue(item.telephone, item.phone)}</p>}
                      {firstValue(item.email) && <p>Email: {firstValue(item.email)}</p>}
                      {firstValue(item.fees, item.consultation_fee) && <p>Fees: {firstValue(item.fees, item.consultation_fee)}</p>}
                    </div>
                    {itemUrl(item) && <a className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#5935a8]" href={itemUrl(item)!} target="_blank" rel="noreferrer">Professional website <ArrowUpRight size={12} /></a>}
                  </article>
                ))}
              </div>
            ) : <EmptySection>No local professional listing has passed both consent and credential checks.</EmptySection>}
          </section>
        </div>
      )}

      {tab === "evidence" && (
        <div className="space-y-4">
          <section className="rounded-xl border border-[#e9e2f1] bg-white p-5">
            <h2 className="font-semibold text-[#2c203c]">Evidence and official information sources</h2>
            {evidence.length ? <div className="mt-3 grid gap-3 md:grid-cols-2">{evidence.map((item, index) => <EvidenceLink key={index} item={item} />)}</div> : <EmptySection>No source register has been published in this country profile.</EmptySection>}
          </section>
          <section className="rounded-xl border border-[#e9e2f1] bg-white p-5">
            <h2 className="font-semibold text-[#2c203c]">Dipa AI analysis status</h2>
            <p className="mt-1 text-sm text-[#62586f]">Dipa-generated findings are saved as drafts in System Manager → Research Operations for evidence review. They do not automatically update this published country profile. Any summary shown here must be added to the profile after human review. AI analysis does not establish legal obligations.</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <DetailValue label="Analysis status" value={dipa.status} />
              <DetailValue label="Model / provider" value={firstValue(dipa.model, dipa.provider)} />
              <DetailValue label="Analysed at" value={dateLabel(dipa.analysed_at || dipa.created_at)} />
              <DetailValue label="Evidence status" value={dipa.evidence_status} />
            </div>
            {asItems(dipa.key_findings).length > 0 && (
              <div className="mt-3 space-y-2">
                {asItems(dipa.key_findings).map((item, index) => <div key={index} className="rounded-lg bg-[#faf8fd] p-3 text-sm text-[#554b63]">{firstValue(item.statement, item.description, item.finding_text)}</div>)}
              </div>
            )}
          </section>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e9e2f1] bg-white p-4">
        <p className="text-xs text-[#756a83]">Research information only. Confirm applicable requirements with the relevant authority and qualified local advisers before taking action.</p>
        <button type="button" onClick={() => onRequest(`Investor assistance and due diligence: ${country}`)} className="rounded-lg bg-[#5935a8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#482b8b]">
          Request investor assistance
        </button>
      </div>
    </div>
  );
}

export function AfricanBusinessInvestment({ records, loading, onRequest }: {
  records: DirectoryRecord[];
  loading: boolean;
  onRequest: (topic: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [sectorFilter, setSectorFilter] = useState("all");
  const [eligibilityFilter, setEligibilityFilter] = useState("all");
  const [ownershipFilter, setOwnershipFilter] = useState("all");
  const [minimumCapitalFilter, setMinimumCapitalFilter] = useState("");
  const [marketDemandFilter, setMarketDemandFilter] = useState("all");
  const [incentivesFilter, setIncentivesFilter] = useState("all");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showComparison, setShowComparison] = useState(false);
  const [selectedCountryId, setSelectedCountryId] = useState<string | null>(null);

  const profiles = useMemo(() => records
    .filter((record) => {
      const content = asObject(record.public_content);
      return content.profile_type === PROFILE_MARKER &&
        textValue(content.continent).trim().toLowerCase() === "africa" &&
        Boolean(record.country || record.title);
    })
    .map((record) => ({ record, profile: asObject(record.public_content) as InvestmentProfile }))
    .sort((left, right) => (left.record.country || left.record.title).localeCompare(right.record.country || right.record.title)), [records]);

  const sectorOptions = useMemo(() => [...new Set(profiles.flatMap(({ profile }) => sectorNamesFor(profile)))].sort(), [profiles]);

  const filtered = profiles.filter(({ record, profile }) => {
    const country = record.country || record.title;
    const requirements = asObject(profile.investment_requirements);
    const sectorDetails = asItems(profile.sectors);
    const minimumCapital = firstValue(requirements.minimum_capital, requirements.minimum_investment);
    const haystack = [
      country,
      record.geography,
      record.summary,
      profile.executive_summary,
      profile.market_context,
      ...sectorNamesFor(profile),
      minimumCapital,
    ].filter(Boolean).join(" ").toLowerCase();
    if (query.trim() && !haystack.includes(query.trim().toLowerCase())) return false;
    if (sectorFilter !== "all" && !sectorNamesFor(profile).includes(sectorFilter)) return false;
    if (eligibilityFilter !== "all" && eligibleStatus(profile) !== eligibilityFilter) return false;
    if (ownershipFilter === "foreign_open" && !/open|permitted|allowed|100%|unrestricted/i.test(textValue(requirements.foreign_ownership))) return false;
    if (ownershipFilter === "restricted" && !/restricted|limited|local partner|joint venture|approval required/i.test(textValue(requirements.foreign_ownership))) return false;
    if (minimumCapitalFilter.trim() && !minimumCapital.toLowerCase().includes(minimumCapitalFilter.trim().toLowerCase())) return false;
    if (marketDemandFilter === "documented" && !sectorDetails.some((item) => Boolean(firstValue(item.market_demand, item.demand)))) return false;
    if (incentivesFilter === "documented" && !sectorDetails.some((item) => Boolean(textValue(item.incentives).trim()))) return false;
    return true;
  });

  const selectedProfiles = profiles.filter(({ record }) => selectedIds.includes(record.id)).slice(0, 3);
  const selected = profiles.find(({ record }) => record.id === selectedCountryId);

  const toggleCompare = (id: string) => {
    setShowComparison(false);
    setSelectedIds((current) => current.includes(id)
      ? current.filter((item) => item !== id)
      : current.length < 3 ? [...current, id] : current);
  };

  if (selected) {
    return <CountryDetail record={selected.record} profile={selected.profile} onBack={() => setSelectedCountryId(null)} onRequest={onRequest} />;
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-5 p-4 sm:p-6">
      <section className="rounded-2xl bg-[#241638] p-5 text-white sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#c9b8ff]">Amineva Global · Info Solution</p>
            <h1 className="mt-2 text-2xl font-semibold sm:text-3xl">African Business &amp; Investment Intelligence</h1>
            <p className="mt-2 text-sm leading-relaxed text-white/75">Research-led country discovery for investors, entrepreneurs and organisations assessing business establishment, regulation and market opportunities across Africa.</p>
          </div>
          <div className="rounded-xl border border-white/15 bg-white/5 p-3 text-xs text-white/75">
            <p className="font-semibold text-white">Evidence-led coverage</p>
            <p className="mt-1">Only researched and published country profiles appear here.</p>
          </div>
        </div>
        <div className="mt-5 grid gap-2 sm:grid-cols-3">
          <div className="rounded-lg bg-white/10 p-3"><p className="text-2xl font-semibold">{profiles.length}</p><p className="text-xs text-white/70">Published country profiles</p></div>
          <div className="rounded-lg bg-white/10 p-3"><p className="text-2xl font-semibold">{profiles.filter((item) => eligibleStatus(item.profile) === "qualified").length}</p><p className="text-xs text-white/70">Qualified for consideration</p></div>
          <div className="rounded-lg bg-white/10 p-3"><p className="text-2xl font-semibold">{profiles.filter((item) => eligibleStatus(item.profile) === "under_assessment").length}</p><p className="text-xs text-white/70">Under assessment</p></div>
        </div>
      </section>

      <section className="rounded-xl border border-[#e9e2f1] bg-white p-4 sm:p-5">
        <div className="flex items-center gap-2 font-semibold text-[#2c203c]"><SlidersHorizontal size={16} /> Discover a country</div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-7">
          <label className="block text-xs font-medium text-[#62586f] xl:col-span-1">
            Search country or sector
            <div className="mt-1 flex h-10 items-center gap-2 rounded-lg border border-[#e4ddec] px-3">
              <Search size={15} className="text-[#80758f]" />
              <input className="min-w-0 flex-1 text-sm outline-none" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Country, industry, market…" />
            </div>
          </label>
          <label className="block text-xs font-medium text-[#62586f]">
            Sector
            <select className="mt-1 h-10 w-full rounded-lg border border-[#e4ddec] bg-white px-3 text-sm" value={sectorFilter} onChange={(event) => setSectorFilter(event.target.value)}>
              <option value="all">All assessed sectors</option>
              {sectorOptions.map((sector) => <option key={sector} value={sector}>{sector}</option>)}
            </select>
          </label>
          <label className="block text-xs font-medium text-[#62586f]">
            Country assessment
            <select className="mt-1 h-10 w-full rounded-lg border border-[#e4ddec] bg-white px-3 text-sm" value={eligibilityFilter} onChange={(event) => setEligibilityFilter(event.target.value)}>
              <option value="all">All classifications</option>
              <option value="qualified">Qualified</option>
              <option value="under_assessment">Under Assessment</option>
              <option value="restricted_high_risk">Restricted / High Risk</option>
            </select>
          </label>
          <label className="block text-xs font-medium text-[#62586f]">
            Foreign ownership
            <select className="mt-1 h-10 w-full rounded-lg border border-[#e4ddec] bg-white px-3 text-sm" value={ownershipFilter} onChange={(event) => setOwnershipFilter(event.target.value)}>
              <option value="all">All ownership rules</option>
              <option value="foreign_open">Expressly identified as open</option>
              <option value="restricted">Restricted / conditional</option>
            </select>
          </label>
          <label className="block text-xs font-medium text-[#62586f]">
            Minimum investment (as published)
            <input className="mt-1 h-10 w-full rounded-lg border border-[#e4ddec] bg-white px-3 text-sm" value={minimumCapitalFilter} onChange={(event) => setMinimumCapitalFilter(event.target.value)} placeholder="Search capital requirement" />
          </label>
          <label className="block text-xs font-medium text-[#62586f]">
            Market demand evidence
            <select className="mt-1 h-10 w-full rounded-lg border border-[#e4ddec] bg-white px-3 text-sm" value={marketDemandFilter} onChange={(event) => setMarketDemandFilter(event.target.value)}>
              <option value="all">All profiles</option>
              <option value="documented">Demand evidence supplied</option>
            </select>
          </label>
          <label className="block text-xs font-medium text-[#62586f]">
            Government incentives
            <select className="mt-1 h-10 w-full rounded-lg border border-[#e4ddec] bg-white px-3 text-sm" value={incentivesFilter} onChange={(event) => setIncentivesFilter(event.target.value)}>
              <option value="all">All profiles</option>
              <option value="documented">Incentive information supplied</option>
            </select>
          </label>
        </div>
      </section>

      {selectedProfiles.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e9e2f1] bg-white p-3">
          <p className="text-sm text-[#554b63]">{selectedProfiles.length} of 3 countries selected for comparison.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => { setShowComparison((value) => !value); setSelectedCountryId(null); }} className="rounded-lg bg-[#5935a8] px-3 py-2 text-xs font-semibold text-white">
              {showComparison ? "Hide comparison" : "Compare selected countries"}
            </button>
            <button type="button" onClick={() => { setSelectedIds([]); setShowComparison(false); }} className="rounded-lg border border-[#e4ddec] px-3 py-2 text-xs font-semibold text-[#5e536e]">Clear selection</button>
          </div>
        </div>
      )}

      {showComparison && selectedProfiles.length > 0 ? (
        <section className="overflow-x-auto rounded-xl border border-[#e9e2f1] bg-white p-4">
          <h2 className="font-semibold text-[#2c203c]">Country comparison</h2>
          <p className="mt-1 text-xs text-[#756a83]">A side-by-side comparison of published evidence. It is not a country ranking or an investment recommendation.</p>
          <table className="mt-4 min-w-[760px] w-full border-collapse text-left text-xs">
            <thead><tr className="border-b border-[#e9e2f1]">{["Comparison factor", ...selectedProfiles.map(({ record }) => record.country || record.title)].map((label) => <th key={label} className="px-3 py-3 font-semibold text-[#463858]">{label}</th>)}</tr></thead>
            <tbody>
              {[
                ["Assessment", (p: InvestmentProfile) => statusLabel(eligibleStatus(p))],
                ["Investment sectors", (p: InvestmentProfile) => sectorNamesFor(p).join(", ") || "Not supplied"],
                ["Minimum capital", (p: InvestmentProfile) => firstValue(asObject(p.investment_requirements).minimum_capital) || "Not supplied"],
                ["Foreign ownership", (p: InvestmentProfile) => firstValue(asObject(p.investment_requirements).foreign_ownership) || "Not supplied"],
                ["Joint venture", (p: InvestmentProfile) => firstValue(asObject(p.investment_requirements).joint_venture) || "Not supplied"],
                ["Government incentives", (p: InvestmentProfile) => asItems(p.sectors).map((s) => textValue(s.incentives)).filter(Boolean).join("; ") || "Not supplied"],
                ["Key risks", (p: InvestmentProfile) => asItems(p.risks).map((s) => itemTitle(s)).join("; ") || "Not supplied"],
                ["Last verified", (p: InvestmentProfile, r: DirectoryRecord) => dateLabel(r.last_verified_at)],
              ].map(([label, value]) => (
                <tr key={String(label)} className="border-b border-[#f1edf5] align-top">
                  <th className="px-3 py-3 font-medium text-[#554b63]">{String(label)}</th>
                  {selectedProfiles.map(({ record, profile }) => <td key={record.id} className="max-w-[280px] whitespace-pre-wrap px-3 py-3 text-[#62586f]">{(value as (profile: InvestmentProfile, record: DirectoryRecord) => string)(profile, record)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : (
        <section>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold text-[#2c203c]">Country profiles</h2>
            <span className="text-xs text-[#756a83]">{loading ? "Loading…" : `${filtered.length} profile(s)`}</span>
          </div>
          {loading ? (
            <div className="rounded-xl border border-[#e9e2f1] bg-white p-8 text-center text-sm text-[#756a83]">Loading published country intelligence…</div>
          ) : profiles.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#d9cfe8] bg-white p-8 text-center">
              <Globe2 size={28} className="mx-auto text-[#8a7aa2]" />
              <h3 className="mt-3 font-semibold text-[#332744]">No country profiles have been published yet</h3>
              <p className="mx-auto mt-2 max-w-2xl text-sm leading-relaxed text-[#6b6179]">Countries are added only after source-backed research and an eligibility assessment. No African country is presumed qualified, and no investment recommendation is made without supporting evidence.</p>
              <button type="button" onClick={() => onRequest("African Business & Investment Intelligence: request a country or sector assessment")} className="mt-4 rounded-lg bg-[#5935a8] px-4 py-2 text-xs font-semibold text-white">Request a country assessment</button>
            </div>
          ) : filtered.length === 0 ? (
            <EmptySection>No published country profile matches the current filters. Change your search or filters to view other assessed countries.</EmptySection>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filtered.map(({ record, profile }) => {
                const status = eligibleStatus(profile);
                return (
                  <article key={record.id} className="flex flex-col rounded-xl border border-[#e9e2f1] bg-white p-5 shadow-sm">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-[#756a83]"><Globe2 size={13} /> African country profile</p>
                        <h3 className="mt-2 text-lg font-semibold text-[#2c203c]">{record.country || record.title}</h3>
                        <p className="mt-1 text-xs text-[#756a83]">{record.geography || "Country-level coverage"}</p>
                      </div>
                      <span className={`shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-semibold ${statusClass(status)}`}>{statusLabel(status)}</span>
                    </div>
                    <p className="mt-3 line-clamp-4 text-sm leading-relaxed text-[#62586f]">{firstValue(profile.executive_summary, profile.overview, record.summary) || "A country profile is published. Open it to review its available evidence and information gaps."}</p>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {sectorNamesFor(profile).slice(0, 4).map((sector) => <span key={sector} className="rounded-full bg-[#f5f1fa] px-2 py-1 text-[10px] text-[#5e536e]">{sector}</span>)}
                    </div>
                    <div className="mt-auto pt-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#f0ebf6] pt-3 text-[11px] text-[#756a83]">
                        <span>Verified: {dateLabel(record.last_verified_at)}</span>
                        <button type="button" onClick={() => toggleCompare(record.id)} className={`rounded-md border px-2 py-1.5 font-semibold ${selectedIds.includes(record.id) ? "border-[#5935a8] bg-[#f2ecfb] text-[#5935a8]" : "border-[#e4ddec] text-[#5e536e]"}`}>
                          {selectedIds.includes(record.id) ? "Selected" : "Add to compare"}
                        </button>
                      </div>
                      <button type="button" onClick={() => { setSelectedCountryId(record.id); setShowComparison(false); }} className="mt-3 w-full rounded-lg bg-[#241638] px-3 py-2.5 text-xs font-semibold text-white hover:bg-[#382052]">Open country profile</button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      <section className="flex flex-col gap-2 rounded-xl border border-[#e9e2f1] bg-[#fbf9fe] p-4 text-xs leading-relaxed text-[#6b6179] sm:flex-row sm:items-start">
        <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-[#5935a8]" />
        <p>Information is published for research and discovery only. Laws, fees, ownership rules, incentives and procedures can change. Confirm current obligations with the relevant government authority and a qualified local professional before making an investment or legal decision.</p>
      </section>
    </div>
  );
}
