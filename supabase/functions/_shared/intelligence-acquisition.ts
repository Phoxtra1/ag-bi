export type IntelligenceSector = {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  is_active?: boolean;
};

export type AcquisitionSource = {
  id: string;
  name: string;
  source_url: string;
  acquisition_connector: "rss" | "atom" | "json_api";
  acquisition_rules: Record<string, unknown> | null;
};

type NormalizedItem = {
  title: string;
  summary: string | null;
  url: string | null;
  publishedAt: string | null;
  externalId: string | null;
  country: string | null;
  geography: string | null;
};

const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;
const DEFAULT_FIELDS = {
  title: "title",
  summary: "description",
  url: "url",
  published_at: "published_at",
  id: "id",
  country: "country",
  geography: "city",
};

function asText(value: unknown, maxLength = 1600): string | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const text = String(value).replace(/\s+/g, " ").trim();
  return text ? text.slice(0, maxLength) : null;
}

function decodeEntities(value: string): string {
  return value
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Math.min(0x10ffff, Number(code))))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(Math.min(0x10ffff, parseInt(code, 16))));
}

function cleanMarkup(value: unknown, maxLength = 1600): string | null {
  const raw = asText(value, maxLength * 3);
  if (!raw) return null;
  const cleaned = decodeEntities(raw.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
  return cleaned ? cleaned.slice(0, maxLength) : null;
}

function safeEvidenceUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "https:" || url.username || url.password) return null;
    url.hash = "";
    for (const key of Array.from(url.searchParams.keys())) {
      if (/^(utm_|fbclid$|gclid$|mc_cid$|mc_eid$|api[_-]?key$|access_token$|token$|auth$|signature$|x-amz-(signature|credential|security-token)$)/i.test(key)) {
        url.searchParams.delete(key);
      }
    }
    return url.toString();
  } catch {
    return null;
  }
}

function hostIsAllowed(url: URL, baseHost: string, extraHosts: unknown): boolean {
  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  const allowed = new Set<string>([baseHost.toLowerCase()]);
  if (Array.isArray(extraHosts)) {
    for (const entry of extraHosts) {
      if (typeof entry !== "string") continue;
      const normalized = entry.toLowerCase().trim().replace(/^\*\./, "").replace(/\.$/, "");
      if (normalized && /^[a-z0-9.-]+$/.test(normalized)) allowed.add(normalized);
    }
  }
  return Array.from(allowed).some((candidate) => host === candidate || host.endsWith("." + candidate));
}

function validateSourceUrl(url: URL, baseHost: string, extraHosts: unknown): void {
  const host = url.hostname.toLowerCase();
  const ipLiteral = /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host) || host.startsWith("[");
  const credentialInQuery = Array.from(url.searchParams.keys()).some((key) =>
    /^(api[_-]?key|access_token|token|auth|signature)$/i.test(key)
  );
  if (credentialInQuery ||
      url.protocol !== "https:" ||
      url.username || url.password ||
      url.port ||
      ipLiteral ||
      host === "localhost" ||
      host.endsWith(".localhost") ||
      host.endsWith(".local") ||
      host.endsWith(".internal") ||
      host.endsWith(".test") ||
      !hostIsAllowed(url, baseHost, extraHosts)) {
    throw new Error("The source URL or redirect is outside the source's permitted HTTPS host rules.");
  }
}

async function readBoundedBody(response: Response): Promise<string> {
  const length = Number(response.headers.get("content-length") || 0);
  if (length > MAX_RESPONSE_BYTES) throw new Error("The source response is larger than the 2 MB acquisition limit.");
  if (!response.body) return "";
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const part = await reader.read();
    if (part.done) break;
    total += part.value.byteLength;
    if (total > MAX_RESPONSE_BYTES) {
      await reader.cancel();
      throw new Error("The source response exceeded the 2 MB acquisition limit.");
    }
    chunks.push(part.value);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

function resolvePath(value: unknown, path: string): unknown {
  if (!path) return value;
  return path.split(".").filter(Boolean).reduce<unknown>((current, key) => {
    if (!current || typeof current !== "object") return undefined;
    return (current as Record<string, unknown>)[key];
  }, value);
}

function normalizedDate(value: unknown): string | null {
  const text = asText(value, 100);
  if (!text) return null;
  const date = new Date(text);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function parseJsonItems(payload: unknown, rules: Record<string, unknown>): NormalizedItem[] {
  const path = asText(rules.items_path, 180) || "";
  let rows = resolvePath(payload, path);
  if (!Array.isArray(rows) && payload && typeof payload === "object") {
    const object = payload as Record<string, unknown>;
    rows = object.results ?? object.items ?? object.data ?? object.entries;
    if (rows && typeof rows === "object" && !Array.isArray(rows)) {
      const nested = rows as Record<string, unknown>;
      rows = nested.results ?? nested.items ?? nested.entries;
    }
  }
  if (!Array.isArray(rows)) throw new Error("JSON API response did not contain an array. Configure items_path in the source rules.");
  const customFields = rules.fields && typeof rules.fields === "object" ? rules.fields as Record<string, unknown> : {};
  const fields = { ...DEFAULT_FIELDS, ...customFields };
  return rows.map((row) => {
    const get = (key: keyof typeof DEFAULT_FIELDS) => resolvePath(row, String(fields[key] || DEFAULT_FIELDS[key]));
    return {
      title: cleanMarkup(get("title"), 300) || "",
      summary: cleanMarkup(get("summary"), 1600),
      url: safeEvidenceUrl(get("url")),
      publishedAt: normalizedDate(get("published_at")),
      externalId: asText(get("id"), 240),
      country: cleanMarkup(get("country"), 100),
      geography: cleanMarkup(get("geography"), 160),
    };
  });
}

function xmlValue(block: string, tagNames: string[]): string | null {
  for (const tag of tagNames) {
    const match = block.match(new RegExp("<" + tag + "(?:\\s[^>]*)?>([\\s\\S]*?)<\\/" + tag + "\\s*>", "i"));
    if (match?.[1]) return cleanMarkup(match[1], 1600);
  }
  return null;
}

function xmlLink(block: string): string | null {
  const atom = block.match(/<link\b[^>]*href=["']([^"']+)["'][^>]*\/?>/i);
  if (atom?.[1]) return safeEvidenceUrl(decodeEntities(atom[1]));
  const rss = block.match(/<link\b[^>]*>([\s\S]*?)<\/link\s*>/i);
  return safeEvidenceUrl(rss?.[1] ? cleanMarkup(rss[1], 1000) : null);
}

export function parseFeedItems(xml: string): NormalizedItem[] {
  const blocks = Array.from(xml.matchAll(/<(item|entry)\b[^>]*>([\s\S]*?)<\/\1\s*>/gi));
  return blocks.map((match) => {
    const block = match[2];
    return {
      title: xmlValue(block, ["title"]) || "",
      summary: xmlValue(block, ["description", "summary", "content:encoded", "content"]),
      url: xmlLink(block),
      publishedAt: normalizedDate(xmlValue(block, ["pubDate", "published", "updated", "dc:date"])),
      externalId: xmlValue(block, ["guid", "id"]),
      country: null,
      geography: null,
    };
  });
}

async function fetchSourcePayload(source: AcquisitionSource, rules: Record<string, unknown>): Promise<string> {
  let current = new URL(source.source_url);
  const base = new URL(source.source_url);
  validateSourceUrl(current, base.hostname, rules.allowed_hosts);
  const headers = new Headers({
    Accept: source.acquisition_connector === "json_api"
      ? "application/json, application/*+json"
      : "application/rss+xml, application/atom+xml, application/xml, text/xml, */*;q=0.5",
    "User-Agent": "AminevaGlobal-AGBI/1.0 (+https://www.amineva.com; permitted-feed-acquisition)",
  });

  const apiKeyEnv = asText(rules.api_key_env, 100);
  if (apiKeyEnv) {
    if (!/^ACQUISITION_[A-Z0-9_]+_API_KEY$/.test(apiKeyEnv)) {
      throw new Error("API credential environment names must use the ACQUISITION_*_API_KEY pattern.");
    }
    const apiKey = Deno.env.get(apiKeyEnv);
    if (!apiKey) throw new Error("The configured API credential is not set in Supabase Edge Function secrets: " + apiKeyEnv);
    const header = (asText(rules.api_key_header, 40) || "authorization").toLowerCase();
    if (!["authorization", "x-api-key", "api-key"].includes(header)) {
      throw new Error("Only Authorization, X-Api-Key or Api-Key credential headers are allowed.");
    }
    headers.set(header, header === "authorization" ? "Bearer " + apiKey : apiKey);
  }

  for (let redirectCount = 0; redirectCount <= 3; redirectCount++) {
    const response = await fetch(current, {
      method: "GET",
      headers,
      redirect: "manual",
      signal: AbortSignal.timeout(15000),
    });
    if ([301,302,303,307,308].includes(response.status)) {
      if (redirectCount === 3) throw new Error("The source exceeded the three-redirect limit.");
      const location = response.headers.get("location");
      if (!location) throw new Error("The source returned a redirect without a Location header.");
      current = new URL(location, current);
      if (apiKeyEnv && current.hostname.toLowerCase() !== base.hostname.toLowerCase()) {
        throw new Error("Credentialed JSON APIs cannot redirect to a different host. Configure the provider's canonical API endpoint.");
      }
      validateSourceUrl(current, base.hostname, rules.allowed_hosts);
      continue;
    }
    if (!response.ok) throw new Error("Source returned HTTP " + response.status + ".");
    return await readBoundedBody(response);
  }
  throw new Error("The source redirect chain could not be completed.");
}

function textIncludesAny(text: string, terms: unknown): boolean {
  if (!Array.isArray(terms)) return false;
  return terms.some((term) => typeof term === "string" && term.trim() && text.includes(term.toLowerCase().trim()));
}

function itemMatchesRules(item: NormalizedItem, rules: Record<string, unknown>): boolean {
  const haystack = (item.title + " " + (item.summary || "")).toLowerCase();
  const include = Array.isArray(rules.include_keywords) ? rules.include_keywords : [];
  const exclude = Array.isArray(rules.exclude_keywords) ? rules.exclude_keywords : [];
  if (include.length && !textIncludesAny(haystack, include)) return false;
  if (textIncludesAny(haystack, exclude)) return false;
  return true;
}

export function classifyRecordType(title: string, summary = ""): string {
  const text = (title + " " + summary).toLowerCase();
  if (/\bmanufacturer\b|\bfactory\b|\bmanufacturing\b|\bproduction plant\b/.test(text)) return "manufacturer";
  if (/\bsupplier\b|\bwholesaler\b|\bdistributor\b|\bstockist\b/.test(text)) return "supplier";
  if (/\bimporter\b|\bimport\b|\bcustoms\b/.test(text)) return "importer";
  if (/\bexporter\b|\bexport\b|\bshipment\b/.test(text)) return "exporter";
  if (/\bbuyer\b|\bprocurement\b|\btender\b|\bpurchase\b/.test(text)) return "buyer";
  if (/\bproducer\b|\bfarm\b|\bfarmer\b|\bplantation\b/.test(text)) return "producer";
  if (/\btrade data\b|\btrade statistics\b|\bexport data\b|\bimport data\b/.test(text)) return "trade_data";
  if (/\bmarket\b|\bprice\b|\bdemand\b|\bsector report\b|\bindustry outlook\b/.test(text)) return "market_information";
  if (/\bopportunity\b|\binvestment\b|\bconcession\b|\blicence\b|\blicense\b/.test(text)) return "commercial_opportunity";
  return "industry_information";
}

function chooseSector(item: NormalizedItem, sectors: IntelligenceSector[], rules: Record<string, unknown>): string | null {
  const configured = asText(rules.sector_id, 80);
  if (configured) return sectors.find((sector) => sector.id === configured && sector.is_active !== false)?.id || null;

  const text = (item.title + " " + (item.summary || "")).toLowerCase();
  let best: { id: string; score: number } | null = null;
  const dictionaries: Record<string, string[]> = {
    "cold-chain-refrigeration": ["cold chain","cold storage","refrigeration","refrigerated","freezer","frozen food","chilled","cold room"],
    "construction-building-materials": ["construction","building material","cement","steel","roofing","tiles","plumbing","concrete","hardware"],
    "agriculture-agribusiness-supply-chains": ["agriculture","agribusiness","agro","farmer","farm","crop","fertilizer","fertiliser","seed","cocoa","cashew","commodity","food processing"],
  };
  for (const sector of sectors.filter((entry) => entry.is_active !== false)) {
    const terms = [...(dictionaries[sector.slug] || []), sector.name.toLowerCase()];
    const score = terms.reduce((count, term) => count + (text.includes(term) ? 1 : 0), 0);
    if (score > (best?.score || 0)) best = { id: sector.id, score };
  }
  return best && best.score > 0 ? best.id : null;
}

async function sha256(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function buildAcquisitionRecords(
  source: AcquisitionSource,
  sectors: IntelligenceSector[],
  runId: string,
): Promise<{ records: Record<string, unknown>[]; itemsSeen: number; itemsSkipped: number }> {
  const rules = source.acquisition_rules && typeof source.acquisition_rules === "object"
    ? source.acquisition_rules
    : {};
  const raw = await fetchSourcePayload(source, rules);
  const items = source.acquisition_connector === "json_api"
    ? parseJsonItems(JSON.parse(raw), rules)
    : parseFeedItems(raw);
  const maxItems = Math.max(1, Math.min(50, Number(rules.max_items) || 25));
  const records: Record<string, unknown>[] = [];
  let itemsSkipped = Math.max(0, items.length - maxItems);

  for (const item of items.slice(0, maxItems)) {
    if (!item.title || !itemMatchesRules(item, rules)) {
      itemsSkipped++;
      continue;
    }
    const sectorId = chooseSector(item, sectors, rules);
    if (!sectorId) {
      itemsSkipped++;
      continue;
    }
    const itemUrl = item.url || safeEvidenceUrl(source.source_url);
    const datePart = item.publishedAt ? item.publishedAt.slice(0, 10) : "";
    const normalizedTitle = item.title.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    const identity = itemUrl
      ? "url:" + itemUrl
      : item.externalId
        ? "id:" + item.externalId
        : "title:" + normalizedTitle + "|" + datePart;
    const acquisitionKey = await sha256(source.id + "|" + identity);
    const summary = item.summary || null;
    const recordType = classifyRecordType(item.title, summary || "");
    const storeSummary = rules.store_descriptions !== false;

    records.push({
      sector_id: sectorId,
      source_id: source.id,
      title: item.title,
      record_type: recordType,
      summary: storeSummary ? summary : null,
      content: {
        source_description: storeSummary ? summary : null,
        external_id: item.externalId,
        source_published_at: item.publishedAt,
        connector: source.acquisition_connector,
        classification_method: "rule_based",
      },
      public_content: {},
      geography: item.geography || asText(rules.geography, 160),
      country: item.country || asText(rules.country, 100),
      source_reference: item.externalId || itemUrl || source.source_url,
      evidence_url: itemUrl || source.source_url,
      collected_at: new Date().toISOString(),
      verification_status: "unverified",
      publication_status: "draft",
      external_id: item.externalId,
      acquisition_key: acquisitionKey,
      source_published_at: item.publishedAt,
      acquisition_metadata: {
        run_id: runId,
        connector: source.acquisition_connector,
        retrieved_at: new Date().toISOString(),
        source_name: source.name,
      },
    });
  }

  return { records, itemsSeen: items.length, itemsSkipped };
}
