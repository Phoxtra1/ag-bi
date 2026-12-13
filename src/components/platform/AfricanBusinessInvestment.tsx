import React, { useMemo, useState } from "react";
import { ArrowLeft, ArrowUpRight, Building2, Globe2, Mail, Phone, Search, ShieldAlert } from "lucide-react";
import type { DirectoryRecord } from "./types";

type SourceLink = { label: string; url: string };
type CountryCandidate = {
  name: string;
  key: string;
  screeningNote: string;
  businessNote: string;
  regulationNote: string;
  institution: string;
  institutionalUrl: string;
  laws: string[];
  sources: SourceLink[];
};

const screeningSources: SourceLink[] = [
  { label: "World Bank — Business Ready country coverage", url: "https://www.worldbank.org/en/businessready/about-us/covered-economies" },
  { label: "World Bank — Political Stability indicator", url: "https://data.worldbank.org/indicator/GOV_WGI_PV_SC?locations=A9" },
];

const INITIAL_COUNTRIES: CountryCandidate[] = [
  {
    name: "Botswana",
    key: "botswana",
    screeningNote: "Included in the initial shortlist after a favourable first-pass review of political stability and the World Bank's Business Ready country coverage.",
    businessNote: "Company incorporation is handled through the Companies and Intellectual Property Authority (CIPA). Separate business or trade licences may be required depending on the activity, premises and relevant regulator.",
    regulationNote: "The Companies Act sets the company forms and core incorporation requirements. Government e-services identify CIPA incorporation, proof of business premises and activity-specific clearances among requirements for applicable business licences. Foreign investors should confirm any sector-specific participation or licensing conditions before committing capital.",
    institution: "Companies and Intellectual Property Authority (CIPA) / Ministry of Trade",
    institutionalUrl: "https://www.cipa.co.bw/",
    laws: ["Companies Act (Botswana)", "Applicable trade-licensing and sector legislation"],
    sources: [
      { label: "Botswana e-Laws — Companies legislation", url: "https://elaws.gov.bw/principal-legislation/companies/" },
      { label: "Government eServices — Business registration and licensing", url: "https://trade.gov.bw/Home/Applications?AppId=21&DeptId=10" },
      { label: "CIPA", url: "https://www.cipa.co.bw/" },
    ],
  },
  {
    name: "Cabo Verde",
    key: "cabo-verde",
    screeningNote: "Included in the initial shortlist after a favourable first-pass review of political stability and the World Bank's Business Ready country coverage.",
    businessNote: "The government's Portal Único provides digital services for investor registration, company tax identification, online company formation, investment approval, investor certification and licensing.",
    regulationNote: "The available government portal supports formal company creation and investment approval through a single digital entry point. The applicable permits, incentive eligibility and review requirements still depend on the proposed activity and investment project; these should be confirmed with the responsible authority.",
    institution: "Portal Único — Government of Cabo Verde",
    institutionalUrl: "https://www.gov.cv/en/investimento-servicos",
    laws: ["Company formation and investment approval requirements published through Portal Único", "Activity-specific licences and permits"],
    sources: [
      { label: "Government Portal Único — Investment services", url: "https://www.gov.cv/en/investimento-servicos" },
      { label: "Government Portal — Business and company services", url: "https://govt.cv/en/empresas-e-negocios" },
    ],
  },
  {
    name: "Ghana",
    key: "ghana",
    screeningNote: "Included in the initial shortlist. Ghana's company-registration system and investment framework have current official legal and institutional references.",
    businessNote: "Companies are incorporated through the Office of the Registrar of Companies (ORC). Foreign investment is governed by the Ghana Investment Promotion Authority Act, 2026 (Act 1173), which replaced the former GIPC Act 865.",
    regulationNote: "Act 1173 requires foreign-owned enterprises to register with GIPA after incorporation and before operations begin (section 34), subject to foreign-ownership rules and other applicable legislation. Section 32 reserves specified activities to Ghanaian citizens or wholly Ghanaian-owned enterprises. Section 31 sets a USD 500,000 cash-equity threshold and a 75% skilled Ghanaian workforce condition for a foreign-owned trading enterprise; that threshold is not a general minimum for every foreign investment. Other sector licences, tax and employment obligations continue to apply.",
    institution: "Ghana Investment Promotion Authority (GIPA) / Office of the Registrar of Companies",
    institutionalUrl: "https://gipa.gov.gh/",
    laws: ["Ghana Investment Promotion Authority Act, 2026 (Act 1173), sections 31–34 and 60", "Companies Act, 2019 (Act 992)"],
    sources: [
      { label: "Ghana Investment Promotion Authority — official website", url: "https://gipa.gov.gh/" },
      { label: "Ghana Investment Promotion Authority Act, 2026 (Act 1173)", url: "https://africanlii.org/en/akn/gh/act/2026/1173/eng@2026-07-15" },
      { label: "Office of the Registrar of Companies — services and Companies Act 2019", url: "https://orc.gov.gh/services-overview.php" },
      { label: "GIPA — Investment Facilitation Hub", url: "https://igs.gipa.gov.gh/investment-facilitation-hub/" },
    ],
  },
  {
    name: "Mauritius",
    key: "mauritius",
    screeningNote: "Included in the initial shortlist after a favourable first-pass review of political stability and the World Bank's Business Ready country coverage.",
    businessNote: "The Corporate and Business Registration Department provides online company incorporation and business registration. Non-citizens may require an occupation permit as an investor, self-employed person or professional, subject to the applicable criteria.",
    regulationNote: "The core business-registration framework includes the Companies Act 2001 and Business Registration Act 2002. Regulated activities require approval or a licence from the competent public agency. Company type, beneficial-ownership filings, local governance requirements and immigration permissions should be checked against the proposed investment structure.",
    institution: "Corporate and Business Registration Department (CBRD) / Economic Development Board",
    institutionalUrl: "https://companies.govmu.org/cbrd/",
    laws: ["Companies Act 2001", "Business Registration Act 2002", "Sector-specific licensing legislation"],
    sources: [
      { label: "Government of Mauritius — Starting a business", url: "https://www.govmu.org/EN/infoservices/business/Pages/startbusiness.aspx" },
      { label: "Corporate and Business Registration Department", url: "https://companies.govmu.org/cbrd/" },
      { label: "CBRD — Incorporation of a company", url: "https://companies.govmu.org/cbrd/incorporation-of-a-domestic-company/" },
    ],
  },
  {
    name: "Namibia",
    key: "namibia",
    screeningNote: "Included in the initial shortlist after a favourable first-pass review of political stability and the World Bank's Business Ready country coverage.",
    businessNote: "The Business and Intellectual Property Authority (BIPA) registers business entities and industrial property. BIPA states that foreign nationals can register a business using valid passport and identity documentation; entity type determines the applicable forms and process.",
    regulationNote: "Company and close-corporation structures are available, including registration of external or foreign companies. Registration does not replace sector licences, work and residence permissions, tax registration, land approvals or environmental requirements. These must be confirmed for the specific business activity.",
    institution: "Business and Intellectual Property Authority (BIPA) / Namibia Investment Promotion and Development Board",
    institutionalUrl: "https://www.bipa.na/business-registration/",
    laws: ["BIPA Act, 2016 (Act 8 of 2016)", "Companies Act and applicable sector legislation"],
    sources: [
      { label: "BIPA — Business registration", url: "https://www.bipa.na/business-registration/" },
      { label: "SADC Investment Portal — Namibia business setup", url: "https://invest.sadc.int/how-invest/namibia" },
    ],
  },
  {
    name: "Rwanda",
    key: "rwanda",
    screeningNote: "Included in the initial shortlist after a favourable first-pass review of political stability and the World Bank's Business Ready country coverage.",
    businessNote: "Rwanda's Business Procedures portal, managed by the Rwanda Development Board (RDB), provides step-by-step online processes for domestic companies, foreign companies, investment certificates, permits and environmental approvals.",
    regulationNote: "The official portal lists the Law No. 007/2021 of 5 February 2021 governing companies. Its current domestic-company procedure shows online filing through RDB and no minimum share capital requirement for company incorporation. This does not remove sector licences, investment-certificate conditions or environmental and employment obligations where applicable.",
    institution: "Rwanda Development Board (RDB)",
    institutionalUrl: "https://businessprocedures.rdb.rw/",
    laws: ["Law No. 007/2021 of 5 February 2021 governing companies", "Applicable investment, licensing and environmental legislation"],
    sources: [
      { label: "RDB — Business Procedures Rwanda", url: "https://businessprocedures.rdb.rw/" },
      { label: "RDB — Register a domestic company", url: "https://businessprocedures.rdb.rw/procedure/2" },
      { label: "RDB — Investment and business procedures", url: "https://businessprocedures.rdb.rw/Home/" },
    ],
  },
  {
    name: "Seychelles",
    key: "seychelles",
    screeningNote: "Included in the initial shortlist after a favourable first-pass review of political stability and the World Bank's Business Ready country coverage.",
    businessNote: "Business registration and business licensing are separate obligations. The government identifies the Registrar as the business-registration authority and the Seychelles Licensing Authority (SLA) as the licensing authority for activities covered by the licensing framework.",
    regulationNote: "The government portal refers to the Companies Act 1972 and Licences Act 1986. Foreign investors are directed to submit their project to the Seychelles Investment Board (SIB); the project is circulated to referral agencies before the applicant proceeds with the SLA licensing process. The Seychelles Investment (Economic Activities) Regulations determine which activities foreigners may invest in.",
    institution: "Seychelles Investment Board (SIB) / Seychelles Licensing Authority (SLA)",
    institutionalUrl: "https://www.investinseychelles.com/",
    laws: ["Companies Act 1972", "Licences Act 1986", "Seychelles Investment (Economic Activities) Regulations"],
    sources: [
      { label: "Government of Seychelles — Registration and licences", url: "https://egov.sc/PressRoom/Business/Licenses.aspx" },
      { label: "Seychelles Licensing Authority — Procedure for foreigners", url: "https://www.sla.gov.sc/business-license-procedure-for-foreigners/" },
      { label: "Seychelles Investment Board", url: "https://www.investinseychelles.com/" },
    ],
  },
];

function normaliseCountry(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ").replace("cabo verde", "cabo verde");
}

function profileForCandidate(records: DirectoryRecord[], candidate: CountryCandidate) {
  const record = records.find((item) =>
    normaliseCountry(item.country || item.title) === normaliseCountry(candidate.name),
  );
  return record || null;
}

function CountryDetail({ candidate, record, onBack, onRequest }: {
  candidate: CountryCandidate;
  record: DirectoryRecord | null;
  onBack: () => void;
  onRequest: (topic: string) => void;
}) {
  const published = record ? (record.public_content || {}) as Record<string, unknown> : {};
  const additionalSummary = typeof published.executive_summary === "string" ? published.executive_summary : "";
  const dipa = published.dipa_analysis && typeof published.dipa_analysis === "object"
    ? published.dipa_analysis as Record<string, unknown>
    : {};
  const dipaSummary = typeof dipa.summary === "string" ? dipa.summary : "";
  const dipaFindings = Array.isArray(dipa.key_findings)
    ? dipa.key_findings.filter((item): item is string => typeof item === "string" && item.trim().length > 0)
    : [];
  const lastVerified = record?.last_verified_at
    ? new Date(record.last_verified_at).toLocaleDateString()
    : null;
  const isGhana = candidate.key === "ghana";

  return (
    <div className="mx-auto max-w-5xl space-y-5 p-4 sm:p-6">
      <button type="button" onClick={onBack} className="inline-flex items-center gap-2 text-sm font-semibold text-[#5935a8] hover:underline">
        <ArrowLeft size={16} /> Back to country shortlist
      </button>

      <section className="rounded-2xl bg-[#241638] p-5 text-white sm:p-7">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#c9b8ff]">Business &amp; Investment</p>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold sm:text-3xl">{candidate.name}</h1>
          <span className="rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[11px] font-semibold text-white/90">Initial shortlist</span>
        </div>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-white/80">{additionalSummary || candidate.screeningNote}</p>
        {lastVerified && <p className="mt-3 text-xs text-white/60">Published country record last verified: {lastVerified}</p>}
      </section>

      <section className="rounded-xl border border-[#e9e2f1] bg-white p-5">
        <h2 className="flex items-center gap-2 font-semibold text-[#2c203c]"><Building2 size={17} /> Business and regulatory snapshot</h2>
        <p className="mt-3 text-sm leading-relaxed text-[#5b5268]">{candidate.businessNote}</p>
        <p className="mt-3 text-sm leading-relaxed text-[#5b5268]">{candidate.regulationNote}</p>
        <div className="mt-4 rounded-lg bg-[#faf8fd] p-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#766b88]">Main regulatory institution</p>
          <p className="mt-1 text-sm font-medium text-[#332744]">{candidate.institution}</p>
          <a className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#5935a8] hover:underline" href={candidate.institutionalUrl} target="_blank" rel="noreferrer">
            Visit institution <ArrowUpRight size={13} />
          </a>
        </div>
        <div className="mt-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#766b88]">Primary legal framework to check</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-[#5b5268]">
            {candidate.laws.map((law) => <li key={law}>{law}</li>)}
          </ul>
        </div>
      </section>

      {(dipaSummary || dipaFindings.length > 0) && (
        <section className="rounded-xl border border-[#e9e2f1] bg-white p-5">
          <h2 className="font-semibold text-[#2c203c]">Dipa research note</h2>
          <p className="mt-2 text-sm leading-relaxed text-[#5b5268]">{dipaSummary || "Dipa findings are available for this country profile."}</p>
          {dipaFindings.length > 0 && (
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-[#5b5268]">
              {dipaFindings.map((finding, index) => <li key={index}>{finding}</li>)}
            </ul>
          )}
        </section>
      )}

      <section className="rounded-xl border border-[#e9e2f1] bg-white p-5">
        <h2 className="font-semibold text-[#2c203c]">Official regulations and business procedures</h2>
        <div className="mt-3 space-y-2">
          {candidate.sources.map((source) => (
            <a key={source.url} href={source.url} target="_blank" rel="noreferrer" className="flex items-center justify-between gap-3 rounded-lg border border-[#eee8f5] px-3 py-3 text-sm text-[#4c405d] hover:bg-[#faf8fd]">
              <span>{source.label}</span><ArrowUpRight size={15} className="shrink-0 text-[#5935a8]" />
            </a>
          ))}
        </div>
      </section>

      {isGhana ? (
        <section className="rounded-xl border border-[#d9cdec] bg-[#faf8fd] p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#6a5a80]">Business Establishment &amp; Investor Assistance</p>
          <h2 className="mt-2 text-lg font-semibold text-[#2c203c]">Amineva Global</h2>
          <p className="mt-1 text-sm leading-relaxed text-[#5b5268]">Contact Amineva Global to discuss establishing or expanding a business in Ghana, understanding the applicable requirements and identifying relevant local support.</p>
          <div className="mt-4 flex flex-wrap gap-3 text-sm">
            <a className="inline-flex items-center gap-2 font-semibold text-[#5935a8] hover:underline" href="mailto:rep@amineva.com"><Mail size={15} /> rep@amineva.com</a>
            <a className="inline-flex items-center gap-2 font-semibold text-[#5935a8] hover:underline" href="tel:+233265499834"><Phone size={15} /> +233 265 499 834</a>
            <a className="inline-flex items-center gap-2 font-semibold text-[#5935a8] hover:underline" href="https://www.amineva.com" target="_blank" rel="noreferrer"><ArrowUpRight size={15} /> amineva.com</a>
          </div>
        </section>
      ) : (
        <section className="rounded-xl border border-dashed border-[#d9cfe8] bg-white p-5">
          <p className="text-sm font-semibold text-[#332744]">Local professional assistance</p>
          <p className="mt-1 text-sm leading-relaxed text-[#6b6179]">A private local representative has not yet been verified for this country. Use the official government channels above; private professional listings will be added only after credential checks and consent.</p>
          <button type="button" onClick={() => onRequest(`Business establishment enquiry: ${candidate.name}`)} className="mt-3 rounded-lg bg-[#5935a8] px-4 py-2 text-xs font-semibold text-white">
            Enquire through Amineva Global
          </button>
        </section>
      )}

      <section className="flex gap-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-900">
        <ShieldAlert size={16} className="mt-0.5 shrink-0" />
        <p>This is an initial country screen, not a legal opinion or investment recommendation. Requirements differ by sector, investor structure and project. Confirm current laws, licences, capital rules, tax and immigration obligations with the relevant authority before proceeding.</p>
      </section>
    </div>
  );
}

export function AfricanBusinessInvestment({ records, loading, onRequest }: {
  records: DirectoryRecord[];
  loading: boolean;
  onRequest: (topic: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [selectedCountry, setSelectedCountry] = useState<CountryCandidate | null>(null);

  const countries = useMemo(() => INITIAL_COUNTRIES.filter((country) =>
    !query.trim() || [country.name, country.businessNote, country.regulationNote, country.institution]
      .join(" ").toLowerCase().includes(query.trim().toLowerCase()),
  ), [query]);

  if (selectedCountry) {
    return (
      <CountryDetail
        candidate={selectedCountry}
        record={profileForCandidate(records, selectedCountry)}
        onBack={() => setSelectedCountry(null)}
        onRequest={onRequest}
      />
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6">
      <section className="rounded-2xl bg-[#241638] p-5 text-white sm:p-7">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#c9b8ff]">Amineva Global · Info Solution</p>
        <h1 className="mt-2 text-2xl font-semibold sm:text-3xl">Business &amp; Investment</h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-white/75">Explore an initial shortlist of African markets, review the basic business-registration and investment rules, and open the relevant government sources before making an enquiry.</p>
        <p className="mt-3 text-xs leading-relaxed text-white/60">The shortlist is a first-pass screen using the World Bank's 2025 political-stability indicator and Business Ready country coverage from the 2024–2025 editions. It is not a ranking or final legal clearance; sector and project due diligence is still required.</p>
      </section>

      <section className="rounded-xl border border-[#e9e2f1] bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold text-[#2c203c]">Initial country shortlist</h2>
          <span className="text-xs text-[#756a83]">{loading ? "Refreshing published country notes…" : "Select a country to view its business rules"}</span>
        </div>
        <label className="mt-3 flex h-10 items-center gap-2 rounded-lg border border-[#e4ddec] px-3">
          <Search size={15} className="text-[#80758f]" />
          <input className="min-w-0 flex-1 text-sm outline-none" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search the shortlisted countries" />
        </label>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {countries.map((country) => (
            <button key={country.key} type="button" onClick={() => setSelectedCountry(country)} className="rounded-xl border border-[#e9e2f1] bg-white p-4 text-left transition hover:border-[#b9a5da] hover:bg-[#fbf9fe]">
              <div className="flex items-center gap-2">
                <Globe2 size={16} className="text-[#5935a8]" />
                <h3 className="font-semibold text-[#2c203c]">{country.name}</h3>
              </div>
              <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[#62586f]">{country.businessNote}</p>
              <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#5935a8]">View business rules <ArrowUpRight size={13} /></span>
            </button>
          ))}
        </div>
        {countries.length === 0 && (
          <p className="mt-4 rounded-lg bg-[#faf8fd] p-4 text-sm text-[#6b6179]">No shortlisted country matches this search.</p>
        )}
      </section>

      <section className="rounded-xl border border-[#e9e2f1] bg-[#fbf9fe] p-4 text-xs leading-relaxed text-[#6b6179]">
        <p><strong>Screening references (reviewed 13 December 2026):</strong> <a className="font-semibold text-[#5935a8] hover:underline" href={screeningSources[0].url} target="_blank" rel="noreferrer">{screeningSources[0].label}</a> and <a className="font-semibold text-[#5935a8] hover:underline" href={screeningSources[1].url} target="_blank" rel="noreferrer">{screeningSources[1].label}</a>. Country selection is provisional and will be revised as country, sector, legal and operational evidence is assessed.</p>
      </section>
    </div>
  );
}
