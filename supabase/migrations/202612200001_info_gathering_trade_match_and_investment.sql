-- INFO SOLUTION: INFO GATHERING & INDUSTRY ANALYSIS, TRADE & MATERIAL MATCH,
-- AND ADVANCED BUSINESS & INVESTMENT UPGRADE
-- Safe, additive, idempotent migration (replaces the removed research engine migration).
-- Copy and execute in the Supabase SQL Editor for the connected Cloud project.

create extension if not exists pgcrypto;

-- ============================================================================
-- 1. EXTEND INFORMATION_PRODUCTS TYPES (preserving all existing values)
-- ============================================================================
alter table public.information_products
  drop constraint if exists information_products_product_type_check;

alter table public.information_products
  add constraint information_products_product_type_check
  check (product_type in (
    'dataset',
    'directory',
    'report',
    'market_brief',
    'subscription',
    'country_profile',
    'sector_report',
    'industry_analysis',
    'regulatory_update'
  ));

-- ============================================================================
-- 2. PLATFORM CONTACT SETTINGS (Official Ghana Direct Business Assistance)
-- ============================================================================
create table if not exists public.platform_contact_settings (
  key text primary key,
  organization_name text not null default 'Amineva Global',
  country text not null default 'Ghana',
  contact_person text,
  email text,
  phone text,
  office_address text,
  website_url text,
  consultation_hours text,
  assistance_scope text,
  is_configured boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table public.platform_contact_settings enable row level security;
revoke all on public.platform_contact_settings from anon, authenticated;
grant select on public.platform_contact_settings to anon, authenticated;
grant all on public.platform_contact_settings to service_role;

drop policy if exists public_read_platform_contact_settings on public.platform_contact_settings;
create policy public_read_platform_contact_settings
  on public.platform_contact_settings for select to anon, authenticated
  using (true);

insert into public.platform_contact_settings (
  key, organization_name, country, website_url, assistance_scope, is_configured
) values (
  'ghana_direct_assistance',
  'Amineva Global',
  'Ghana',
  'https://amineva.com',
  'Business establishment guidance, regulatory coordination, supplier & partner due diligence, and investment advisory consultations in Ghana.',
  true
)
on conflict (key) do nothing;

-- ============================================================================
-- 3. BUSINESS & INVESTMENT COUNTRY PROFILES (Advanced Countries & Regulations)
-- ============================================================================
create table if not exists public.business_investment_profiles (
  id uuid primary key default gen_random_uuid(),
  continent text not null check (continent in ('Africa','Asia','Europe','North America','South America','Oceania')),
  country_code text not null,
  country_name text not null,
  availability_status text not null default 'draft' check (availability_status in ('active','coming_later','unavailable','draft')),
  research_status text not null default 'not_started' check (research_status in ('not_started','in_progress','needs_review','verified','published')),
  verification_status text not null default 'unverified' check (verification_status in ('unverified','under_review','verified','requires_update')),
  publication_status text not null default 'draft' check (publication_status in ('draft','review','approved','published','archived')),
  is_premium boolean not null default true,
  linked_product_id uuid references public.information_products(id) on delete set null,
  intelligence_record_id uuid references public.intelligence_records(id) on delete set null,
  preview_data jsonb not null default '{}'::jsonb,
  full_profile_data jsonb not null default '{}'::jsonb,
  government_agencies_public jsonb not null default '[]'::jsonb,
  direct_assistance_public jsonb not null default '{}'::jsonb,
  sources_summary jsonb not null default '[]'::jsonb,
  last_verified_at timestamptz,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(continent, country_code)
);

alter table public.business_investment_profiles
  drop constraint if exists bip_published_requires_verified;
alter table public.business_investment_profiles
  add constraint bip_published_requires_verified
  check (publication_status <> 'published' or (verification_status = 'verified' and research_status in ('verified','published')));

create index if not exists bip_continent_status_idx
  on public.business_investment_profiles(continent, publication_status, country_name);

drop trigger if exists bip_updated_at on public.business_investment_profiles;
create trigger bip_updated_at
  before update on public.business_investment_profiles
  for each row execute function public.set_intelligence_updated_at();

alter table public.business_investment_profiles enable row level security;
revoke all on public.business_investment_profiles from anon, authenticated;
grant all on public.business_investment_profiles to service_role;

-- Only public metadata & previews are readable by anon/authenticated;
-- full_profile_data is delivered strictly via business-investment-access after entitlement check.
grant select (
  id, continent, country_code, country_name, availability_status,
  research_status, verification_status, publication_status, is_premium,
  linked_product_id, preview_data, government_agencies_public,
  direct_assistance_public, sources_summary, last_verified_at,
  published_at, updated_at
) on public.business_investment_profiles to anon, authenticated;

drop policy if exists public_read_published_bip on public.business_investment_profiles;
create policy public_read_published_bip
  on public.business_investment_profiles for select to anon, authenticated
  using (publication_status = 'published' and verification_status = 'verified');

-- ============================================================================
-- 4. CROSS-INDUSTRY INFO GATHERING & ANALYSIS REPORTS
--    Manual info gathering -> analysis -> publish through System Manager.
--    Covers competitive landscape, competitors, opportunities, opportunity gaps,
--    and technology maximization / adoption across industries.
-- ============================================================================
create table if not exists public.industry_analysis_reports (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  industry_name text not null,
  sector_id uuid references public.intelligence_sectors(id) on delete set null,
  subsector text,
  report_type text not null default 'full_industry_report' check (report_type in (
    'full_industry_report',
    'competitive_landscape',
    'opportunity_gap',
    'technology_adoption',
    'market_brief'
  )),
  geography text,
  country text,
  executive_summary text not null default '',
  preview_highlights jsonb not null default '[]'::jsonb,
  info_gathering_notes text,
  sources_summary jsonb not null default '[]'::jsonb,
  competitive_landscape text,
  competitors jsonb not null default '[]'::jsonb,
  opportunities jsonb not null default '[]'::jsonb,
  opportunity_gaps jsonb not null default '[]'::jsonb,
  technology_solutions jsonb not null default '[]'::jsonb,
  recommendations text,
  full_report_markdown text,
  is_premium boolean not null default false,
  linked_product_id uuid references public.information_products(id) on delete set null,
  author_name text not null default 'Amineva Global Analysis Desk',
  publication_status text not null default 'draft' check (publication_status in ('draft','review','published','archived')),
  last_verified_at timestamptz,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists industry_analysis_pub_idx
  on public.industry_analysis_reports(publication_status, industry_name, published_at desc);

create index if not exists industry_analysis_sector_idx
  on public.industry_analysis_reports(sector_id) where sector_id is not null;

drop trigger if exists industry_analysis_reports_updated_at on public.industry_analysis_reports;
create trigger industry_analysis_reports_updated_at
  before update on public.industry_analysis_reports
  for each row execute function public.set_intelligence_updated_at();

alter table public.industry_analysis_reports enable row level security;
revoke all on public.industry_analysis_reports from anon, authenticated;
grant all on public.industry_analysis_reports to service_role;

-- Customers can only select safe preview/metadata columns for published reports.
-- Full analysis bodies are returned via industry-analysis-access after entitlement check.
grant select (
  id, slug, title, industry_name, sector_id, subsector, report_type,
  geography, country, executive_summary, preview_highlights, is_premium,
  linked_product_id, author_name, sources_summary, publication_status,
  last_verified_at, published_at, updated_at
) on public.industry_analysis_reports to anon, authenticated;

drop policy if exists public_read_published_industry_analysis on public.industry_analysis_reports;
create policy public_read_published_industry_analysis
  on public.industry_analysis_reports for select to anon, authenticated
  using (publication_status = 'published');

-- ============================================================================
-- 5. SUPPLIER / MANUFACTURER / PRODUCER / BUYER MATCH EXTENSIONS
--    Extends central intelligence_records so one verified directory powers
--    material matchmaking across all industries.
-- ============================================================================
alter table public.intelligence_records
  add column if not exists material_category text,
  add column if not exists materials text[] not null default '{}'::text[],
  add column if not exists supply_direction text,
  add column if not exists capacity_note text,
  add column if not exists moq_note text,
  add column if not exists certifications text[] not null default '{}'::text[];

alter table public.intelligence_records
  drop constraint if exists intelligence_records_supply_direction_check;
alter table public.intelligence_records
  add constraint intelligence_records_supply_direction_check
  check (supply_direction is null or supply_direction in ('supplies','manufactures','produces','buys','exports','imports','both'));

create index if not exists intelligence_records_material_cat_idx
  on public.intelligence_records(material_category)
  where material_category is not null and publication_status = 'published';

create index if not exists intelligence_records_materials_gin_idx
  on public.intelligence_records using gin(materials);

create index if not exists intelligence_records_type_pub_idx
  on public.intelligence_records(record_type, publication_status)
  where publication_status = 'published';

grant select (
  material_category, materials, supply_direction, capacity_note, moq_note, certifications
) on public.intelligence_records to anon, authenticated;

drop view if exists public.published_intelligence_directory;
create view public.published_intelligence_directory
with (security_invoker = true) as
select
  r.id,
  r.sector_id,
  s.name as sector_name,
  r.subsector_id,
  sub.name as subsector_name,
  r.title,
  r.record_type,
  r.business_type,
  r.product_category,
  r.information_category,
  r.material_category,
  r.materials,
  r.supply_direction,
  r.capacity_note,
  r.moq_note,
  r.certifications,
  r.summary,
  r.public_content,
  r.geography,
  r.country,
  r.verification_status,
  r.last_verified_at,
  r.published_at,
  r.updated_at
from public.intelligence_records r
join public.intelligence_sectors s on s.id = r.sector_id
left join public.intelligence_subsectors sub on sub.id = r.subsector_id
where r.publication_status = 'published'
  and r.verification_status = 'verified'
  and s.is_active = true;

grant select on public.published_intelligence_directory to anon, authenticated;

-- ============================================================================
-- 6. VOLUNTARY REGULATORY / MARKET UPDATE TIPS (Simple Inbox)
-- ============================================================================
create table if not exists public.market_signals (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  signal_type text not null default 'voluntary_contribution' check (signal_type in (
    'market_shift',
    'regulatory_change',
    'industry_trend',
    'supply_chain',
    'investment_flow',
    'voluntary_contribution'
  )),
  sector_id uuid references public.intelligence_sectors(id) on delete set null,
  continent text,
  country text,
  industry text,
  source_id uuid references public.intelligence_sources(id) on delete set null,
  source_url text,
  summary text not null,
  raw_details jsonb not null default '{}'::jsonb,
  origin text not null default 'admin_entry' check (origin in ('source_monitor','admin_entry','voluntary_contribution')),
  signal_strength text not null default 'moderate' check (signal_strength in ('low','moderate','high','critical')),
  verification_status text not null default 'incoming' check (verification_status in (
    'incoming',
    'under_review',
    'verified',
    'rejected'
  )),
  submitted_by uuid references auth.users(id) on delete set null,
  reviewed_by text,
  reviewed_at timestamptz,
  detected_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists market_signals_status_idx
  on public.market_signals(verification_status, detected_at desc);

drop trigger if exists market_signals_updated_at on public.market_signals;
create trigger market_signals_updated_at
  before update on public.market_signals
  for each row execute function public.set_intelligence_updated_at();

alter table public.market_signals enable row level security;
revoke all on public.market_signals from anon, authenticated;
grant all on public.market_signals to service_role;
grant insert (title, signal_type, continent, country, industry, source_url, summary, raw_details, origin, verification_status, submitted_by)
  on public.market_signals to authenticated;

drop policy if exists authenticated_submit_voluntary_signal on public.market_signals;
create policy authenticated_submit_voluntary_signal
  on public.market_signals for insert to authenticated
  with check (
    origin = 'voluntary_contribution'
    and verification_status = 'incoming'
    and submitted_by = (select auth.uid())
  );

-- ============================================================================
-- 7. SEED OFFICIAL GHANA SOURCES, PRODUCTS & ADVANCED COUNTRY PROFILE
--    (Non-destructive, idempotent — zero fabricated commercial records)
-- ============================================================================
insert into public.intelligence_sources (
  name, institution, source_type, acquisition_mode, source_url,
  access_status, reliability_rating, connection_status, is_active, notes
)
select v.name, v.institution, v.source_type, v.acquisition_mode, v.source_url,
       'approved', 'high', 'configured', true, v.notes
from (values
  ('Ghana Investment Promotion Authority (GIPA / GIPC)', 'Ghana Investment Promotion Authority', 'official', 'manual', 'https://gipc.gov.gh', 'Official investment promotion and registration authority under Act 1173 (formerly GIPC Act 865).'),
  ('Ghana Revenue Authority (GRA)', 'Ghana Revenue Authority', 'official', 'manual', 'https://gra.gov.gh', 'Official tax administration, Income Tax Act 2015 (Act 896), VAT, and ICUMS customs portal.'),
  ('Ghana Free Zones Authority (GFZA)', 'Ghana Free Zones Authority', 'official', 'manual', 'https://gfza.gov.gh', 'Official Free Zones Act 1995 (Act 504) licensing, tax holidays, and export manufacturing regime.'),
  ('Office of the Registrar of Companies (ORC)', 'Office of the Registrar of Companies', 'official', 'manual', 'https://orc.gov.gh', 'Official corporate registry under the Companies Act, 2019 (Act 992).'),
  ('Ministry of Trade, Agribusiness and Industry (MOTI)', 'Ministry of Trade, Agribusiness and Industry', 'official', 'manual', 'https://moti.gov.gh', 'Official industrial policy, manufacturing exemptions recommendations, and trade administration.'),
  ('Ghana Export Promotion Authority (GEPA)', 'Ghana Export Promotion Authority', 'official', 'manual', 'https://www.gepaghana.org', 'Official non-traditional export promotion agency.'),
  ('Environmental Protection Agency (EPA Ghana)', 'Environmental Protection Agency', 'official', 'manual', 'https://epaghana.org', 'Environmental permitting and EIA clearance for industrial and manufacturing facilities.'),
  ('Food and Drugs Authority (FDA Ghana)', 'Food and Drugs Authority', 'official', 'manual', 'https://fdaghana.gov.gh', 'Facility licensing and product registration for food, beverages, pharmaceuticals, and cosmetics.'),
  ('Ghana Standards Authority (GSA)', 'Ghana Standards Authority', 'official', 'manual', 'https://gsa.gov.gh', 'National industrial standards and compulsory product certification.'),
  ('Ghana Immigration Service (GIS)', 'Ghana Immigration Service', 'official', 'manual', 'https://gis.gov.gh', 'Work permits and residence permits for foreign investors and expatriate personnel.')
) as v(name, institution, source_type, acquisition_mode, source_url, notes)
where not exists (
  select 1 from public.intelligence_sources s where s.name = v.name
);

insert into public.information_products (
  title, slug, product_type, description, scope, sector_id, geography,
  currency, price, pricing_method, access_duration_days, delivery_format,
  product_status, preview_content, deliverable_content, last_verified_at, published_at
)
select
  'Ghana Business & Investment Country Profile (Full Dossier)',
  'ghana-business-investment-country-profile',
  'country_profile',
  'Complete verified country investment intelligence for Ghana covering Business Environment, Priority Industries, Local vs Foreign Eligibility (Act 1173 & Act 992), Manufacturing Tax Incentives & Exemptions (Act 896, Act 504, Act 1083), Legal Framework, Government Agencies, and Pre-Investment Compliance Checklist.',
  'Full access to Sections A–H for Ghana, statutory citations, incentive eligibility matrices, regulatory snapshot, and agency procedures.',
  (select id from public.intelligence_sectors order by display_order asc limit 1),
  'Ghana',
  'USD',
  49.00,
  'one_time',
  null,
  'dashboard_and_download',
  'published',
  '{"overview":"Verified Ghana Business & Investment Country Profile updated for GIPA Act 2026 (Act 1173), Income Tax Act (Act 896), Free Zones Act (Act 504), and Companies Act (Act 992).","included":"Sections A–H: Business Environment, 11 Priority Sector Assessments, Local vs Foreign Eligibility, 8 Manufacturing Tax & Customs Incentives, Legal & Regulatory Matrix, Government Agencies, Direct Assistance, and Pre-Investment Checklist.","information_category":"Investment & Opportunity Brief","subsector":"Country Investment Intelligence"}'::jsonb,
  '{"country":"Ghana","note":"Full structured Sections A–H delivered dynamically via Business & Investment entitlement."}'::jsonb,
  now(),
  now()
where exists (select 1 from public.intelligence_sectors)
on conflict (slug) do nothing;

insert into public.information_products (
  title, slug, product_type, description, scope, sector_id, geography,
  currency, price, pricing_method, access_duration_days, delivery_format,
  product_status, preview_content, deliverable_content, last_verified_at, published_at
)
select
  'Ghana Manufacturing Incentives & Regulatory Updates (Quarterly)',
  'ghana-regulatory-incentive-updates-quarterly',
  'regulatory_update',
  'Quarterly verified updates on Ghana tax rates, GIPA Act 1173 directives, GRA customs HS code reliefs, Exemptions Act 1083 approvals, and Free Zones compliance.',
  '90-day subscription access to verified statutory updates, GRA practice notes, and manufacturing incentive changes in Ghana.',
  (select id from public.intelligence_sectors order by display_order asc limit 1),
  'Ghana',
  'USD',
  35.00,
  'subscription',
  90,
  'dashboard_and_download',
  'published',
  '{"overview":"Quarterly regulatory and manufacturing incentive tracker for Ghana industrial investors.","included":"90-day access to verified legal updates, GRA/ICUMS tariff adjustments, and GIPA compliance alerts."}'::jsonb,
  '{"country":"Ghana","coverage":"Quarterly regulatory & incentive updates for Ghana manufacturing and investment."}'::jsonb,
  now(),
  now()
where exists (select 1 from public.intelligence_sectors)
on conflict (slug) do nothing;

insert into public.business_investment_profiles (
  continent, country_code, country_name, availability_status,
  research_status, verification_status, publication_status, is_premium,
  linked_product_id, preview_data, full_profile_data,
  government_agencies_public, direct_assistance_public, sources_summary,
  last_verified_at, published_at
)
values (
  'Africa',
  'GH',
  'Ghana',
  'active',
  'published',
  'verified',
  'published',
  true,
  (select id from public.information_products where slug = 'ghana-business-investment-country-profile' limit 1),
  '{
    "headline": "West African industrial & AfCFTA commercial gateway with major 2026 investment law modernisation",
    "summary": "Ghana provides an established constitutional democracy, hosts the AfCFTA Secretariat in Accra, operates deep-water ports at Tema and Takoradi, and enacted the Ghana Investment Promotion Authority Act, 2026 (Act 1173) removing blanket non-trading minimum capital thresholds while retaining targeted trading, local-content, and manufacturing incentives.",
    "snapshot": {
      "currency": "GHS (Ghana Cedi)",
      "legal_system": "Common Law (English)",
      "standard_cit": "25% (standard)",
      "manufacturing_cit": "12.5% – 25% (location-based)",
      "free_zone_holiday": "10 yrs @ 0% CIT (≥70% export)",
      "foreign_trading_min": "US$500,000 cash + ≥75% local staff",
      "foreign_non_trading_min": "None (repealed by Act 1173)",
      "foreign_land_tenure": "Leasehold up to 50 yrs (Art. 266)",
      "trade_blocs": "ECOWAS (ETLS) · AfCFTA Secretariat"
    },
    "key_highlights": [
      "GIPA Act 2026 (Act 1173) repealed GIPC Act 865 on 15 July 2026, abolishing general US$200k/US$500k non-trading capital minimums.",
      "Manufacturing CIT location rebates under Act 896: 25% Accra/Tema, 18.75% other regional capitals, 12.50% outside regional capitals.",
      "Free Zones Act 504: 10-year 0% corporate income tax holiday and duty/VAT exemptions for >=70% export enterprises, then <=15% CIT on exports.",
      "Companies Act, 2019 (Act 992) administered by ORC with mandatory Beneficial Ownership disclosure and at least one resident director."
    ],
    "covered_sections": [
      "A. Business Environment",
      "B. Priority Industries (11 Sectors)",
      "C. Eligibility & Registration (Local vs Foreign)",
      "D. Manufacturing Incentives & Tax Exemptions",
      "E. Legal & Regulatory Framework",
      "F. Government Agencies & Assistance",
      "G. Direct Business Assistance (Amineva Global)",
      "H. Pre-Investment Compliance Checklist"
    ]
  }'::jsonb,
  '{
    "snapshot": {
      "currency": "GHS (Ghana Cedi)",
      "legal_system": "Common Law (English)",
      "standard_cit": "25% (standard)",
      "manufacturing_cit": "12.5% – 25% (location-based)",
      "free_zone_holiday": "10 yrs @ 0% CIT (≥70% export)",
      "foreign_trading_min": "US$500,000 cash + ≥75% local staff",
      "foreign_non_trading_min": "None (repealed by Act 1173)",
      "foreign_land_tenure": "Leasehold up to 50 yrs (Art. 266)",
      "trade_blocs": "ECOWAS (ETLS) · AfCFTA Secretariat"
    },
    "business_environment": {
      "general_environment": "Ghana is a constitutional multi-party republic and ECOWAS member state hosting the African Continental Free Trade Area (AfCFTA) Secretariat in Accra. English is the official legal and commercial language, with a common-law legal system and statutory corporate governance under the Companies Act, 2019 (Act 992).",
      "economic_conditions": "Ghana''s economy combines services, gold/minerals, cocoa, oil & gas, and expanding agro-processing and light manufacturing. Investors must factor in exchange-rate fluctuations of the Ghana Cedi (GHS), domestic borrowing costs, and IMF-supported fiscal consolidation alongside ongoing inflation moderation.",
      "government_priorities": "Industrial value addition, import substitution in food and building materials, export diversification via non-traditional exports (NTEs), agro-processing zones, pharmaceuticals, and AfCFTA intra-African manufacturing trade.",
      "political_regulatory_developments": "On 15 July 2026, Ghana enacted the Ghana Investment Promotion Authority Act, 2026 (Act 1173), repealing the GIPC Act, 2013 (Act 865). Act 1173 transformed GIPC into the Ghana Investment Promotion Authority (GIPA), abolished blanket minimum foreign capital thresholds for non-trading sectors, adjusted foreign trading capital to US$500,000 cash equity with >=75% skilled Ghanaian staff, introduced annual registration renewal, scaled automatic expatriate quotas (2–12 positions), and tightened Technology Transfer Agreement registration. The Exemptions Act, 2022 (Act 1083) also governs discretionary fiscal exemptions.",
      "infrastructure_operating_conditions": "Primary maritime gateways are Tema Port (industrial eastern corridor) and Takoradi Port (western energy/mining corridor), alongside Kotoka International Airport (Accra). Industrial estates exist in Tema, Accra, Kumasi, and GFZA Free Zone enclaves. Industrial electricity reliability and tariff cost management often require dedicated transformer capacity or backup solar/hybrid generation.",
      "market_accessibility": "Access to ~34+ million domestic consumers, duty-free ECOWAS Trade Liberalisation Scheme (ETLS) access across West Africa, and preferential tariff access under AfCFTA (subject to Rules of Origin certification).",
      "investment_risks": [
        "Currency & FX repatriation timing risk during periods of Cedi depreciation (mitigated via formal GIPA/Bank of Ghana registration and registered Technology Transfer Agreements).",
        "Land acquisition & title litigation risk: compulsory due diligence at the Lands Commission and compliance with the Land Act, 2020 (Act 1036) is essential; foreigners are restricted to leasehold interests up to 50 years (Article 266, 1992 Constitution).",
        "Sequential regulatory lead times across ORC, EPA, FDA, GSA, and municipal assemblies.",
        "Industrial utility costs and cold-chain/logistics infrastructure gaps outside major Accra–Tema–Kumasi corridors."
      ]
    },
    "priority_industries": [
      {
        "sector": "Agriculture and Agribusiness",
        "suitability": "High Priority (Evidence-Backed)",
        "rationale": "Strong domestic food demand, fertile agro-ecological zones, tree-crop export base (cocoa, cashew, shea, oil palm, horticulture), and Sixth Schedule Act 896 1% initial tax concessions.",
        "opportunities": ["Commercial outgrower aggregation", "Certified seeds, fertilizers & irrigation systems", "Cold-chain post-harvest storage hubs", "Tree-crop plantations (cashew, oil palm, rubber, mango)"],
        "barriers": ["Customary land lease negotiations & title verification", "Seasonal rainfall dependency without irrigation", "High cost of domestic working capital"],
        "risks": ["Post-harvest spoilage", "Commodity price swings", "Export phytosanitary rejections"]
      },
      {
        "sector": "Food Processing",
        "suitability": "High Priority (Evidence-Backed)",
        "rationale": "Government import-substitution priority, 1% initial CIT concession under Act 896 Sixth Schedule for qualifying local agro-processing, plus Free Zone export eligibility.",
        "opportunities": ["Fruit juice, puree & dried fruit processing", "Cassava starch, rice milling & grain processing", "Poultry feed & meat/fish cold processing", "Edible oil refining & fortified foods"],
        "barriers": ["FDA facility licensing and GSA compulsory certification", "Consistent raw-material supply quality", "Packaging material import costs"],
        "risks": ["Cold-chain interruptions", "Power cost spikes", "Informal market price competition"]
      },
      {
        "sector": "Manufacturing",
        "suitability": "High Priority (Evidence-Backed)",
        "rationale": "Location-based CIT rebates (18.75% regional capitals; 12.50% rural/district), 0% customs duty on qualifying Chapter 84/85 plant & machinery, and GFZA 10-year 0% CIT for >=70% exporters.",
        "opportunities": ["Building materials (steel, tiles, PVC, cement products)", "Industrial & food-grade packaging", "Light industrial assembly & agricultural machinery", "Textiles, garments & footwear for AfCFTA/AGOA"],
        "barriers": ["Capital expenditure for machinery and factory utilities", "EPA environmental permitting before operations", "ICUMS HS-code classification compliance"],
        "risks": ["Imported finished-goods competition", "FX exposure on imported raw inputs", "Energy reliability"]
      },
      {
        "sector": "Technology and Digital Services",
        "suitability": "High Priority (Growing Hub)",
        "rationale": "Young urban workforce, high mobile money penetration, Ghana Card digital identity infrastructure, and no blanket non-trading foreign capital minimum under Act 1173.",
        "opportunities": ["B2B enterprise software & fintech infrastructure", "Agri-tech & supply-chain traceability platforms", "BPO and regional digital engineering centres"],
        "barriers": ["Strict Software/Technology Transfer Agreement registration with GIPA", "Bank of Ghana Payment Systems licensing for fintechs", "Data Protection Act 843 compliance"],
        "risks": ["Senior engineering talent retention", "Cross-border FX settlement controls"]
      },
      {
        "sector": "Construction and Real Estate",
        "suitability": "Selective Priority",
        "rationale": "Urban housing deficit, industrial warehousing demand in Tema/Accra/Kumasi, and cold-storage logistics facilities.",
        "opportunities": ["Industrial warehousing & cold-storage parks", "Affordable urban housing developments", "Localised construction-material supply"],
        "barriers": ["50-year leasehold cap for non-Ghanaians (Constitution Art. 266)", "Land title verification under Land Act 1036", "Municipal building permits"],
        "risks": ["Long capital lock-up", "Mortgage affordability constraints", "Land boundary disputes"]
      },
      {
        "sector": "Mining and Natural Resources",
        "suitability": "Strategic / Heavily Regulated",
        "rationale": "Major gold, bauxite, manganese, and lithium endowments governed by Minerals and Mining Act, 2006 (Act 703).",
        "opportunities": ["Mine support services & equipment supply", "Industrial minerals & quarry aggregates", "Local mineral value addition & refining"],
        "barriers": ["Small-scale mining reserved strictly for Ghanaians", "Statutory 10% free carried state interest in mining leases", "Strict Minerals Commission & EPA approvals"],
        "risks": ["Royalty/fiscal stability renegotiations", "Community & environmental compliance disputes"]
      },
      {
        "sector": "Energy",
        "suitability": "High Demand / Regulated",
        "rationale": "Commercial & industrial solar/hybrid demand driven by grid tariff optimisation and Renewable Energy Act, 2011 (Act 832).",
        "opportunities": ["Commercial & industrial (C&I) captive solar & battery storage", "Mini-grids for agro-processing hubs", "LPG & clean cooking distribution infrastructure"],
        "barriers": ["Energy Commission licensing & PURC tariff approvals", "ECG/NEDCo grid interconnection & PPA creditworthiness"],
        "risks": ["Utility off-taker payment arrears", "Regulatory tariff changes"]
      },
      {
        "sector": "Healthcare and Pharmaceuticals",
        "suitability": "High Priority (Import Substitution)",
        "rationale": "Ghana imports a large share of finished medicines; local pharmaceutical manufacturing enjoys ECOWAS regional export potential and targeted input reliefs.",
        "opportunities": ["WHO-GMP compliant pharmaceutical manufacturing", "Diagnostic laboratories & specialised clinics", "Medical consumables & cold-chain vaccine logistics"],
        "barriers": ["Rigorous FDA GMP facility inspection and product registration", "Specialized clinical & pharmacist licensing (HeFRA / Pharmacy Council)"],
        "risks": ["Working-capital delays in public hospital procurement", "API import FX exposure"]
      },
      {
        "sector": "Logistics and Transportation",
        "suitability": "High Priority (Trade Enabler)",
        "rationale": "Tema & Takoradi ports serve both Ghana and landlocked Sahelian neighbours (Burkina Faso, Mali, Niger) alongside growing domestic e-commerce.",
        "opportunities": ["Temperature-controlled cold-chain trucking & hubs", "Bonded warehousing & ICDs", "Port-to-inland corridor freight & fleet management"],
        "barriers": ["Taxi & small-scale car hire are reserved for Ghanaians; large commercial haulage & bonded facilities require GIPA/MOT/GPHA licensing", "Road corridor maintenance variability"],
        "risks": ["Fuel price inflation", "Port dwell-time bottlenecks"]
      },
      {
        "sector": "Tourism and Hospitality",
        "suitability": "Moderate / Niche Opportunity",
        "rationale": "Growing diaspora heritage tourism, Accra business conferences, and eco-tourism circuits.",
        "opportunities": ["Business hotels & serviced apartments", "Eco-lodges & coastal hospitality", "Cultural & conference event infrastructure"],
        "barriers": ["Ghana Tourism Authority (GTA) licensing & grading", "High prime-land and utility operating costs"],
        "risks": ["Seasonal occupancy fluctuations", "High upfront real-estate capital"]
      },
      {
        "sector": "Financial and Professional Services",
        "suitability": "Regulated / Threshold-Gated",
        "rationale": "Regional corporate services hub; however banking, insurance, and capital markets carry high statutory minimum paid-up capital.",
        "opportunities": ["Corporate advisory, accounting, engineering & compliance services", "Licensed fintech / payment infrastructure (PSP)", "Private credit & trade-finance facilitation"],
        "barriers": ["Sector-specific high capital minimums from Bank of Ghana, NIC, or SEC", "Professional body licensing (GLC, ICAG, GhIE)"],
        "risks": ["Strict prudential capital & AML/CFT compliance"]
      }
    ],
    "eligibility": {
      "local_investors": {
        "minimum_capital": "No statutory foreign-investor capital threshold applies to wholly Ghanaian-owned enterprises. Stated capital at ORC is determined by the promoters unless operating in a regulated sector (e.g., banking, insurance, mining, telecoms) with sector-specific statutory minimums.",
        "ownership_and_reserved_activities": "100% ownership permitted across all open sectors, including activities wholly reserved for Ghanaians (petty trading, market stalls, hawking, small-scale mining, beauty salons/barber shops, local taxi/car hire services below fleet thresholds, retail exercise books/stationery).",
        "registration_and_compliance": "Register with the Office of the Registrar of Companies (ORC) under Companies Act, 2019 (Act 992), obtain GRA TIN/Tax Clearance, SSNIT employer registration, and municipal Business Operating Permit."
      },
      "foreign_investors": {
        "capital_thresholds_note": "Thresholds vary strictly by activity under the Ghana Investment Promotion Authority Act, 2026 (Act 1173), which repealed GIPC Act 865 on 15 July 2026. Do not assume a single general threshold.",
        "non_trading_sectors": "General blanket foreign minimum capital thresholds (previously US$200,000 for JVs and US$500,000 for wholly foreign-owned under repealed Act 865) have been ABOLISHED under Act 1173. Foreign investors in manufacturing, agriculture, tech, and services are no longer blocked by those blanket floors, though sector-specific minimums still apply.",
        "trading_enterprises": "Foreign-owned or foreign-participating retail/wholesale trading enterprises require minimum US$500,000 strictly in cash equity (reduced from US$1,000,000 under repealed Act 865) and must maintain at least 75% skilled Ghanaian workforce.",
        "joint_venture_rules": "100% foreign ownership is allowed in most non-reserved sectors; joint ventures with Ghanaians remain common for local land access, regulated sectors (e.g., upstream petroleum local content under L.I. 2204, mining support preferences, or certain media/gaming rules).",
        "reserved_activities": "Foreign investors are barred from petty trading, market stalls, hawking, domestic taxi/car hire (below statutory fleet thresholds), beauty salons/barber shops, small-scale mining, and retail basic stationery.",
        "work_permits_and_quotas": "Under Act 1173, GIPA-registered enterprises receive scaled automatic expatriate quotas from 2 positions ($50,000–$500,000 invested) up to 12 positions (above $10,000,000 invested), subject to local skilled employment ratios. Each foreign employee must still obtain an individual Work & Residence Permit from the Ghana Immigration Service (GIS)."
      },
      "registration_steps": [
        "1. Name Search & Incorporation at ORC (orc.gov.gh) under Companies Act, 2019 (Act 992): minimum 2 directors (at least 1 ordinarily resident in Ghana), company secretary, registered Ghana Post GPS address, Beneficial Ownership disclosure, and auditor consent.",
        "2. Tax & Social Security Registration: Ghana Revenue Authority (GRA) TIN/VAT registration and SSNIT registration.",
        "3. GIPA Registration (gipc.gov.gh) or GFZA Licensing (gfza.gov.gh) if exporting >=70%: mandatory annual GIPA renewal under Act 1173; register any Technology Transfer Agreements (TTAs) for enforceability and tax deductibility.",
        "4. Sector & Facility Permits: EPA Environmental Permit (mandatory prerequisite for factories), FDA Facility License & Product Registration (food/drugs/cosmetics), GSA Standards Certification, and Metropolitan/Municipal Assembly Business Operating Permit.",
        "5. Immigration: Apply for GIS Work & Residence Permits aligned to approved GIPA/GFZA quotas."
      ],
      "required_documentation": [
        "ORC Certificate of Incorporation, Constitution, Form 3, and Beneficial Ownership Register",
        "Bank of Ghana / authorized commercial bank equity transfer confirmation (for cash equity / trading threshold verification)",
        "Board resolutions, director/shareholder passport or Ghana Card IDs, and TINs",
        "Environmental Impact Assessment / Preliminary Environmental Report (for EPA permit)",
        "Factory layout, GMP Quality Manual, and worker health certificates (for FDA/GSA)",
        "Audited financial statements and tax clearance certificates for annual renewals"
      ]
    },
    "manufacturing_incentives": [
      {
        "incentive_name": "Standard Manufacturing Location-Based CIT Rebates",
        "manufacturing_activity": "General manufacturing (excluding Accra & Tema metropolitan zones for reduced rates)",
        "eligibility_conditions": "Company physically operating a qualifying manufacturing plant located outside Accra and Tema; qualifying manufacturing business income only.",
        "tax_rate_or_exemption": "Accra & Tema: 25% (standard); Other Regional Capitals (e.g., Kumasi, Tamale, Takoradi): 18.75%; Outside Regional Capitals (district/rural): 12.50%.",
        "duration": "Ongoing statutory rate while manufacturing in qualifying location.",
        "minimum_investment": "None specified under Act 896 (subject to GIPA/sector rules).",
        "geographical_restrictions": "Strictly tied to physical plant location (Regional Capitals vs non-capital districts outside Accra/Tema).",
        "required_approvals": "Automatic statutory entitlement claimed via GRA annual CIT return; subject to GRA physical verification.",
        "approval_nature": "automatic_statutory",
        "application_procedure": "Register manufacturing activity with GRA, maintain separate books for manufacturing vs non-manufacturing income, and file annual CIT return claiming the location rate.",
        "responsible_institution": "Ghana Revenue Authority (GRA)",
        "relevant_law_section": "Income Tax Act, 2015 (Act 896), First Schedule",
        "official_source_url": "https://gra.gov.gh"
      },
      {
        "incentive_name": "Agro-Processing & Tree-Crop / Livestock Concessionary Rate",
        "manufacturing_activity": "Agro-processing converting local agricultural raw materials, fish, or livestock into finished goods; waste processing; tree crops & cattle ranching",
        "eligibility_conditions": "Enterprise engaged in qualifying agro-processing of local crops/fish/livestock in Ghana. Note: Initial period is taxed at a 1% concessionary rate (NOT 0% tax-free).",
        "tax_rate_or_exemption": "1% concessionary CIT during initial 5–10 year period, followed by permanent location-based CIT: Accra/Tema 20%, Other Regional Capitals 15%, Outside Regional Capitals 10%, Northern/Upper East/Upper West Regions 5%.",
        "duration": "5 to 10 years initial 1% concessionary window from commencement of commercial production, then permanent reduced location rates.",
        "minimum_investment": "None specified in Act 896.",
        "geographical_restrictions": "Post-concession rates vary by region (Northern, Upper East, Upper West receive lowest 5% rate).",
        "required_approvals": "Statutory entitlement upon GRA registration and verification of qualifying local agro-processing operations.",
        "approval_nature": "automatic_statutory",
        "application_procedure": "Confirm agro-processing business classification with GRA at commencement of commercial operations and file annual CIT returns.",
        "responsible_institution": "Ghana Revenue Authority (GRA)",
        "relevant_law_section": "Income Tax Act, 2015 (Act 896), Sixth Schedule",
        "official_source_url": "https://gra.gov.gh"
      },
      {
        "incentive_name": "Free Zones Export Manufacturing Holiday & Post-Holiday Cap",
        "manufacturing_activity": "Export-oriented manufacturing and processing within Free Zone enclaves or licensed Single-Factory Free Zones",
        "eligibility_conditions": "Licensed by Ghana Free Zones Authority (GFZA) and exporting at least 70% of annual production outside Ghana''s customs territory.",
        "tax_rate_or_exemption": "0% corporate income tax holiday for first 10 years; thereafter <=15% CIT on export profits; 0% withholding tax on dividends; 100% exemption from import duties & VAT on machinery, equipment, and raw inputs for Free Zone production.",
        "duration": "10 years full 0% CIT holiday from commencement of operations, followed by permanent <=15% export CIT cap.",
        "minimum_investment": "Demonstrated capital & export viability assessed during GFZA licensing.",
        "geographical_restrictions": "Must operate in a designated Free Zone enclave or approved Single-Factory Free Zone.",
        "required_approvals": "Requires formal Free Zone Enterprise / Developer Licence approval from GFZA.",
        "approval_nature": "discretionary_approval",
        "application_procedure": "Incorporate Ghanaian company at ORC, submit Free Zone application, feasibility study, and >=70% export plan to GFZA, obtain EPA permit, and activate customs Free Zone status in ICUMS.",
        "responsible_institution": "Ghana Free Zones Authority (GFZA) & GRA Customs",
        "relevant_law_section": "Free Zones Act, 1995 (Act 504), Sections 22–28",
        "official_source_url": "https://gfza.gov.gh"
      },
      {
        "incentive_name": "Industrial Plant, Machinery & Equipment Import Duty & VAT Relief",
        "manufacturing_activity": "Importation of manufacturing plant, industrial machinery, apparatus, and qualifying parts",
        "eligibility_conditions": "Machinery must match qualifying industrial tariff headings (ECOWAS CET Chapters 82, 84, 85) or hold approved exemptions under Act 1083 / GIPA registration.",
        "tax_rate_or_exemption": "0% import duty on qualifying zero-rated industrial machinery HS codes; VAT/NHIL/GETFund exemption on qualifying machinery for industry.",
        "duration": "Applies at importation; production-trial exemptions subject to Minister of Finance approval window.",
        "minimum_investment": "None for statutory zero-rated HS codes; GIPA/MOTI thresholds apply for special applications.",
        "geographical_restrictions": "Nationwide across Ghana.",
        "required_approvals": "Automatic statutory 0% for eligible Chapters 82/84/85 HS codes via ICUMS; discretionary Minister of Finance / GIPA / MOTI approval required for non-zero-rated equipment under Exemptions Act, 2022 (Act 1083).",
        "approval_nature": "discretionary_approval",
        "application_procedure": "Obtain pre-import HS code classification via licensed customs agent, secure MOTI/GIPA endorsement if requesting discretionary exemption, and submit commercial invoice, packing list, and bill of lading in ICUMS.",
        "responsible_institution": "Ghana Revenue Authority (Customs Division), Ministry of Finance & MOTI / GIPA",
        "relevant_law_section": "Exemptions Act, 2022 (Act 1083); VAT Act, 2013 (Act 870 as amended); ECOWAS CET / ICUMS Tariff",
        "official_source_url": "https://gra.gov.gh"
      },
      {
        "incentive_name": "Manufacturing Raw Material VAT & Import Levy Relief",
        "manufacturing_activity": "Domestic VAT-registered manufacturers importing raw materials exclusively for local manufacturing",
        "eligibility_conditions": "Must be a VAT-registered manufacturer in good tax standing with GRA, endorsed under MOTI/AGI verification frameworks.",
        "tax_rate_or_exemption": "Relief/deferral or exemption on import VAT/NHIL/GETFund on qualifying raw materials imported strictly for manufacturing (subject to annual compliance review).",
        "duration": "Annual / renewable compliance-gated relief.",
        "minimum_investment": "Active manufacturing facility and VAT registration compliance.",
        "geographical_restrictions": "Nationwide across Ghana.",
        "required_approvals": "Requires GRA Commissioner-General approval and Ministry of Trade / AGI verification.",
        "approval_nature": "discretionary_approval",
        "application_procedure": "Submit manufacturing input schedule, tax clearance, and Association of Ghana Industries (AGI) / MOTI recommendation to GRA for Commissioner-General approval in ICUMS.",
        "responsible_institution": "Ghana Revenue Authority (GRA) & Ministry of Trade, Agribusiness and Industry (MOTI)",
        "relevant_law_section": "Value Added Tax Act, 2013 (Act 870 as amended) & Exemptions Act, 2022 (Act 1083)",
        "official_source_url": "https://gra.gov.gh"
      },
      {
        "incentive_name": "Capital Allowances & Accelerated Depreciation",
        "manufacturing_activity": "All qualifying manufacturing and industrial enterprises acquiring plant, machinery, buildings, and equipment",
        "eligibility_conditions": "Assets owned and used in the production of assessable business income in Ghana.",
        "tax_rate_or_exemption": "Statutory depreciation deductions across Class 1–3 asset pools (up to 40%/30%/20% diminishing-balance pool rates) and 10% straight-line for industrial buildings and intangibles.",
        "duration": "Over asset pool / useful statutory life.",
        "minimum_investment": "None.",
        "geographical_restrictions": "Nationwide.",
        "required_approvals": "Automatic statutory entitlement claimed in annual GRA corporate tax computation.",
        "approval_nature": "automatic_statutory",
        "application_procedure": "Maintain fixed-asset register with purchase invoices and claim capital allowances in annual GRA tax return.",
        "responsible_institution": "Ghana Revenue Authority (GRA)",
        "relevant_law_section": "Income Tax Act, 2015 (Act 896), Section 14 & Third Schedule",
        "official_source_url": "https://gra.gov.gh"
      },
      {
        "incentive_name": "Research & Development (R&D) Expenditure Deduction",
        "manufacturing_activity": "Manufacturers incurring genuine R&D expenses wholly, exclusively, and necessarily for business income",
        "eligibility_conditions": "Documented R&D expenses directly connected to business operations.",
        "tax_rate_or_exemption": "100% tax deductibility of qualifying revenue R&D expenditure against taxable business profits.",
        "duration": "In the basis period incurred.",
        "minimum_investment": "None.",
        "geographical_restrictions": "Nationwide.",
        "required_approvals": "Automatic statutory deduction subject to GRA audit substantiation.",
        "approval_nature": "automatic_statutory",
        "application_procedure": "Document R&D project invoices and deduct in annual GRA corporate income tax filing.",
        "responsible_institution": "Ghana Revenue Authority (GRA)",
        "relevant_law_section": "Income Tax Act, 2015 (Act 896), Section 9 & Section 14",
        "official_source_url": "https://gra.gov.gh"
      },
      {
        "incentive_name": "Preferential Export & Industrial Development Financing (Ghana EXIM Bank)",
        "manufacturing_activity": "Value-added manufacturing, agro-processing, and non-traditional export production",
        "eligibility_conditions": "Creditworthy Ghanaian-registered industrial or export projects meeting Ghana EXIM Bank sector & feasibility criteria.",
        "tax_rate_or_exemption": "Concessionary project finance, export credit guarantees, and machinery acquisition loans (non-tax financial support; credit-approved).",
        "duration": "Loan tenor per facility agreement.",
        "minimum_investment": "Project-dependent.",
        "geographical_restrictions": "Nationwide.",
        "required_approvals": "Discretionary underwriting and Board/credit approval by Ghana EXIM Bank.",
        "approval_nature": "discretionary_approval",
        "application_procedure": "Submit bankable feasibility study, ORC registration, audited/projected financials, and offtake/export contracts to Ghana EXIM Bank.",
        "responsible_institution": "Ghana Export-Import Bank (Ghana EXIM Bank)",
        "relevant_law_section": "Ghana Export-Import Bank Act, 2016 (Act 911)",
        "official_source_url": "https://eximbankghana.com"
      }
    ],
    "legal_regulatory_framework": [
      {
        "category": "Constitutional Provision",
        "title": "1992 Constitution of the Republic of Ghana — Articles 20, 257 & 266",
        "status": "current_law",
        "summary": "Article 20 protects private property against compulsory acquisition without prompt, fair, and adequate compensation; Article 257 vests minerals/natural resources in the President in trust; Article 266 restricts non-Ghanaian land interests to leaseholds not exceeding 50 years.",
        "official_url": "https://lawsghana.com"
      },
      {
        "category": "Investment Law",
        "title": "Ghana Investment Promotion Authority Act, 2026 (Act 1173)",
        "status": "current_law",
        "summary": "Enacted 15 July 2026. Repealed Act 865, established GIPA, removed blanket non-trading foreign capital thresholds, set US$500k cash equity + 75% skilled Ghanaian workforce rule for trading enterprises, introduced annual renewal, scaled automatic expatriate quotas (2–12), and tightened TTA registration.",
        "official_url": "https://gipc.gov.gh"
      },
      {
        "category": "Corporate Law",
        "title": "Companies Act, 2019 (Act 992)",
        "status": "current_law",
        "summary": "Governs company incorporation, governance, directors (minimum 2, at least 1 resident per s.171), company secretary qualifications, Beneficial Ownership transparency, and annual audited filings via ORC.",
        "official_url": "https://orc.gov.gh"
      },
      {
        "category": "Tax Law",
        "title": "Income Tax Act, 2015 (Act 896) (as amended)",
        "status": "current_law",
        "summary": "Establishes 25% standard CIT, First Schedule manufacturing location rebates (18.75% / 12.50%), Third Schedule capital allowances, and Sixth Schedule agro-processing/tree-crop 1% concessionary rates.",
        "official_url": "https://gra.gov.gh"
      },
      {
        "category": "Tax & Exemptions Law",
        "title": "Exemptions Act, 2022 (Act 1083)",
        "status": "current_law",
        "summary": "Standardises customs duty, VAT, and fiscal exemption criteria, tightening discretionary Ministerial waivers and setting strict eligibility for manufacturing production-trial equipment.",
        "official_url": "https://gra.gov.gh"
      },
      {
        "category": "Special Economic / Export Law",
        "title": "Free Zones Act, 1995 (Act 504)",
        "status": "current_law",
        "summary": "Provides 10-year 0% CIT holiday, customs duty/VAT exemptions, and <=15% post-holiday export CIT rate for GFZA-licensed enterprises exporting >=70% of annual output.",
        "official_url": "https://gfza.gov.gh"
      },
      {
        "category": "Land & Property Law",
        "title": "Land Act, 2020 (Act 1036)",
        "status": "current_law",
        "summary": "Consolidates land administration, customary land secretariats, electronic conveyancing, and title registration safeguards.",
        "official_url": "https://lawsghana.com"
      },
      {
        "category": "Administrative Guidance",
        "title": "GRA ICUMS Customs Tariff & VAT Practice Notes",
        "status": "administrative_guidance",
        "summary": "Operational customs clearance and HS-code classification procedures for industrial plant, machinery, and raw-material relief administration.",
        "official_url": "https://gra.gov.gh"
      },
      {
        "category": "Outdated / Repealed Provision",
        "title": "Ghana Investment Promotion Centre Act, 2013 (Act 865) — REPEALED",
        "status": "outdated_repealed",
        "summary": "Repealed on 15 July 2026 by Act 1173. Its legacy US$200k JV / US$500k wholly foreign / US$1M trading thresholds no longer govern new registrations.",
        "official_url": "https://gipc.gov.gh"
      }
    ],
    "government_agencies": [
      {"name": "Ghana Investment Promotion Authority (GIPA)", "mandate": "Investment Promotion & Incentives Coordination", "url": "https://gipc.gov.gh"},
      {"name": "Office of the Registrar of Companies (ORC)", "mandate": "Business Registration & Corporate Filings", "url": "https://orc.gov.gh"},
      {"name": "Ghana Revenue Authority (GRA)", "mandate": "Tax Administration & Customs (ICUMS)", "url": "https://gra.gov.gh"},
      {"name": "Ghana Free Zones Authority (GFZA)", "mandate": "Free Zones & Export Manufacturing Licences", "url": "https://gfza.gov.gh"},
      {"name": "Ministry of Trade, Agribusiness and Industry (MOTI)", "mandate": "Industrial Development & Manufacturing Policy", "url": "https://moti.gov.gh"},
      {"name": "Ghana Export Promotion Authority (GEPA)", "mandate": "Non-Traditional Export Promotion", "url": "https://www.gepaghana.org"},
      {"name": "Environmental Protection Agency (EPA)", "mandate": "Environmental Permits & EIA Clearance", "url": "https://epaghana.org"},
      {"name": "Food and Drugs Authority (FDA)", "mandate": "Manufacturing Facility Licensing & Product Registration", "url": "https://fdaghana.gov.gh"},
      {"name": "Ghana Standards Authority (GSA)", "mandate": "Standards & Product Certification", "url": "https://gsa.gov.gh"},
      {"name": "Ghana Immigration Service (GIS)", "mandate": "Work & Residence Permits", "url": "https://gis.gov.gh"}
    ],
    "pre_investment_checklist": [
      {"step": "Verify Activity Eligibility & Reserved Sectors", "authority": "GIPA (Act 1173)", "applies_to": "foreign", "details": "Confirm whether your activity is open to 100% foreign ownership, requires a local partner, or falls under the US$500k cash equity trading threshold."},
      {"step": "Incorporate Entity & Beneficial Ownership Register", "authority": "ORC (Act 992)", "applies_to": "all", "details": "Register company with at least 2 directors (1 resident in Ghana), qualified company secretary, Ghana Post GPS address, and Beneficial Ownership disclosure."},
      {"step": "Obtain Tax Identification, VAT & SSNIT Registrations", "authority": "GRA / SSNIT", "applies_to": "all", "details": "Register for corporate tax, VAT (if threshold met), and employer social security contributions before commencing operations."},
      {"step": "Document Equity Transfer & FX Repatriation Trail", "authority": "Bank of Ghana / Commercial Bank", "applies_to": "foreign", "details": "Route cash equity through an authorized dealer bank to secure transfer confirmation required for GIPA registration and future dividend/capital repatriation."},
      {"step": "Complete GIPA Annual Registration or GFZA Free Zone Licence", "authority": "GIPA / GFZA", "applies_to": "all", "details": "Register under Act 1173 (annual renewal) and register any Technology Transfer Agreements, or apply for Free Zone status if exporting >=70% of output."},
      {"step": "Conduct Compulsory Land Title & Leasehold Due Diligence", "authority": "Lands Commission (Act 1036)", "applies_to": "all", "details": "Verify title search and ensure non-Ghanaian land interests comply with the 50-year leasehold cap (Constitution Article 266)."},
      {"step": "Secure Environmental & Sector-Specific Permits", "authority": "EPA / FDA / GSA", "applies_to": "all", "details": "Obtain EPA Environmental Permit prior to factory construction/operations, plus FDA facility license and GSA certification where applicable."},
      {"step": "Confirm Applicable Manufacturing Incentives & HS Codes", "authority": "GRA ICUMS / MOTI / GIPA", "applies_to": "all", "details": "Verify zero-rated Chapter 82/84/85 machinery HS codes and confirm location-based CIT rebates (25% / 18.75% / 12.5%) before importing plant."},
      {"step": "Apply for Expatriate Quotas & Work/Residence Permits", "authority": "GIPA / GIS", "applies_to": "foreign", "details": "Align staffing ratios (>=75% skilled Ghanaian staff for trading enterprises) and secure individual GIS permits for expatriate personnel."}
    ]
  }'::jsonb,
  '[
    {"name": "Ghana Investment Promotion Authority (GIPA)", "mandate": "Investment Promotion & Quotas", "url": "https://gipc.gov.gh"},
    {"name": "Office of the Registrar of Companies (ORC)", "mandate": "Business Registration", "url": "https://orc.gov.gh"},
    {"name": "Ghana Revenue Authority (GRA)", "mandate": "Tax & Customs Administration", "url": "https://gra.gov.gh"},
    {"name": "Ghana Free Zones Authority (GFZA)", "mandate": "Export Free Zones & Incentives", "url": "https://gfza.gov.gh"},
    {"name": "Ministry of Trade, Agribusiness and Industry (MOTI)", "mandate": "Manufacturing & Industrial Policy", "url": "https://moti.gov.gh"},
    {"name": "Ghana Export Promotion Authority (GEPA)", "mandate": "Export Promotion", "url": "https://www.gepaghana.org"},
    {"name": "Environmental Protection Agency (EPA)", "mandate": "Environmental Licensing", "url": "https://epaghana.org"},
    {"name": "Food and Drugs Authority (FDA) & GSA", "mandate": "Facility & Product Licences", "url": "https://fdaghana.gov.gh"}
  ]'::jsonb,
  '{"is_amineva_office_country": true, "provider": "Amineva Global", "services": ["Ghana Business Establishment Advisory", "ORC, GIPA & GFZA Registration Coordination", "Manufacturing Incentive & Tax Exemption Verification", "Supplier, Land & Partner Due Diligence"]}'::jsonb,
  '[
    {"institution": "Ghana Investment Promotion Authority", "reference": "GIPA Act, 2026 (Act 1173)", "url": "https://gipc.gov.gh"},
    {"institution": "Ghana Revenue Authority", "reference": "Income Tax Act, 2015 (Act 896) & Exemptions Act, 2022 (Act 1083)", "url": "https://gra.gov.gh"},
    {"institution": "Ghana Free Zones Authority", "reference": "Free Zones Act, 1995 (Act 504)", "url": "https://gfza.gov.gh"},
    {"institution": "Office of the Registrar of Companies", "reference": "Companies Act, 2019 (Act 992)", "url": "https://orc.gov.gh"}
  ]'::jsonb,
  now(),
  now()
)
on conflict (continent, country_code) do nothing;
