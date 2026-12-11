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
  summary: string | null;
  public_content: Record<string, unknown>;
  geography: string | null;
  country: string | null;
  verification_status?: string | null;
  last_verified_at?: string | null;
  published_at: string | null;
  updated_at: string | null;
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
  research_finding: "Verified Research Finding",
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
