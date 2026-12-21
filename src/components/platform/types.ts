export type Notice = { kind: "success" | "error" | "info"; text: string };

export type Sector = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  display_order?: number;
};

export type Subsector = {
  id: string;
  sector_id: string;
  name: string;
  slug: string;
  description: string | null;
  display_order?: number;
};

export type InformationProduct = {
  id: string;
  intelligence_record_id?: string | null;
  title: string;
  slug: string;
  product_type: string;
  description: string;
  scope: string | null;
  sector_id: string | null;
  subsector_id?: string | null;
  information_category?: string | null;
  business_type?: string | null;
  product_category?: string | null;
  geography: string | null;
  currency: string;
  price: number;
  pricing_method: string;
  access_duration_days?: number | null;
  subscription_interval?: string;
  subscription_interval_count?: number;
  coverage_start_date?: string | null;
  coverage_end_date?: string | null;
  record_count?: number | null;
  refresh_frequency?: string | null;
  methodology?: string | null;
  delivery_format: string;
  preview_content: Record<string, unknown>;
  last_verified_at?: string | null;
  published_at: string | null;
  updated_at?: string | null;
  product_status: string;
};

export type DirectoryRecord = {
  id: string;
  sector_id: string;
  sector_name: string;
  subsector_id?: string | null;
  subsector_name?: string | null;
  title: string;
  record_type: string;
  business_type?: string | null;
  product_category?: string | null;
  information_category?: string | null;
  material_category?: string | null;
  materials?: string[] | null;
  supply_direction?: string | null;
  capacity_note?: string | null;
  moq_note?: string | null;
  certifications?: string[] | null;
  summary: string | null;
  public_content: Record<string, unknown>;
  geography: string | null;
  country: string | null;
  verification_status?: string | null;
  last_verified_at?: string | null;
  published_at: string | null;
  updated_at: string | null;
};

export type MaterialMatchMode =
  | "all"
  | "supplier_manufacturer"
  | "supplier_producer"
  | "producer_buyer";

export const MATERIAL_CATEGORIES = [
  "Agricultural Commodities & Raw Crops",
  "Food & Beverage Ingredients",
  "Metals, Steel & Alloys",
  "Construction & Building Materials",
  "Plastics, Polymers & Packaging",
  "Chemicals, Fertilizers & Inputs",
  "Cold Chain & Refrigeration Equipment",
  "Machinery & Industrial Parts",
  "Textiles, Garments & Leather",
  "Energy, Solar & Electrical",
  "Minerals & Industrial Aggregates",
  "Wood, Timber & Paper",
  "Pharmaceuticals & Medical Supplies",
  "Automotive & Transport Components",
  "Electronics & Hardware",
  "General Industrial Materials",
] as const;

export const MATCH_ROLE_OPTIONS = [
  { id: "supplier", label: "Suppliers" },
  { id: "manufacturer", label: "Manufacturers" },
  { id: "producer", label: "Producers" },
  { id: "exporter", label: "Exporters" },
  { id: "importer", label: "Importers" },
  { id: "buyer", label: "Buyers" },
] as const;

export const INDUSTRY_REPORT_TYPES = [
  { id: "full_industry_report", label: "Full Industry Analysis" },
  { id: "competitive_landscape", label: "Competitive Landscape" },
  { id: "opportunity_gap", label: "Opportunity Gap Analysis" },
  { id: "technology_adoption", label: "Technology Adoption Brief" },
  { id: "market_brief", label: "Market & Info Gathering Brief" },
] as const;

export type IndustryCompetitor = {
  name: string;
  country?: string;
  positioning?: string;
  strengths?: string;
  weaknesses?: string;
  market_share_note?: string;
};

export type IndustryOpportunity = {
  title: string;
  description: string;
  target_segment?: string;
  impact_level?: "high" | "medium" | "low";
};

export type IndustryOpportunityGap = {
  gap_title: string;
  current_state?: string;
  unmet_need?: string;
  barrier?: string;
};

export type IndustryTechSolution = {
  gap_addressed: string;
  technology: string;
  adoption_approach?: string;
  expected_impact?: string;
  readiness_note?: string;
};

export type IndustryAnalysisReport = {
  id: string;
  slug: string;
  title: string;
  industry_name: string;
  sector_id?: string | null;
  subsector?: string | null;
  report_type: string;
  geography?: string | null;
  country?: string | null;
  executive_summary: string;
  preview_highlights?: string[];
  info_gathering_notes?: string | null;
  sources_summary?: Array<{ institution: string; reference: string; url?: string }>;
  competitive_landscape?: string | null;
  competitors?: IndustryCompetitor[] | null;
  opportunities?: IndustryOpportunity[] | null;
  opportunity_gaps?: IndustryOpportunityGap[] | null;
  technology_solutions?: IndustryTechSolution[] | null;
  recommendations?: string | null;
  full_report_markdown?: string | null;
  is_premium: boolean;
  linked_product_id?: string | null;
  author_name?: string | null;
  publication_status: string;
  last_verified_at?: string | null;
  published_at?: string | null;
  updated_at?: string | null;
  unlocked?: boolean;
};

export const tradeServiceOptions = [
  "Identify a Specific Overseas Manufacturer",
  "Supplier Discovery & Matching",
  "Manufacturer Identification & Research",
  "Wholesaler, Distributor & Warehouse Research",
  "International Sourcing Opportunities",
  "Producer-to-Exporter / Buyer Matching",
  "Product and Supply Market Research",
  "Supplier Information Verification",
  "Multi-Supplier / Multi-Country Research",
  "Custom Trade & Market Intelligence",
];

export const verificationServiceOptions = [
  "Company / Entity Verification",
  "Manufacturer / Supplier Verification",
  "Document / Certificate Verification",
  "Claims, Statistics & Report Verification",
  "Feasibility Study",
  "Bespoke Industry Report",
  "Specialised Field Research",
  "Background Research & Due Diligence",
  "Professional Credentials Verification (with authorisation)",
  "Other Information Verification",
];

export const tradeProductCategories = [
  "Cold Chain & Refrigeration Equipment",
  "Building & Construction Materials",
  "Agricultural Products & Commodities",
  "Fertilizers & Agricultural Inputs",
  "Machinery & Industrial Equipment",
  "Electronics & Electrical Products",
  "Textiles, Clothing & Footwear",
  "Vehicles & Automotive Products",
  "General Wholesale & Commercial Goods",
];

export const recordTypeLabels: Record<string, string> = {
  business_profile: "Business / Organisation",
  supplier: "Supplier & Distributor",
  manufacturer: "Manufacturer & Producer",
  producer: "Producer",
  importer: "Importer",
  exporter: "Exporter",
  buyer: "Commercial Buyer",
  market_information: "Market Intelligence",
  trade_data: "Trade & Supply-Chain Data",
  industry_information: "Industry Information",
  commercial_opportunity: "Business & Investment Opportunity",
  research_finding: "Analysis Finding",
  other: "Other Information",
};

export const businessTypeOptions = [
  "Manufacturer",
  "Exporter",
  "Importer",
  "Supplier / Distributor",
  "Producer / Processor",
  "Institutional / Association",
  "Logistics / Cold Storage Operator",
  "Contractor / Developer",
];

export const informationCategoryOptions = [
  "Verified Business Directory",
  "Exporter & Importer List",
  "Manufacturer & Supplier Database",
  "Market Intelligence Report",
  "Trade & Supply-Chain Dataset",
  "Investment & Opportunity Brief",
  "Field Research Findings",
];

export const niceLabel = (value: string | null | undefined) =>
  String(value || "—").replaceAll("_", " ").replace(/\b\w/g, (m) => m.toUpperCase());

export const formatMoney = (amount: unknown, currency = "GHS") => {
  const num = Number(amount || 0);
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency: currency || "GHS" }).format(num);
  } catch {
    return `${currency || "GHS"} ${num.toFixed(2)}`;
  }
};
