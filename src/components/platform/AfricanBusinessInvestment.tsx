import React, { useMemo, useState } from "react";
import {
  ArrowLeft,
  Briefcase,
  ChevronRight,
  Globe2,
  Mail,
  Phone,
  MessageCircle,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import type { DirectoryRecord } from "./types";

type Continent = "Africa" | "Asia" | "Europe" | "North America" | "South America" | "Oceania" | "Antarctica";
type Region = string;
type Sector =
  | "Agriculture & Agro-processing"
  | "Renewable Energy"
  | "Tourism & Hospitality"
  | "Digital & ICT"
  | "Manufacturing"
  | "Mining & Resources"
  | "Blue Economy"
  | "Financial Services"
  | "Health & Life Sciences"
  | "Logistics & Infrastructure"
  | "Oil & Gas"
  | "Real Estate & Construction"
  | "Wholesale & Retail Trade";

type SectorOpportunity = { name: Sector; note: string };
type CountryProfile = {
  name: string;
  key: string;
  continent: Continent;
  region: Region;
  overview: string;
  sectors: SectorOpportunity[];
  capitalTitle: string;
  capitalNote: string;
  entryNote: string;
  setupSteps: string[];
  ownershipNote: string;
  lawNote: string;
};

const COUNTRIES: CountryProfile[] = [
  {
    name: "Botswana",
    continent: "Africa",
    key: "botswana",
    region: "Southern Africa",
    overview: "A market with opportunities in mineral value addition, services, tourism and food production. The business route depends on the activity and the licences required.",
    sectors: [
      { name: "Mining & Resources", note: "Mineral processing, beneficiation and services supporting the mining value chain." },
      { name: "Renewable Energy", note: "Solar generation, energy services and related infrastructure." },
      { name: "Agriculture & Agro-processing", note: "Livestock, food processing, horticulture and value-added products." },
      { name: "Tourism & Hospitality", note: "Nature-based tourism, accommodation and visitor services." },
      { name: "Digital & ICT", note: "Business-process services, technology and digital solutions." },
      { name: "Financial Services", note: "Business and financial services for regional markets." },
    ],
    capitalTitle: "Project capital is sector-specific",
    capitalNote: "There is no single project amount that applies to every ordinary business. The required capital depends on the project, assets, licensing category, premises and operating plan. Prepare a project budget before seeking approvals or financing.",
    entryNote: "Companies are incorporated through the Companies and Intellectual Property Authority (CIPA). Certain trades and regulated activities require separate business licences and clearances.",
    setupSteps: [
      "Choose the company structure and register it with CIPA.",
      "Secure suitable premises and complete tax registration.",
      "Obtain the relevant trade, professional or sector licence before operating.",
      "Check land, environmental, employment and immigration permissions where relevant.",
    ],
    ownershipNote: "Foreign participation and licensing conditions can vary by activity. Verify the rules for the selected sector before committing capital.",
    lawNote: "Company incorporation is governed by the Companies Act; separate trade and sector laws may apply.",
  },
  {
    name: "Cabo Verde",
    continent: "Africa",
    key: "cabo-verde",
    region: "Island Markets",
    overview: "An island market where tourism, renewable energy, maritime activity and digital services are prominent areas for investment assessment.",
    sectors: [
      { name: "Tourism & Hospitality", note: "Accommodation, visitor services, tourism infrastructure and related businesses." },
      { name: "Renewable Energy", note: "Solar, wind, storage and clean-energy services." },
      { name: "Blue Economy", note: "Marine services, ocean-related industries and maritime activity." },
      { name: "Agriculture & Agro-processing", note: "Food production, processing and import-substitution opportunities." },
      { name: "Digital & ICT", note: "Digital services, ICT infrastructure and technology-enabled businesses." },
      { name: "Logistics & Infrastructure", note: "Maritime transport, logistics and infrastructure services." },
    ],
    capitalTitle: "Two different capital tests",
    capitalNote: "A company may be incorporated with nominal share capital (the investment guide cites CVE 1). Separately, projects seeking approval under the Investment Code through the single investor counter require a minimum project investment of CVE 50 million. The project threshold is not the same as company share capital.",
    entryNote: "The government’s Portal Único and CV TradeInvest act as the main investor entry points for company formation, investment approval and permits.",
    setupSteps: [
      "Discuss the project with CV TradeInvest and confirm whether Investment Code approval is sought.",
      "Obtain the company tax identification number and complete online company formation.",
      "Apply for activity-specific licences, permits and any investment incentives.",
      "Confirm local-participation rules for regulated activities before structuring ownership.",
    ],
    ownershipNote: "Foreign ownership is generally permitted, but fisheries and inter-island sea transport have specific local-participation requirements. Fisheries may require at least 51% Cape Verdean ownership; inter-island sea transport has a local-partner requirement.",
    lawNote: "Company formation, the Investment Code and sector-specific rules govern entry. Incentive eligibility depends on the project and approval route.",
  },
  {
    name: "Ghana",
    continent: "Africa",
    key: "ghana",
    region: "West Africa",
    overview: "A West African market with active opportunities in agro-processing, energy, infrastructure, manufacturing and services. Amineva Global is the listed Ghana investor-assistance contact.",
    sectors: [
      { name: "Agriculture & Agro-processing", note: "Food processing, storage, logistics, export value chains and agricultural technology." },
      { name: "Renewable Energy", note: "Solar, distributed energy, storage and clean-energy services." },
      { name: "Logistics & Infrastructure", note: "Transport, warehousing, logistics and enabling infrastructure." },
      { name: "Manufacturing", note: "Local production, industrial inputs and value-added manufacturing." },
      { name: "Mining & Resources", note: "Responsible mining services and minerals value addition, subject to sector rules." },
      { name: "Digital & ICT", note: "Digital platforms, business technology and technology-enabled services." },
      { name: "Wholesale & Retail Trade", note: "Formal retail outlets, wholesale distribution, import and domestic goods distribution, subject to foreign-investment and product-specific rules." },
    ],
    capitalTitle: "Foreign-owned wholesale and retail trading: minimum US$500,000 cash equity",
    capitalNote: "Under section 31 of the Ghana Investment Promotion Authority Act, 2026 (Act 1173), a non-citizen participating in a trading enterprise must invest at least US$500,000 in cash as equity capital, and at least 75% of the trading enterprise’s employees must be skilled Ghanaians. The Act defines trading as buying and reselling goods, whether imported or locally produced, in the same or substantially the same condition. This is a trading-enterprise requirement, not a general minimum for every type of investment.",
    entryNote: "Companies are incorporated through the Office of the Registrar of Companies under the Companies Act, 2019 (Act 992). Where foreign ownership is permitted, the foreign-owned enterprise must register with the Ghana Investment Promotion Authority after incorporation and before operations begin, and renew its registration annually.",
    setupSteps: [
      "Define the exact goods, sales model and ownership structure; check that the activity is not reserved to wholly Ghanaian-owned enterprises.",
      "Incorporate the company through the Office of the Registrar of Companies.",
      "For a foreign-owned trading enterprise, provide at least US$500,000 cash equity and ensure at least 75% of employees are skilled Ghanaians.",
      "Register the foreign-owned enterprise with GIPA before commencing operations and renew the registration annually.",
      "Complete tax registration and obtain the local Business Operating Permit plus product, import, environmental and sector licences that apply to the business.",
    ],
    ownershipNote: "Foreign participation is prohibited in specified activities, including selling goods or services in a designated market, petty trading, hawking or selling from a stall; retailing finished pharmaceutical products; producing, supplying or retailing sachet water; operating beauty salons or barber shops; and certain small taxi or car-hire operations. Other product and sector laws may add requirements.",
    lawNote: "Ghana Investment Promotion Authority Act, 2026 (Act 1173), especially sections 31–34 and 59; Companies Act, 2019 (Act 992). Act 1173 commenced on 15 July 2026.",
  },
  {
    name: "Mauritius",
    continent: "Africa",
    key: "mauritius",
    region: "Island Markets",
    overview: "A services-oriented island economy with opportunities in financial services, digital innovation, healthcare, food security, manufacturing and the ocean economy.",
    sectors: [
      { name: "Financial Services", note: "Financial services, wealth management and international business activities." },
      { name: "Blue Economy", note: "Ocean industries, marine services and sustainable use of marine resources." },
      { name: "Agriculture & Agro-processing", note: "Food security, agri-business and higher-value food production." },
      { name: "Health & Life Sciences", note: "Healthcare services, life sciences and related innovation." },
      { name: "Digital & ICT", note: "Innovation, digital services and technology-enabled business." },
      { name: "Manufacturing", note: "High-technology and higher-value manufacturing." },
    ],
    capitalTitle: "Investor permit benchmark: USD 100,000",
    capitalNote: "The 2026 Investor Occupation Permit criteria include an initial investment of USD 100,000 from abroad. This is an investor work/residence permit criterion, not a general minimum share capital requirement for every company. Additional turnover conditions apply for permit renewal.",
    entryNote: "Company incorporation is handled by the Corporate and Business Registration Department. Non-citizens undertaking business in Mauritius may need an Occupation Permit; regulated activities require the relevant licence or approval.",
    setupSteps: [
      "Select the company structure and register with the Corporate and Business Registration Department.",
      "Check whether an Investor, Self-Employed or Professional Occupation Permit applies.",
      "Obtain licences from the regulator responsible for the chosen sector.",
      "Complete tax, beneficial-ownership, employment and other applicable registrations.",
    ],
    ownershipNote: "Ownership and permit conditions depend on the business activity and the regulatory regime. Financial services and other regulated fields require prior review.",
    lawNote: "The Companies Act 2001, Business Registration Act 2002 and sector-specific legislation are relevant to business entry.",
  },
  {
    name: "Namibia",
    continent: "Africa",
    key: "namibia",
    region: "Southern Africa",
    overview: "A resource-rich market with opportunities in energy, mining, tourism, agriculture and industrial development, including new value chains around green hydrogen.",
    sectors: [
      { name: "Renewable Energy", note: "Solar, wind, green hydrogen and associated infrastructure." },
      { name: "Oil & Gas", note: "Emerging oil and gas services and related supply chains." },
      { name: "Mining & Resources", note: "Uranium, lithium, rare earths and transition-mineral value chains." },
      { name: "Agriculture & Agro-processing", note: "Livestock, horticulture, food processing and agricultural services." },
      { name: "Tourism & Hospitality", note: "Nature, adventure, cultural and high-value tourism." },
      { name: "Digital & ICT", note: "Digital services and global business services." },
    ],
    capitalTitle: "No statutory minimum share capital for a private company",
    capitalNote: "A private company can be incorporated without a statutory minimum share-capital amount. This does not mean a project can operate without funding: land, equipment, licences, staffing and sector-specific approvals determine the actual capital required.",
    entryNote: "The Business and Intellectual Property Authority registers companies and other business entities. The Namibia Investment Promotion and Development Board can assist with investment facilitation and local connections.",
    setupSteps: [
      "Choose the business entity and register it with BIPA.",
      "Complete tax and beneficial-ownership requirements.",
      "Obtain sector licences, land and environmental approvals where applicable.",
      "Arrange work and residence permissions for non-resident personnel where required.",
    ],
    ownershipNote: "Foreign investors are generally treated similarly to local investors, but sector permits, land rules and other activity-specific conditions still apply.",
    lawNote: "The Companies Act, BIPA framework and relevant sector laws govern company registration and operations.",
  },
  {
    name: "Rwanda",
    continent: "Africa",
    key: "rwanda",
    region: "East Africa",
    overview: "A regional services and production base with investment opportunities across agribusiness, technology, tourism, manufacturing, energy and infrastructure.",
    sectors: [
      { name: "Agriculture & Agro-processing", note: "Agricultural value chains, food processing and export-oriented production." },
      { name: "Digital & ICT", note: "Technology services, digital infrastructure and innovation." },
      { name: "Tourism & Hospitality", note: "Nature, conference, hospitality and experience-based tourism." },
      { name: "Manufacturing", note: "Light manufacturing, processing and regional supply chains." },
      { name: "Renewable Energy", note: "Energy generation, distribution and off-grid solutions." },
      { name: "Logistics & Infrastructure", note: "Transport, warehousing and enabling infrastructure." },
      { name: "Real Estate & Construction", note: "Commercial property, housing and construction-related opportunities." },
      { name: "Mining & Resources", note: "Responsible mineral processing and mining value chains." },
    ],
    capitalTitle: "No minimum capital to register an investment project at RDB",
    capitalNote: "Rwanda Development Board’s One Stop Centre states that no minimum capital is required to register an investment project. Separate tax incentives, permits and immigration benefits can have their own investment, equity, job-creation or sector thresholds; these are not general incorporation requirements.",
    entryNote: "The Rwanda Development Board’s online business procedures support domestic and foreign company registration, investment certificates, permits and environmental clearances.",
    setupSteps: [
      "Register the company through the Rwanda Development Board’s online procedures.",
      "Submit an investment project for registration or an investment certificate where relevant.",
      "Obtain the permits, environmental clearances and sector approvals required for the activity.",
      "Complete tax, employment and immigration requirements.",
    ],
    ownershipNote: "Foreign companies can register through the online procedures. Sector regulations and the terms of any requested incentives still apply.",
    lawNote: "Company registration is governed by Law No. 007/2021 of 5 February 2021 and related investment and sector regulations.",
  },
  {
    name: "Seychelles",
    continent: "Africa",
    key: "seychelles",
    region: "Island Markets",
    overview: "An island market with investment opportunities in tourism, finance, technology, agriculture and the blue economy. Foreign investment follows a project-review and licensing process.",
    sectors: [
      { name: "Blue Economy", note: "Fisheries, marine services and sustainable ocean-based industries." },
      { name: "Tourism & Hospitality", note: "Hospitality, accommodation, tourism services and related infrastructure." },
      { name: "Financial Services", note: "Financial and international business services, subject to regulation." },
      { name: "Digital & ICT", note: "Technology services and digital infrastructure." },
      { name: "Agriculture & Agro-processing", note: "Food production, fisheries-linked processing and import substitution." },
      { name: "Renewable Energy", note: "Solar and other renewable-energy projects." },
    ],
    capitalTitle: "No general minimum investment capital",
    capitalNote: "The Seychelles Investment Board states that there is no general minimum investment capital to set up a business. This does not remove sector eligibility rules, licensing conditions, land requirements or project-specific operating costs.",
    entryNote: "Foreign investors submit a business plan to the Seychelles Investment Board. Company registration, tax registration and activity-specific permissions follow, including licensing where the business activity is regulated.",
    setupSteps: [
      "Submit the business proposal to the Seychelles Investment Board for review.",
      "Complete business registration and tax identification.",
      "Obtain the Seychelles Licensing Authority approvals and any sector-specific permits.",
      "Confirm whether the proposed activity is open to foreign participation under the economic-activities rules.",
    ],
    ownershipNote: "Some economic activities are restricted or subject to conditions for foreign investors. Confirm eligibility with the investment and licensing authorities before committing funds.",
    lawNote: "The Companies Act, Licences Act and Seychelles Investment (Economic Activities) Regulations form part of the entry framework.",
  },
];


function publishedCountryRecord(records: DirectoryRecord[], country: CountryProfile) {
  const normalise = (value: string) => value.trim().toLowerCase().replace(/\s+/g, " ");
  return records.find((record) =>
    normalise(record.country || record.title) === normalise(country.name),
  ) || null;
}

function CountryDetail({
  country,
  record,
  onBack,
}: {
  country: CountryProfile;
  record: DirectoryRecord | null;
  onBack: () => void;
}) {
  const publicContent = record?.public_content && typeof record.public_content === "object"
    ? record.public_content as Record<string, unknown>
    : {};
  const publishedSummary = typeof publicContent.executive_summary === "string"
    ? publicContent.executive_summary
    : "";
  const dipa = publicContent.dipa_analysis && typeof publicContent.dipa_analysis === "object"
    ? publicContent.dipa_analysis as Record<string, unknown>
    : {};
  const dipaSummary = typeof dipa.summary === "string" ? dipa.summary : "";
  const dipaFindings = Array.isArray(dipa.key_findings)
    ? dipa.key_findings.filter((item): item is string => typeof item === "string" && item.trim().length > 0)
    : [];

  return (
    <div className="mx-auto max-w-5xl space-y-5 p-4 sm:p-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-semibold text-[#5935a8] hover:underline"
      >
        <ArrowLeft size={16} /> Change country
      </button>

      <section className="rounded-2xl bg-[#241638] p-5 text-white sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#c9b8ff]">Business and Investment</p>
            <h1 className="mt-2 text-2xl font-semibold sm:text-3xl">{country.name}</h1>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-white/80">{publishedSummary || country.overview}</p>
          </div>
          <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white/90">{country.continent} · {country.region}</span>
        </div>
      </section>

      <section className="rounded-xl border border-[#e9e2f1] bg-white p-5">
        <div className="flex items-center gap-2">
          <Briefcase size={17} className="text-[#5935a8]" />
          <h2 className="font-semibold text-[#2c203c]">Sectors to consider</h2>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {country.sectors.map((sector) => (
            <article key={sector.name} className="rounded-lg bg-[#faf8fd] p-3">
              <h3 className="text-sm font-semibold text-[#332744]">{sector.name}</h3>
              <p className="mt-1 text-sm leading-relaxed text-[#62586f]">{sector.note}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <article className="rounded-xl border border-[#e9e2f1] bg-white p-5">
          <h2 className="font-semibold text-[#2c203c]">Capital and investment conditions</h2>
          <p className="mt-2 text-sm font-semibold text-[#5935a8]">{country.capitalTitle}</p>
          <p className="mt-2 text-sm leading-relaxed text-[#62586f]">{country.capitalNote}</p>
        </article>
        <article className="rounded-xl border border-[#e9e2f1] bg-white p-5">
          <h2 className="font-semibold text-[#2c203c]">Business entry and regulation</h2>
          <p className="mt-2 text-sm leading-relaxed text-[#62586f]">{country.entryNote}</p>
          <p className="mt-3 text-sm leading-relaxed text-[#62586f]">{country.ownershipNote}</p>
          <p className="mt-3 text-xs leading-relaxed text-[#766b88]">{country.lawNote}</p>
        </article>
      </section>

      {country.key === "ghana" && (
        <section className="rounded-xl border border-[#e9e2f1] bg-white p-5">
          <h2 className="font-semibold text-[#2c203c]">Wholesale and retail investment eligibility</h2>
          <p className="mt-2 text-sm leading-relaxed text-[#5b5268]">
            Ordinary wholesale distribution and formal retail businesses are not, by themselves, all reserved to Ghanaian-owned enterprises. Where the business buys and resells goods in the same or substantially the same condition, the Act treats it as a trading enterprise. A non-citizen may participate only after meeting the US$500,000 cash-equity requirement and the requirement that at least 75% of its employees are skilled Ghanaians.
          </p>
          <div className="mt-3 rounded-lg bg-[#faf8fd] p-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#766b88]">Activities reserved to Ghanaians / wholly Ghanaian-owned enterprises</p>
            <p className="mt-2 text-sm leading-relaxed text-[#5b5268]">
              These include petty trading, hawking, and selling goods or services in designated markets or from stalls; retail of finished pharmaceutical products; and production, supply or retail of sachet water. The Act also reserves certain other activities, including beauty salons and barber shops. Separate product, import, local-authority and sector licensing rules still apply to businesses that are otherwise eligible.
            </p>
          </div>
        </section>
      )}

      <section className="rounded-xl border border-[#e9e2f1] bg-white p-5">
        <h2 className="font-semibold text-[#2c203c]">What you will generally need to do</h2>
        <ol className="mt-3 space-y-3">
          {country.setupSteps.map((step, index) => (
            <li key={step} className="flex gap-3">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#f1ebf8] text-xs font-semibold text-[#5935a8]">{index + 1}</span>
              <p className="pt-1 text-sm leading-relaxed text-[#5b5268]">{step}</p>
            </li>
          ))}
        </ol>
      </section>

      {country.key === "ghana" ? (
        <section className="rounded-xl border border-[#d9cdec] bg-[#faf8fd] p-5">
          <div className="flex items-center gap-2">
            <h2 className="font-semibold text-[#2c203c]">Investor assistance in Ghana</h2>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-[#5b5268]">
            <strong>Amineva Global</strong> provides a direct point of contact for Ghana business-establishment and investment enquiries.
          </p>
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-3 text-sm">
            <a className="inline-flex items-center gap-2 font-semibold text-[#5935a8] hover:underline" href="mailto:rep@amineva.com">
              <Mail size={16} /> rep@amineva.com
            </a>
            <a className="inline-flex items-center gap-2 font-semibold text-[#5935a8] hover:underline" href="tel:+233200348349">
              <Phone size={16} /> +233 200 348 349
            </a>
            <a className="inline-flex items-center gap-2 font-semibold text-[#5935a8] hover:underline" href="https://wa.me/233200348349" target="_blank" rel="noreferrer">
              <MessageCircle size={16} /> WhatsApp
            </a>
          </div>
        </section>
      ) : (
        <p className="text-xs leading-relaxed text-[#81768e]">
          Local contact details for this market will be added as Amineva Global establishes verified country partnerships.
        </p>
      )}

      {(dipaSummary || dipaFindings.length > 0) && (
        <section className="rounded-xl border border-[#e9e2f1] bg-white p-5">
          <h2 className="font-semibold text-[#2c203c]">Additional country intelligence</h2>
          {dipaSummary && <p className="mt-2 text-sm leading-relaxed text-[#5b5268]">{dipaSummary}</p>}
          {dipaFindings.length > 0 && (
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-[#5b5268]">
              {dipaFindings.map((finding, index) => <li key={index}>{finding}</li>)}
            </ul>
          )}
        </section>
      )}

      <p className="text-xs leading-relaxed text-[#81768e]">Capital conditions shown here are regulatory entry points, not a full project budget. Actual investment costs depend on the business plan, operating scale, sector and location. Confirm current requirements before committing funds.</p>
    </div>
  );
}

export function AfricanBusinessInvestment({
  records,
  loading,
}: {
  records: DirectoryRecord[];
  loading: boolean;
  onRequest: (topic: string) => void;
}) {
  const [selectedContinent, setSelectedContinent] = useState<Continent | null>(null);
  const [query, setQuery] = useState("");
  const [regionFilter, setRegionFilter] = useState("All regions");
  const [sectorFilter, setSectorFilter] = useState("All sectors");
  const [selectedCountry, setSelectedCountry] = useState<CountryProfile | null>(null);

  // A continent becomes available automatically when a country profile is added to COUNTRIES.
  const availableContinents = useMemo(
    () => Array.from(new Set(COUNTRIES.map((country) => country.continent))).sort(),
    [],
  );

  const continentCountries = useMemo(
    () => selectedContinent
      ? COUNTRIES.filter((country) => country.continent === selectedContinent)
      : [],
    [selectedContinent],
  );

  const regionOptions = useMemo(
    () => ["All regions", ...Array.from(new Set(continentCountries.map((country) => country.region))).sort()],
    [continentCountries],
  );

  const sectorOptions = useMemo(
    () => ["All sectors", ...Array.from(new Set(continentCountries.flatMap((country) => country.sectors.map((sector) => sector.name)))).sort()],
    [continentCountries],
  );

  const filteredCountries = useMemo(() => continentCountries.filter((country) => {
    const matchesQuery = !query.trim() || country.name.toLowerCase().includes(query.trim().toLowerCase());
    const matchesRegion = regionFilter === "All regions" || country.region === regionFilter;
    const matchesSector = sectorFilter === "All sectors" || country.sectors.some((sector) => sector.name === sectorFilter);
    return matchesQuery && matchesRegion && matchesSector;
  }), [continentCountries, query, regionFilter, sectorFilter]);

  const changeContinent = (continent: Continent) => {
    setSelectedContinent(continent);
    setQuery("");
    setRegionFilter("All regions");
    setSectorFilter("All sectors");
  };

  if (selectedCountry) {
    const record = publishedCountryRecord(records, selectedCountry);
    return (
      <CountryDetail
        country={selectedCountry}
        record={record}
        onBack={() => {
          setSelectedCountry(null);
          setQuery("");
        }}
      />
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6">
      <section className="rounded-2xl bg-[#241638] p-5 text-white sm:p-7">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#c9b8ff]">Amineva Global · Info Solution</p>
        <h1 className="mt-2 text-2xl font-semibold sm:text-3xl">Business and Investment</h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-white/75">Explore business opportunities, investment conditions and market-entry requirements across selected countries. Coverage is organised by continent and can expand as new markets are researched.</p>
      </section>

      <section className="rounded-xl border border-[#e9e2f1] bg-white p-4 sm:p-5">
        {!selectedContinent ? (
          <>
            <div className="flex items-center gap-2">
              <Globe2 size={17} className="text-[#5935a8]" />
              <h2 className="font-semibold text-[#2c203c]">Select a continent</h2>
              {loading && <span className="ml-auto text-xs text-[#81768e]">Updating published country notes…</span>}
            </div>
            <p className="mt-2 text-sm leading-relaxed text-[#756a83]">Choose a continent to view the countries currently covered in that region.</p>
            <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {availableContinents.map((continent) => (
                <button
                  key={continent}
                  type="button"
                  onClick={() => changeContinent(continent)}
                  className="flex min-h-16 items-center justify-between gap-3 rounded-lg border border-[#eee8f5] bg-white px-4 py-3 text-left transition hover:border-[#b9a5da] hover:bg-[#faf8fd]"
                >
                  <span className="flex items-center gap-3">
                    <Globe2 size={18} className="shrink-0 text-[#5935a8]" />
                    <span>
                      <span className="block text-sm font-semibold text-[#332744]">{continent}</span>
                      <span className="mt-0.5 block text-xs text-[#81768e]">View countries</span>
                    </span>
                  </span>
                  <ChevronRight size={16} className="shrink-0 text-[#8065aa]" />
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedContinent(null);
                    setQuery("");
                    setRegionFilter("All regions");
                    setSectorFilter("All sectors");
                  }}
                  className="mb-2 inline-flex items-center gap-1 text-xs font-semibold text-[#5935a8] hover:underline"
                >
                  <ArrowLeft size={14} /> Change continent
                </button>
                <h2 className="font-semibold text-[#2c203c]">{selectedContinent} · Select a country</h2>
              </div>
              {loading && <span className="text-xs text-[#81768e]">Updating published country notes…</span>}
            </div>

            <div className="mt-4 grid gap-3 md:grid-cols-3">
              <label className="block text-xs font-medium text-[#62586f] md:col-span-1">
                Search country
                <div className="mt-1 flex h-10 items-center gap-2 rounded-lg border border-[#e4ddec] px-3 focus-within:border-[#8e72bc]">
                  <Search size={15} className="shrink-0 text-[#80758f]" />
                  <input
                    className="min-w-0 flex-1 text-sm outline-none"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Type a country name…"
                    aria-label="Search country"
                  />
                </div>
              </label>
              <label className="block text-xs font-medium text-[#62586f]">
                Region
                <select
                  className="mt-1 h-10 w-full rounded-lg border border-[#e4ddec] bg-white px-3 text-sm"
                  value={regionFilter}
                  onChange={(event) => setRegionFilter(event.target.value)}
                >
                  {regionOptions.map((region) => <option key={region} value={region}>{region}</option>)}
                </select>
              </label>
              <label className="block text-xs font-medium text-[#62586f]">
                Investment sector
                <select
                  className="mt-1 h-10 w-full rounded-lg border border-[#e4ddec] bg-white px-3 text-sm"
                  value={sectorFilter}
                  onChange={(event) => setSectorFilter(event.target.value)}
                >
                  {sectorOptions.map((sector) => <option key={sector} value={sector}>{sector}</option>)}
                </select>
              </label>
            </div>

            <div className="mt-5 border-t border-[#f0ebf5] pt-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#766b88]">Countries in {selectedContinent}</p>
                {(query || regionFilter !== "All regions" || sectorFilter !== "All sectors") && (
                  <button
                    type="button"
                    className="text-xs font-semibold text-[#5935a8] hover:underline"
                    onClick={() => {
                      setQuery("");
                      setRegionFilter("All regions");
                      setSectorFilter("All sectors");
                    }}
                  >
                    Clear filters
                  </button>
                )}
              </div>
              {filteredCountries.length > 0 ? (
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredCountries.map((country) => (
                    <button
                      key={country.key}
                      type="button"
                      onClick={() => setSelectedCountry(country)}
                      className="flex min-h-11 items-center justify-between gap-3 rounded-lg border border-[#eee8f5] bg-white px-3 py-2.5 text-left text-sm font-semibold text-[#332744] transition hover:border-[#b9a5da] hover:bg-[#faf8fd]"
                    >
                      <span>{country.name}</span>
                      <ChevronRight size={15} className="shrink-0 text-[#8065aa]" />
                    </button>
                  ))}
                </div>
              ) : (
                <p className="rounded-lg bg-[#faf8fd] p-4 text-sm text-[#6b6179]">No country matches these filters. Clear or change the filters to see the available markets.</p>
              )}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
