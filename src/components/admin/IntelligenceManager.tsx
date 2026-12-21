import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Database,
  FileUp,
  History,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Tags,
  UploadCloud,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { adminApi } from "@/lib/backend";
import { businessTypeOptions, informationCategoryOptions } from "@/components/platform/types";
import EntityIntelligenceManager from "@/components/admin/EntityIntelligenceManager";

type Sector = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  is_active: boolean;
  display_order: number;
};
type Subsector = {
  id: string;
  sector_id: string;
  name: string;
  slug: string;
  description: string | null;
  is_active: boolean;
  display_order: number;
};
type Source = {
  id: string;
  name: string;
  institution: string | null;
  source_type: string;
  acquisition_mode: string;
  source_url: string | null;
  access_status: string;
  reliability_rating?: string;
  contact_reference?: string | null;
  connection_status?: string;
  last_successful_update_at?: string | null;
  notes: string | null;
  is_active: boolean;
  acquisition_enabled?: boolean;
  acquisition_connector?: string;
  acquisition_interval_minutes?: number;
  acquisition_rules?: Record<string, unknown>;
  next_acquisition_at?: string | null;
  last_acquisition_attempt_at?: string | null;
  last_acquisition_at?: string | null;
  last_acquisition_status?: string;
  last_acquisition_error?: string | null;
  last_acquisition_count?: number;
};
type AcquisitionJob = {
  id: string;
  source_id: string;
  status: string;
  attempt_count: number;
  max_attempts: number;
  items_seen: number;
  items_inserted: number;
  items_duplicates: number;
  items_skipped: number;
  error_message: string | null;
  created_at: string;
  finished_at: string | null;
};
type RecordRow = {
  id: string;
  sector_id: string;
  subsector_id?: string | null;
  source_id: string | null;
  title: string;
  record_type: string;
  business_type?: string | null;
  product_category?: string | null;
  information_category?: string | null;
  summary: string | null;
  content: Record<string, unknown>;
  public_content: Record<string, unknown>;
  geography: string | null;
  country: string | null;
  source_reference: string | null;
  evidence_url: string | null;
  collected_at: string;
  last_verified_at: string | null;
  verification_status: string;
  verification_method?: string | null;
  verified_by?: string | null;
  reviewer_notes?: string | null;
  publication_status: string;
  version?: number;
  next_review_at: string | null;
  published_at: string | null;
  created_at: string;
};

type Pane = "repository" | "intake" | "sectors" | "sources" | "review" | "entities";

const recordTypes = [
  "business_profile",
  "supplier",
  "manufacturer",
  "producer",
  "importer",
  "exporter",
  "buyer",
  "market_information",
  "trade_data",
  "industry_information",
  "commercial_opportunity",
  "research_finding",
  "other",
];
const verificationStates = [
  "unverified",
  "under_review",
  "corroborated",
  "verified",
  "disputed",
  "outdated",
  "rejected",
  "contradicted",
  "inconclusive",
  "requires_further_confirmation",
];
const publicationStates = ["draft", "review", "approved", "published", "rejected", "archived"];
const verificationMethods = [
  "source_cross_check",
  "document_inspection",
  "official_registry",
  "field_visit",
  "direct_confirmation",
  "other",
];

const nice = (v: string | null | undefined) =>
  String(v || "—")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (m) => m.toUpperCase());

const csvRows = (text: string): string[][] => {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"' && quoted && text[i + 1] === '"') {
      cell += '"';
      i++;
    } else if (c === '"') {
      quoted = !quoted;
    } else if (c === "," && !quoted) {
      row.push(cell);
      cell = "";
    } else if ((c === "\n" || c === "\r") && !quoted) {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      if (row.some((x) => x.trim())) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += c;
    }
  }
  row.push(cell);
  if (row.some((x) => x.trim())) rows.push(row);
  return rows;
};

const TARGET_FIELDS = [
  { key: "title", label: "Title (required)" },
  { key: "sector", label: "Sector Name (required)" },
  { key: "subsector", label: "Subsector Name" },
  { key: "record_type", label: "Record Type" },
  { key: "business_type", label: "Business Type" },
  { key: "product_category", label: "Product Category" },
  { key: "information_category", label: "Information Category" },
  { key: "summary", label: "Summary" },
  { key: "geography", label: "Geography / City" },
  { key: "country", label: "Country" },
  { key: "source_reference", label: "Source Reference" },
  { key: "evidence_url", label: "Evidence URL" },
] as const;

export default function IntelligenceManager({
  setNotice,
}: {
  setNotice: (n: { kind: "success" | "error" | "info"; text: string }) => void;
}) {
  const noticeRef = useRef(setNotice);
  noticeRef.current = setNotice;

  const [pane, setPane] = useState<Pane>("repository");
  const [sectors, setSectors] = useState<Sector[]>([]);
  const [subsectors, setSubsectors] = useState<Subsector[]>([]);
  const [sources, setSources] = useState<Source[]>([]);
  const [records, setRecords] = useState<RecordRow[]>([]);
  const [verificationLogs, setVerificationLogs] = useState<any[]>([]);
  const [versionHistory, setVersionHistory] = useState<any[]>([]);
  const [historyRecord, setHistoryRecord] = useState<RecordRow | null>(null);
  const [acquisitionJobs, setAcquisitionJobs] = useState<AcquisitionJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [runningAcquisition, setRunningAcquisition] = useState(false);

  const [search, setSearch] = useState("");
  const [sectorFilter, setSectorFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [editingId, setEditingId] = useState<string | null>(null);

  const [record, setRecord] = useState({
    sector_id: "",
    subsector_id: "",
    source_id: "",
    title: "",
    record_type: "industry_information",
    business_type: "",
    product_category: "",
    information_category: "",
    summary: "",
    details: "",
    publicDetails: "",
    geography: "",
    country: "",
    source_reference: "",
    evidence_url: "",
    verification_status: "unverified",
    verification_method: "source_cross_check",
    verified_by: "",
    reviewer_notes: "",
    publication_status: "draft",
    next_review_at: "",
  });

  const [sectorForm, setSectorForm] = useState({ name: "", description: "" });
  const [subsectorForm, setSubsectorForm] = useState({ sector_id: "", name: "", description: "" });
  const [sourceForm, setSourceForm] = useState({
    name: "",
    institution: "",
    source_type: "official",
    acquisition_mode: "manual",
    source_url: "",
    access_status: "pending",
    reliability_rating: "unassessed",
    contact_reference: "",
    connection_status: "not_configured",
    acquisition_enabled: false,
    acquisition_connector: "rss",
    acquisition_interval_minutes: 360,
    acquisition_sector_id: "",
    acquisition_rules_text: '{"max_items":25,"include_keywords":[],"exclude_keywords":[]}',
    notes: "",
  });

  // Enhanced CSV import with mapping, preview & duplicate detection
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [csvDataRows, setCsvDataRows] = useState<string[][]>([]);
  const [csvMapping, setCsvMapping] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [s, sub, so, r, logs, jobs] = await Promise.all([
        adminApi.table<Sector>("intelligence_sectors", "select=*&order=display_order.asc,name.asc"),
        adminApi.table<Subsector>("intelligence_subsectors", "select=*&order=display_order.asc,name.asc").catch(() => []),
        adminApi.table<Source>("intelligence_sources", "select=*&order=created_at.desc&limit=500"),
        adminApi.table<RecordRow>("intelligence_records", "select=*&order=created_at.desc&limit=1000"),
        adminApi
          .table<any>("intelligence_verification_logs", "select=*&order=created_at.desc&limit=100")
          .catch(() => []),
        adminApi
          .table<AcquisitionJob>("intelligence_acquisition_jobs", "select=*&order=created_at.desc&limit=30")
          .catch(() => []),
      ]);
      setSectors(s || []);
      setSubsectors(sub || []);
      setSources(so || []);
      setRecords(r || []);
      setVerificationLogs(logs || []);
      setAcquisitionJobs(jobs || []);
      if (s?.[0]) {
        setRecord((p) => (p.sector_id ? p : { ...p, sector_id: s[0].id }));
        setSubsectorForm((p) => (p.sector_id ? p : { ...p, sector_id: s[0].id }));
      }
    } catch (e: any) {
      noticeRef.current({ kind: "error", text: e.message || "Intelligence data could not be loaded." });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const visible = useMemo(
    () =>
      records.filter((r) => {
        const hay = [r.title, r.summary, r.geography, r.country, r.source_reference, r.business_type, r.product_category]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        const dueReview =
          statusFilter === "review_due" &&
          r.next_review_at &&
          new Date(r.next_review_at).getTime() <= Date.now();
        return (
          (sectorFilter === "all" || r.sector_id === sectorFilter) &&
          (statusFilter === "all" ||
            dueReview ||
            r.publication_status === statusFilter ||
            r.verification_status === statusFilter) &&
          hay.includes(search.toLowerCase())
        );
      }),
    [records, sectorFilter, statusFilter, search],
  );

  const reviewDueCount = records.filter(
    (r) => r.next_review_at && new Date(r.next_review_at).getTime() <= Date.now() && r.publication_status !== "archived",
  ).length;
  const reviewCount = records.filter(
    (r) => r.publication_status === "review" || ["under_review", "disputed", "outdated", "requires_further_confirmation"].includes(r.verification_status),
  ).length;
  const publishedCount = records.filter((r) => r.publication_status === "published").length;

  const sourceName = (id: string | null) => sources.find((s) => s.id === id)?.name || "Source not linked";
  const sectorName = (id: string) => sectors.find((s) => s.id === id)?.name || "Sector unavailable";
  const subsectorName = (id: string | null | undefined) => subsectors.find((s) => s.id === id)?.name || "";

  function resetRecord() {
    setEditingId(null);
    setRecord({
      sector_id: sectors[0]?.id || "",
      subsector_id: "",
      source_id: "",
      title: "",
      record_type: "industry_information",
      business_type: "",
      product_category: "",
      information_category: "",
      summary: "",
      details: "",
      publicDetails: "",
      geography: "",
      country: "",
      source_reference: "",
      evidence_url: "",
      verification_status: "unverified",
      verification_method: "source_cross_check",
      verified_by: "",
      reviewer_notes: "",
      publication_status: "draft",
      next_review_at: "",
    });
  }

  function editRecord(r: RecordRow) {
    setEditingId(r.id);
    setRecord({
      sector_id: r.sector_id,
      subsector_id: r.subsector_id || "",
      source_id: r.source_id || "",
      title: r.title,
      record_type: r.record_type,
      business_type: r.business_type || "",
      product_category: r.product_category || "",
      information_category: r.information_category || "",
      summary: r.summary || "",
      details: JSON.stringify(r.content || {}, null, 2),
      publicDetails: JSON.stringify(r.public_content || {}, null, 2),
      geography: r.geography || "",
      country: r.country || "",
      source_reference: r.source_reference || "",
      evidence_url: r.evidence_url || "",
      verification_status: r.verification_status,
      verification_method: r.verification_method || "source_cross_check",
      verified_by: r.verified_by || "",
      reviewer_notes: r.reviewer_notes || "",
      publication_status: r.publication_status,
      next_review_at: r.next_review_at ? r.next_review_at.slice(0, 10) : "",
    });
    setPane("intake");
  }

  async function saveRecord(e: React.FormEvent) {
    e.preventDefault();
    if (!record.sector_id || !record.title.trim()) {
      setNotice({ kind: "error", text: "Choose a sector and enter a record title." });
      return;
    }
    if (["approved", "published"].includes(record.publication_status) && record.verification_status !== "verified") {
      setNotice({ kind: "error", text: "Only verified records can be approved or published." });
      return;
    }
    const selectedSource = sources.find((s) => s.id === record.source_id);
    if (
      record.verification_status === "verified" &&
      (!selectedSource ||
        selectedSource.access_status !== "approved" ||
        !selectedSource.is_active ||
        (!record.evidence_url.trim() && !record.source_reference.trim()))
    ) {
      setNotice({
        kind: "error",
        text: "To mark a record verified, link an active approved source and provide an evidence URL or source reference.",
      });
      return;
    }

    let content: Record<string, unknown> = {};
    if (record.details.trim()) {
      try {
        content = JSON.parse(record.details);
      } catch {
        content = { notes: record.details.trim() };
      }
    }
    let publicContent: Record<string, unknown> = {};
    if (record.publicDetails.trim()) {
      try {
        publicContent = JSON.parse(record.publicDetails);
      } catch {
        publicContent = { summary: record.publicDetails.trim() };
      }
    }

    setBusy(true);
    try {
      const baseValues: Record<string, unknown> = {
        sector_id: record.sector_id,
        source_id: record.source_id || null,
        title: record.title.trim(),
        record_type: record.record_type,
        summary: record.summary.trim() || null,
        content,
        public_content: publicContent,
        geography: record.geography.trim() || null,
        country: record.country.trim() || null,
        source_reference: record.source_reference.trim() || null,
        evidence_url: record.evidence_url.trim() || null,
        verification_status: record.verification_status,
        publication_status: record.publication_status,
        next_review_at: record.next_review_at ? new Date(record.next_review_at + "T23:59:59").toISOString() : null,
        last_verified_at: record.verification_status === "verified" ? new Date().toISOString() : null,
        published_at: record.publication_status === "published" ? new Date().toISOString() : null,
      };
      const extendedValues = {
        ...baseValues,
        subsector_id: record.subsector_id || null,
        business_type: record.business_type || null,
        product_category: record.product_category || null,
        information_category: record.information_category || null,
        verification_method: record.verification_method || null,
        verified_by: record.verified_by.trim() || null,
        reviewer_notes: record.reviewer_notes.trim() || null,
      };
      const write = async (payload: Record<string, unknown>) =>
        editingId
          ? await adminApi.update("intelligence_records", "id=eq." + editingId, payload)
          : await adminApi.insert("intelligence_records", payload);
      try {
        await write(extendedValues);
      } catch (colErr: any) {
        if (/does not exist|schema cache/i.test(String(colErr?.message || ""))) {
          await write(baseValues);
        } else {
          throw colErr;
        }
      }
      setNotice({
        kind: "success",
        text: editingId ? "Intelligence record updated." : "Intelligence record saved to the Central Intelligence Database.",
      });
      resetRecord();
      await load();
      setPane("repository");
    } catch (err: any) {
      setNotice({ kind: "error", text: err.message || "Record could not be saved." });
    } finally {
      setBusy(false);
    }
  }

  async function analyseCurrentRecordWithDipa() {
    if (!editingId) return;
    let publicProfile: Record<string, unknown> = {};
    try {
      publicProfile = record.publicDetails.trim() ? JSON.parse(record.publicDetails) : {};
    } catch {
      noticeRef.current({ kind: "error", text: "The country profile public details must contain valid JSON before Dipa can analyse it." });
      return;
    }
    if (publicProfile.profile_type !== "african_business_investment_country") {
      noticeRef.current({ kind: "error", text: "This record is not marked as an African investment country profile." });
      return;
    }
    let internalContent: Record<string, unknown> = {};
    if (record.details.trim()) {
      try {
        internalContent = JSON.parse(record.details);
        if (!internalContent || typeof internalContent !== "object" || Array.isArray(internalContent)) {
          internalContent = { notes: record.details.trim() };
        }
      } catch {
        internalContent = { notes: record.details.trim() };
      }
    }
    // The existing Dipa worker reads intelligence_records.content, not public_content.
    // Pass the structured country profile through that existing private research field,
    // excluding any professional contact listings from AI processing.
    const profileForAnalysis = { ...publicProfile };
    delete profileForAnalysis.professional_representatives;
    internalContent.country_investment_profile = profileForAnalysis;

    setBusy(true);
    try {
      await adminApi.update("intelligence_records", "id=eq." + editingId, { content: internalContent });
      const result = await adminApi.runDipaAnalysis({ record_id: editingId });
      noticeRef.current({
        kind: "success",
        text: "Dipa analysed the saved country research payload and created " + (result?.findings_created || 0) + " draft finding(s). Findings remain subject to human evidence and publication review in Research Operations.",
      });
      await load();
      setPane("repository");
    } catch (error: any) {
      noticeRef.current({ kind: "error", text: error?.message || "Dipa could not analyse this country profile." });
    } finally {
      setBusy(false);
    }
  }

  async function saveSector(e: React.FormEvent) {
    e.preventDefault();
    if (!sectorForm.name.trim()) return;
    setBusy(true);
    try {
      const slug = sectorForm.name
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      await adminApi.insert("intelligence_sectors", {
        name: sectorForm.name.trim(),
        slug,
        description: sectorForm.description.trim() || null,
        display_order: sectors.length * 10 + 40,
      });
      setSectorForm({ name: "", description: "" });
      setNotice({ kind: "success", text: "Industry sector added." });
      await load();
    } catch (e: any) {
      setNotice({ kind: "error", text: e.message || "Could not add sector." });
    } finally {
      setBusy(false);
    }
  }

  async function updateSector(sector: Sector, is_active: boolean) {
    setBusy(true);
    try {
      await adminApi.update("intelligence_sectors", "id=eq." + sector.id, { is_active });
      setNotice({ kind: "success", text: is_active ? "Sector activated." : "Sector deactivated." });
      await load();
    } catch (e: any) {
      setNotice({ kind: "error", text: e.message || "Sector status could not be updated." });
    } finally {
      setBusy(false);
    }
  }

  async function saveSubsector(e: React.FormEvent) {
    e.preventDefault();
    if (!subsectorForm.sector_id || !subsectorForm.name.trim()) return;
    setBusy(true);
    try {
      const slug = subsectorForm.name
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      await adminApi.insert("intelligence_subsectors", {
        sector_id: subsectorForm.sector_id,
        name: subsectorForm.name.trim(),
        slug,
        description: subsectorForm.description.trim() || null,
        display_order: subsectors.length * 10 + 10,
      });
      setSubsectorForm((p) => ({ ...p, name: "", description: "" }));
      setNotice({ kind: "success", text: "Subsector added." });
      await load();
    } catch (e: any) {
      setNotice({ kind: "error", text: e.message || "Could not add subsector." });
    } finally {
      setBusy(false);
    }
  }

  async function updateSubsector(sub: Subsector, is_active: boolean) {
    setBusy(true);
    try {
      await adminApi.update("intelligence_subsectors", "id=eq." + sub.id, { is_active });
      await load();
    } catch (e: any) {
      setNotice({ kind: "error", text: e.message || "Subsector update failed." });
    } finally {
      setBusy(false);
    }
  }

  async function updateSourceField(source: Source, patch: Record<string, unknown>) {
    setBusy(true);
    try {
      await adminApi.update("intelligence_sources", "id=eq." + source.id, patch);
      setNotice({ kind: "success", text: "Source record updated." });
      await load();
    } catch (e: any) {
      setNotice({ kind: "error", text: e.message || "Source update failed." });
    } finally {
      setBusy(false);
    }
  }

  async function saveSource(e: React.FormEvent) {
    e.preventDefault();
    if (!sourceForm.name.trim()) return;

    let acquisitionRules: Record<string, unknown> = {};
    if (sourceForm.acquisition_enabled) {
      if (sourceForm.access_status !== "approved" || !sourceForm.source_url.trim()) {
        setNotice({ kind: "error", text: "Automated acquisition requires an approved source and a source URL." });
        return;
      }
      try {
        const parsedUrl = new URL(sourceForm.source_url.trim());
        if (parsedUrl.protocol !== "https:" || parsedUrl.username || parsedUrl.password) {
          throw new Error("Automated source URLs must use HTTPS and cannot contain embedded credentials.");
        }
      } catch (error: any) {
        setNotice({ kind: "error", text: error.message || "Enter a valid HTTPS source URL." });
        return;
      }
      const refreshMinutes = Number(sourceForm.acquisition_interval_minutes);
      if (!Number.isInteger(refreshMinutes) || refreshMinutes < 15 || refreshMinutes > 10080) {
        setNotice({ kind: "error", text: "The source refresh interval must be between 15 and 10,080 minutes." });
        return;
      }
      if (!sourceForm.acquisition_sector_id) {
        setNotice({ kind: "error", text: "Choose the industry sector for records collected from this source." });
        return;
      }
      try {
        const parsed = JSON.parse(sourceForm.acquisition_rules_text || "{}");
        if (!parsed || Array.isArray(parsed) || typeof parsed !== "object") throw new Error("Rules must be a JSON object.");
        acquisitionRules = parsed as Record<string, unknown>;
      } catch (error: any) {
        setNotice({ kind: "error", text: error.message || "Collection rules must be valid JSON." });
        return;
      }
      acquisitionRules.sector_id = sourceForm.acquisition_sector_id;
    }

    setBusy(true);
    const baseSource = {
      name: sourceForm.name.trim(),
      institution: sourceForm.institution.trim() || null,
      source_type: sourceForm.source_type,
      acquisition_mode: sourceForm.acquisition_enabled ? "api" : sourceForm.acquisition_mode,
      source_url: sourceForm.source_url.trim() || null,
      access_status: sourceForm.access_status,
      notes: sourceForm.notes.trim() || null,
    };
    try {
      const configuredSource = {
        ...baseSource,
        reliability_rating: sourceForm.reliability_rating,
        contact_reference: sourceForm.contact_reference.trim() || null,
        connection_status: sourceForm.connection_status,
        acquisition_enabled: sourceForm.acquisition_enabled,
        acquisition_connector: sourceForm.acquisition_connector,
        acquisition_interval_minutes: Number(sourceForm.acquisition_interval_minutes),
        acquisition_rules: acquisitionRules,
      };
      try {
        await adminApi.insert("intelligence_sources", configuredSource);
      } catch (colErr: any) {
        if (!sourceForm.acquisition_enabled && /does not exist|schema cache/i.test(String(colErr?.message || ""))) {
          await adminApi.insert("intelligence_sources", baseSource);
        } else {
          throw colErr;
        }
      }
      setSourceForm({
        name: "",
        institution: "",
        source_type: "official",
        acquisition_mode: "manual",
        source_url: "",
        access_status: "pending",
        reliability_rating: "unassessed",
        contact_reference: "",
        connection_status: "not_configured",
        acquisition_enabled: false,
        acquisition_connector: "rss",
        acquisition_interval_minutes: 360,
        acquisition_sector_id: "",
        acquisition_rules_text: '{"max_items":25,"include_keywords":[],"exclude_keywords":[]}',
        notes: "",
      });
      setNotice({
        kind: "success",
        text: sourceForm.acquisition_enabled
          ? "Source registered and scheduled for automated acquisition."
          : "Source registered.",
      });
      await load();
    } catch (e: any) {
      setNotice({ kind: "error", text: e.message || "Source could not be registered." });
    } finally {
      setBusy(false);
    }
  }

  async function runAcquisition() {
    setRunningAcquisition(true);
    try {
      const result = await adminApi.runAcquisition();
      setNotice({
        kind: "success",
        text: "Acquisition worker accepted the run. Refresh the job monitor to see processing results.",
      });
      await load();
      return result;
    } catch (e: any) {
      setNotice({ kind: "error", text: e.message || "The acquisition worker could not be started." });
    } finally {
      setRunningAcquisition(false);
    }
  }

  async function handleCsvSelected(file: File | null) {
    if (!file) {
      setCsvHeaders([]);
      setCsvDataRows([]);
      setCsvMapping({});
      return;
    }
    const rows = csvRows(await file.text());
    if (rows.length < 2) {
      setNotice({ kind: "error", text: "CSV must include a header row and at least one data row." });
      return;
    }
    const headers = rows[0].map((x) => x.trim());
    const autoMap: Record<string, string> = {};
    for (const f of TARGET_FIELDS) {
      const match = headers.find((h) => h.toLowerCase().replace(/\s+/g, "_") === f.key);
      if (match) autoMap[f.key] = match;
    }
    setCsvHeaders(headers);
    setCsvDataRows(rows.slice(1));
    setCsvMapping(autoMap);
  }

  const csvPreview = useMemo(() => {
    if (!csvDataRows.length) return { valid: [] as any[], errors: [] as string[], duplicates: [] as string[] };
    const valid: any[] = [];
    const errors: string[] = [];
    const duplicates: string[] = [];
    const seen = new Set<string>();

    const existingKeys = new Set(
      records.map((r) => `${r.title.toLowerCase().trim()}::${r.sector_id}`),
    );

    const colValue = (row: string[], fieldKey: string) => {
      const mappedHeader = csvMapping[fieldKey];
      if (!mappedHeader) return "";
      const idx = csvHeaders.indexOf(mappedHeader);
      return idx < 0 ? "" : String(row[idx] || "").trim();
    };

    csvDataRows.forEach((row, i) => {
      const rowNum = i + 2;
      const title = colValue(row, "title");
      const secText = colValue(row, "sector");
      if (!title) {
        errors.push(`Row ${rowNum}: Missing title.`);
        return;
      }
      const sec = sectors.find((s) => s.name.toLowerCase() === secText.toLowerCase());
      if (!sec) {
        errors.push(`Row ${rowNum}: Unknown sector "${secText || "(empty)"}".`);
        return;
      }
      const dupKey = `${title.toLowerCase()}::${sec.id}`;
      if (existingKeys.has(dupKey) || seen.has(dupKey)) {
        duplicates.push(`Row ${rowNum}: Duplicate "${title}" in ${sec.name} (skipped).`);
        return;
      }
      seen.add(dupKey);

      const subText = colValue(row, "subsector");
      const sub = subsectors.find((s) => s.sector_id === sec.id && s.name.toLowerCase() === subText.toLowerCase());
      const rt = colValue(row, "record_type");

      valid.push({
        sector_id: sec.id,
        subsector_id: sub?.id || null,
        title,
        record_type: recordTypes.includes(rt) ? rt : "industry_information",
        business_type: colValue(row, "business_type") || null,
        product_category: colValue(row, "product_category") || null,
        information_category: colValue(row, "information_category") || null,
        summary: colValue(row, "summary") || null,
        geography: colValue(row, "geography") || null,
        country: colValue(row, "country") || null,
        source_reference: colValue(row, "source_reference") || null,
        evidence_url: colValue(row, "evidence_url") || null,
        verification_status: "unverified",
        publication_status: "draft",
        content: {},
        public_content: {},
      });
    });

    return { valid, errors, duplicates };
  }, [csvDataRows, csvHeaders, csvMapping, sectors, subsectors, records]);

  async function confirmCsvImport() {
    if (!csvPreview.valid.length) {
      setNotice({ kind: "error", text: "No valid non-duplicate rows to import." });
      return;
    }
    setBusy(true);
    try {
      try {
        await adminApi.insert("intelligence_records", csvPreview.valid);
      } catch (colErr: any) {
        if (/does not exist|schema cache/i.test(String(colErr?.message || ""))) {
          const baseRows = csvPreview.valid.map(
            ({ subsector_id: _s, business_type: _b, product_category: _pc, information_category: _ic, ...rest }) =>
              rest,
          );
          await adminApi.insert("intelligence_records", baseRows);
        } else {
          throw colErr;
        }
      }
      setNotice({
        kind: "success",
        text: `Imported ${csvPreview.valid.length} records as unverified drafts (${csvPreview.duplicates.length} duplicates skipped).`,
      });
      setCsvHeaders([]);
      setCsvDataRows([]);
      setCsvMapping({});
      await load();
      setPane("repository");
    } catch (e: any) {
      setNotice({ kind: "error", text: e.message || "Bulk import failed." });
    } finally {
      setBusy(false);
    }
  }

  async function viewVersionHistory(r: RecordRow) {
    setHistoryRecord(r);
    try {
      const rows = await adminApi.table<any>(
        "intelligence_record_versions",
        "select=id,version,change_reason,changed_by,created_at,snapshot&record_id=eq." + r.id + "&order=version.desc&limit=50",
      );
      setVersionHistory(rows || []);
    } catch (error: any) {
      setVersionHistory([]);
      setNotice({ kind: "error", text: error.message || "Record version history could not be loaded." });
    }
  }

  async function changeStatus(r: RecordRow, field: "verification_status" | "publication_status", value: string) {
    setBusy(true);
    try {
      const patch: any = { [field]: value };
      if (field === "verification_status" && ["disputed", "outdated", "rejected", "contradicted"].includes(value) && r.publication_status === "published") {
        patch.publication_status = "review";
      }
      if (field === "verification_status" && value === "verified") {
        const src = sources.find((s) => s.id === r.source_id);
        if (!src || src.access_status !== "approved" || !src.is_active || (!r.evidence_url && !r.source_reference)) {
          throw new Error("An active approved source and evidence URL or reference are required before verification.");
        }
        patch.last_verified_at = new Date().toISOString();
      }
      if (field === "publication_status" && ["approved", "published"].includes(value)) {
        if (r.verification_status !== "verified") {
          throw new Error("Only verified records can be approved or published.");
        }
        const src = sources.find((s) => s.id === r.source_id);
        if (!src || src.access_status !== "approved" || !src.is_active || (!r.evidence_url && !r.source_reference)) {
          throw new Error("Record needs an active approved source and evidence reference before publication.");
        }
        if (value === "published") patch.published_at = new Date().toISOString();
      }
      await adminApi.update("intelligence_records", "id=eq." + r.id, patch);
      setNotice({ kind: "success", text: "Record status updated and logged." });
      await load();
    } catch (e: any) {
      setNotice({ kind: "error", text: e.message || "Status update failed." });
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <div className="py-12 text-center text-muted-foreground">Loading Intelligence Data Management…</div>;

  const sectorSubsectors = subsectors.filter((s) => s.sector_id === record.sector_id && s.is_active);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Database className="h-5 w-5 text-primary" />
            <h2 className="text-xl font-semibold">Intelligence Data Management</h2>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Central Intelligence Database: acquire, classify, validate, verify, approve and publish business intelligence.
          </p>
        </div>
        <Button variant="outline" onClick={() => void load()}>
          <RefreshCw className="mr-2 h-4 w-4" />
          Refresh data
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Central records</p>
            <p className="text-2xl font-semibold">{records.length}</p>
            <small className="text-xs text-muted-foreground">{publishedCount} published</small>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Verification / Review queue</p>
            <p className="text-2xl font-semibold">{reviewCount}</p>
            <small className="text-xs text-muted-foreground">Awaiting reviewer action</small>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Freshness due for review</p>
            <p className="text-2xl font-semibold">{reviewDueCount}</p>
            <small className="text-xs text-muted-foreground">Past scheduled review date</small>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Industries / Subsectors / Sources</p>
            <p className="text-2xl font-semibold">
              {sectors.filter((s) => s.is_active).length} / {subsectors.filter((s) => s.is_active).length} /{" "}
              {sources.filter((s) => s.is_active).length}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-wrap gap-2 border-b pb-3">
        {(
          [
            { id: "repository", label: "Central Database", icon: Database },
            { id: "intake", label: "Acquisition & Bulk Import", icon: UploadCloud },
            { id: "sectors", label: "Classifications", icon: Tags },
            { id: "sources", label: "Sources & Feeds", icon: FileUp },
            { id: "review", label: "Verification Centre", icon: ShieldCheck },
            { id: "entities", label: "Entities & Relationships", icon: Database },
          ] as const
        ).map((t) => {
          const I = t.icon;
          return (
            <Button key={t.id} size="sm" variant={pane === t.id ? "default" : "outline"} onClick={() => setPane(t.id)}>
              <I className="mr-2 h-4 w-4" />
              {t.label}
            </Button>
          );
        })}
      </div>

      {pane === "entities" && <EntityIntelligenceManager setNotice={setNotice} />}

      {pane === "repository" && (
        <Card>
          <CardHeader>
            <CardTitle>Central Intelligence Database</CardTitle>
            <CardDescription>
              Single source of truth. Records remain private drafts until verified and explicitly published.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <div className="relative min-w-[220px] flex-1">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <input
                  className="h-9 w-full rounded border bg-background pl-9 pr-3 text-sm"
                  placeholder="Search records, businesses, locations or references"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <select
                className="h-9 rounded border bg-background px-2 text-sm"
                value={sectorFilter}
                onChange={(e) => setSectorFilter(e.target.value)}
              >
                <option value="all">All sectors</option>
                {sectors.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <select
                className="h-9 rounded border bg-background px-2 text-sm"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="all">All statuses</option>
                <option value="review_due">Review due (freshness)</option>
                {[...publicationStates, ...verificationStates].map((s) => (
                  <option key={s} value={s}>
                    {nice(s)}
                  </option>
                ))}
              </select>
              <Button
                size="sm"
                onClick={() => {
                  resetRecord();
                  setPane("intake");
                }}
              >
                <Plus className="mr-1 h-4 w-4" />
                Add record
              </Button>
            </div>

            <div className="space-y-2">
              {visible.map((r) => (
                <div key={r.id} className="rounded-lg border p-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium">
                        {r.title}{" "}
                        <span className="text-xs font-normal text-muted-foreground">v{r.version || 1}</span>
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {sectorName(r.sector_id)}
                        {subsectorName(r.subsector_id) ? ` / ${subsectorName(r.subsector_id)}` : ""} ·{" "}
                        {nice(r.record_type)} · {[r.geography, r.country].filter(Boolean).join(", ") || "No location"}
                      </p>
                      <p className="mt-1 text-sm">{r.summary || "No summary entered."}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Source: {sourceName(r.source_id)} · Collected {new Date(r.collected_at).toLocaleDateString()}
                        {r.last_verified_at ? ` · Verified ${new Date(r.last_verified_at).toLocaleDateString()}` : ""}
                        {r.next_review_at ? ` · Review by ${new Date(r.next_review_at).toLocaleDateString()}` : ""}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline">{nice(r.verification_status)}</Badge>
                      <Badge>{nice(r.publication_status)}</Badge>
                      <Button size="sm" variant="outline" onClick={() => void viewVersionHistory(r)}>
                        <History className="mr-1 h-3 w-3" />History
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => editRecord(r)}>
                        Edit
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            {historyRecord && (
              <div className="mt-4 rounded-lg border p-3">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div><p className="font-medium">Version history — {historyRecord.title}</p><p className="text-xs text-muted-foreground">Immutable snapshots captured when this record changes.</p></div>
                  <Button size="sm" variant="ghost" onClick={() => { setHistoryRecord(null); setVersionHistory([]); }}>Close</Button>
                </div>
                <div className="space-y-2">
                  {versionHistory.map((item) => (
                    <div key={item.id} className="rounded border p-2 text-sm">
                      <div className="flex flex-wrap justify-between gap-2"><strong>Version {item.version}</strong><span className="text-xs text-muted-foreground">{new Date(item.created_at).toLocaleString()}</span></div>
                      <p className="text-xs text-muted-foreground">{item.change_reason || "Record snapshot"}{item.changed_by ? ` · ${item.changed_by}` : ""}</p>
                      <p className="mt-1 text-xs">{item.snapshot?.verification_status ? `Verification: ${nice(item.snapshot.verification_status)}` : ""}{item.snapshot?.publication_status ? ` · Publication: ${nice(item.snapshot.publication_status)}` : ""}</p>
                    </div>
                  ))}
                  {!versionHistory.length && <p className="text-sm text-muted-foreground">No saved snapshots found for this record.</p>}
                </div>
              </div>
            )}
              {!visible.length && (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  No matching intelligence records yet. Add a record or import a validated CSV dataset.
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {pane === "intake" && (
        <div className="grid gap-4 xl:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>{editingId ? "Update intelligence record" : "Manual / Field Intelligence Entry"}</CardTitle>
              <CardDescription>
                New records enter as unverified drafts. Commercial products reference these records without duplicating data.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form className="space-y-3" onSubmit={saveRecord}>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-sm">
                    Industry / Sector
                    <select
                      required
                      className="mt-1 h-10 w-full rounded border bg-background px-2"
                      value={record.sector_id}
                      onChange={(e) => setRecord((p) => ({ ...p, sector_id: e.target.value, subsector_id: "" }))}
                    >
                      <option value="">Select sector</option>
                      {sectors
                        .filter((s) => s.is_active)
                        .map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                    </select>
                  </label>
                  <label className="block text-sm">
                    Subsector
                    <select
                      className="mt-1 h-10 w-full rounded border bg-background px-2"
                      value={record.subsector_id}
                      onChange={(e) => setRecord((p) => ({ ...p, subsector_id: e.target.value }))}
                    >
                      <option value="">General / No subsector</option>
                      {sectorSubsectors.map((sub) => (
                        <option key={sub.id} value={sub.id}>
                          {sub.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <label className="block text-sm">
                  Record title
                  <input
                    required
                    className="mt-1 h-10 w-full rounded border bg-background px-3"
                    value={record.title}
                    onChange={(e) => setRecord((p) => ({ ...p, title: e.target.value }))}
                    placeholder="e.g. Tema Cold Storage Facility Profile"
                  />
                </label>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-sm">
                    Record type
                    <select
                      className="mt-1 h-10 w-full rounded border bg-background px-2"
                      value={record.record_type}
                      onChange={(e) => setRecord((p) => ({ ...p, record_type: e.target.value }))}
                    >
                      {recordTypes.map((s) => (
                        <option key={s} value={s}>
                          {nice(s)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-sm">
                    Business type
                    <select
                      className="mt-1 h-10 w-full rounded border bg-background px-2"
                      value={record.business_type}
                      onChange={(e) => setRecord((p) => ({ ...p, business_type: e.target.value }))}
                    >
                      <option value="">Not specified</option>
                      {businessTypeOptions.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-sm">
                    Information category
                    <select
                      className="mt-1 h-10 w-full rounded border bg-background px-2"
                      value={record.information_category}
                      onChange={(e) => setRecord((p) => ({ ...p, information_category: e.target.value }))}
                    >
                      <option value="">Not specified</option>
                      {informationCategoryOptions.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-sm">
                    Linked Source
                    <select
                      className="mt-1 h-10 w-full rounded border bg-background px-2"
                      value={record.source_id}
                      onChange={(e) => setRecord((p) => ({ ...p, source_id: e.target.value }))}
                    >
                      <option value="">Not linked yet</option>
                      {sources.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.access_status})
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <label className="block text-sm">
                  Product / service category
                  <input
                    className="mt-1 h-10 w-full rounded border bg-background px-3"
                    value={record.product_category}
                    onChange={(e) => setRecord((p) => ({ ...p, product_category: e.target.value }))}
                    placeholder="e.g. Industrial blast freezers"
                  />
                </label>

                <label className="block text-sm">
                  Short summary
                  <textarea
                    className="mt-1 w-full rounded border bg-background p-2"
                    rows={2}
                    value={record.summary}
                    onChange={(e) => setRecord((p) => ({ ...p, summary: e.target.value }))}
                  />
                </label>

                <label className="block text-sm">
                  Internal research details (JSON or plain text — private)
                  <textarea
                    className="mt-1 w-full rounded border bg-background p-2 font-mono text-xs"
                    rows={4}
                    value={record.details}
                    onChange={(e) => setRecord((p) => ({ ...p, details: e.target.value }))}
                    placeholder='{"capacity":"...","contacts":"..."} or plain research notes'
                  />
                </label>

                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="block text-sm font-medium">Public directory details (JSON or plain text — publishable preview only)</label>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setRecord((p) => ({
                        ...p,
                        record_type: "industry_information",
                        information_category: "Investment & Opportunity Brief",
                        publicDetails: JSON.stringify({
                          profile_type: "african_business_investment_country",
                          continent: "Africa",
                          schema_version: 1,
                          eligibility: {
                            status: "under_assessment",
                            assessment_summary: "",
                            risk_summary: "",
                            assessed_at: "",
                            review_due_at: "",
                            methodology: ""
                          },
                          executive_summary: "",
                          market_context: "",
                          investment_requirements: {
                            registration_authority: "",
                            minimum_capital: "",
                            local_ownership: "",
                            foreign_ownership: "",
                            joint_venture: "",
                            tax_obligations: "",
                            licences_and_permits: "",
                            employment_and_labour: "",
                            immigration_and_work_permits: "",
                            import_export: "",
                            foreign_exchange_and_repatriation: "",
                            environmental_compliance: ""
                          },
                          sectors: [],
                          regulations: [],
                          legal_references: [],
                          registration_procedure: [],
                          government_institutions: [],
                          professional_representatives: [],
                          risks: [],
                          evidence_sources: [],
                          dipa_analysis: {
                            status: "not_run",
                            key_findings: [],
                            facts: [],
                            analytical_conclusions: [],
                            estimates: [],
                            unverified_information: [],
                            limitations: []
                          }
                        }, null, 2)
                      }))}
                    >
                      Use country profile template
                    </Button>
                  </div>
                  <textarea
                    className="w-full rounded border bg-background p-2 font-mono text-xs"
                    rows={12}
                    value={record.publicDetails}
                    onChange={(e) => setRecord((p) => ({ ...p, publicDetails: e.target.value }))}
                  />
                  <p className="text-xs text-muted-foreground">
                    The template uses the existing Intelligence Database record. Keep the record in draft until official sources,
                    legal references and verification details have been checked. Only published records with this exact profile marker
                    appear in the African Business &amp; Investment Intelligence directory.
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-sm">
                    Location / city
                    <input
                      className="mt-1 h-10 w-full rounded border bg-background px-3"
                      value={record.geography}
                      onChange={(e) => setRecord((p) => ({ ...p, geography: e.target.value }))}
                    />
                  </label>
                  <label className="block text-sm">
                    Country
                    <input
                      className="mt-1 h-10 w-full rounded border bg-background px-3"
                      value={record.country}
                      onChange={(e) => setRecord((p) => ({ ...p, country: e.target.value }))}
                    />
                  </label>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-sm">
                    Source reference
                    <input
                      className="mt-1 h-10 w-full rounded border bg-background px-3"
                      value={record.source_reference}
                      onChange={(e) => setRecord((p) => ({ ...p, source_reference: e.target.value }))}
                    />
                  </label>
                  <label className="block text-sm">
                    Evidence URL
                    <input
                      type="url"
                      className="mt-1 h-10 w-full rounded border bg-background px-3"
                      value={record.evidence_url}
                      onChange={(e) => setRecord((p) => ({ ...p, evidence_url: e.target.value }))}
                    />
                  </label>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-sm">
                    Verification status
                    <select
                      className="mt-1 h-10 w-full rounded border bg-background px-2"
                      value={record.verification_status}
                      onChange={(e) => setRecord((p) => ({ ...p, verification_status: e.target.value }))}
                    >
                      {verificationStates.map((s) => (
                        <option key={s} value={s}>
                          {nice(s)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-sm">
                    Publication status
                    <select
                      className="mt-1 h-10 w-full rounded border bg-background px-2"
                      value={record.publication_status}
                      onChange={(e) => setRecord((p) => ({ ...p, publication_status: e.target.value }))}
                    >
                      {publicationStates.map((s) => (
                        <option key={s} value={s}>
                          {nice(s)}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <label className="block text-sm">
                    Verification method
                    <select
                      className="mt-1 h-10 w-full rounded border bg-background px-2"
                      value={record.verification_method}
                      onChange={(e) => setRecord((p) => ({ ...p, verification_method: e.target.value }))}
                    >
                      {verificationMethods.map((m) => (
                        <option key={m} value={m}>
                          {nice(m)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-sm">
                    Reviewer name
                    <input
                      className="mt-1 h-10 w-full rounded border bg-background px-3"
                      value={record.verified_by}
                      onChange={(e) => setRecord((p) => ({ ...p, verified_by: e.target.value }))}
                    />
                  </label>
                  <label className="block text-sm">
                    Next review date
                    <input
                      type="date"
                      className="mt-1 h-10 w-full rounded border bg-background px-3"
                      value={record.next_review_at}
                      onChange={(e) => setRecord((p) => ({ ...p, next_review_at: e.target.value }))}
                    />
                  </label>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button type="submit" disabled={busy}>
                    {busy ? "Saving…" : editingId ? "Update record" : "Save record"}
                  </Button>
                  {editingId && record.publicDetails.includes("african_business_investment_country") && (
                    <Button type="button" variant="outline" disabled={busy} onClick={() => void analyseCurrentRecordWithDipa()}>
                      Analyse country profile with Dipa
                    </Button>
                  )}
                  {editingId && (
                    <Button type="button" variant="outline" onClick={resetRecord}>
                      Cancel edit
                    </Button>
                  )}
                </div>
              </form>
            </CardContent>
          </Card>

          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Bulk Information Upload (CSV / Excel Export)</CardTitle>
                <CardDescription>
                  Upload structured datasets to feed the Central Intelligence Database, map columns, validate duplicates,
                  and publish approved entries to the Information Directory.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="rounded-lg border border-[#e7e0f0] bg-[#f5f1fc] p-3 text-xs text-[#382052]">
                  <p className="font-semibold">Supported CSV Columns</p>
                  <p className="mt-1 font-mono text-[11px] leading-relaxed text-[#5935a8]">
                    title, sector, subsector, record_type, business_type, product_category, information_category,
                    summary, geography, country, source_reference, evidence_url
                  </p>
                </div>
                <label className="flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-[#c9b8ff] bg-[#faf9fd] p-5 text-center transition hover:border-[#7650c8]">
                  <UploadCloud className="mb-2 h-6 w-6 text-[#5935a8]" />
                  <span className="text-sm font-medium text-[#241638]">Choose CSV file to upload</span>
                  <span className="mt-0.5 text-xs text-muted-foreground">Accepted format: .csv (exported from Excel or Sheets)</span>
                  <input
                    type="file"
                    accept=".csv,text/csv"
                    className="sr-only"
                    onChange={(e) => void handleCsvSelected(e.target.files?.[0] || null)}
                  />
                </label>

                {csvHeaders.length > 0 && (
                  <div className="space-y-3 rounded-lg border bg-muted/30 p-3">
                    <b className="text-xs uppercase">Field Mapping ({csvDataRows.length} rows detected)</b>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {TARGET_FIELDS.map((f) => (
                        <label key={f.key} className="text-xs">
                          {f.label}
                          <select
                            className="mt-1 h-8 w-full rounded border bg-background px-2 text-xs"
                            value={csvMapping[f.key] || ""}
                            onChange={(e) => setCsvMapping((m) => ({ ...m, [f.key]: e.target.value }))}
                          >
                            <option value="">— Skip —</option>
                            {csvHeaders.map((h) => (
                              <option key={h} value={h}>
                                {h}
                              </option>
                            ))}
                          </select>
                        </label>
                      ))}
                    </div>

                    <div className="space-y-1 text-xs">
                      <p>
                        <b>Ready to import:</b> {csvPreview.valid.length} · <b>Duplicates skipped:</b>{" "}
                        {csvPreview.duplicates.length} · <b>Validation errors:</b> {csvPreview.errors.length}
                      </p>
                      {csvPreview.errors.slice(0, 5).map((err, i) => (
                        <p key={i} className="flex items-center gap-1 text-red-600">
                          <AlertTriangle size={12} /> {err}
                        </p>
                      ))}
                      {csvPreview.duplicates.slice(0, 3).map((dup, i) => (
                        <p key={i} className="text-amber-700">
                          {dup}
                        </p>
                      ))}
                    </div>

                    <Button onClick={() => void confirmCsvImport()} disabled={busy || !csvPreview.valid.length}>
                      <FileUp className="mr-2 h-4 w-4" /> Confirm Import ({csvPreview.valid.length} drafts)
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {pane === "sectors" && (
        <div className="grid gap-4 xl:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Industries &amp; Sectors</CardTitle>
              <CardDescription>
                Expandable taxonomy across Cold Chain, Construction, Agriculture and any future markets.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {sectors.map((s) => (
                <div key={s.id} className="border-b pb-3">
                  <div className="flex flex-wrap justify-between gap-2">
                    <b>{s.name}</b>
                    <div className="flex items-center gap-2">
                      <Badge variant={s.is_active ? "default" : "outline"}>{s.is_active ? "Active" : "Inactive"}</Badge>
                      <Button size="sm" variant="outline" onClick={() => void updateSector(s, !s.is_active)} disabled={busy}>
                        {s.is_active ? "Deactivate" : "Activate"}
                      </Button>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground">{s.description}</p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {subsectors
                      .filter((sub) => sub.sector_id === s.id)
                      .map((sub) => (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => void updateSubsector(sub, !sub.is_active)}
                          className={`rounded-full border px-2 py-0.5 text-[11px] ${
                            sub.is_active ? "bg-muted" : "opacity-50 line-through"
                          }`}
                          title="Click to toggle active state"
                        >
                          {sub.name}
                        </button>
                      ))}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Add Industry Sector</CardTitle>
              </CardHeader>
              <CardContent>
                <form className="space-y-3" onSubmit={saveSector}>
                  <label className="block text-sm">
                    Sector name
                    <input
                      className="mt-1 h-10 w-full rounded border bg-background px-3"
                      value={sectorForm.name}
                      onChange={(e) => setSectorForm((p) => ({ ...p, name: e.target.value }))}
                      required
                    />
                  </label>
                  <label className="block text-sm">
                    Description
                    <textarea
                      className="mt-1 w-full rounded border bg-background p-2"
                      rows={2}
                      value={sectorForm.description}
                      onChange={(e) => setSectorForm((p) => ({ ...p, description: e.target.value }))}
                    />
                  </label>
                  <Button type="submit" disabled={busy}>
                    <Plus className="mr-2 h-4 w-4" /> Add sector
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Add Subsector</CardTitle>
              </CardHeader>
              <CardContent>
                <form className="space-y-3" onSubmit={saveSubsector}>
                  <label className="block text-sm">
                    Parent sector
                    <select
                      className="mt-1 h-10 w-full rounded border bg-background px-2"
                      value={subsectorForm.sector_id}
                      onChange={(e) => setSubsectorForm((p) => ({ ...p, sector_id: e.target.value }))}
                      required
                    >
                      {sectors.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-sm">
                    Subsector name
                    <input
                      className="mt-1 h-10 w-full rounded border bg-background px-3"
                      value={subsectorForm.name}
                      onChange={(e) => setSubsectorForm((p) => ({ ...p, name: e.target.value }))}
                      required
                    />
                  </label>
                  <Button type="submit" disabled={busy}>
                    <Plus className="mr-2 h-4 w-4" /> Add subsector
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {pane === "sources" && (
        <div className="grid gap-4 xl:grid-cols-2">
          <Card className="xl:col-span-2">
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle>Automated Acquisition Monitor</CardTitle>
                <CardDescription>
                  Scheduled source collection, background jobs, duplicate checks and recovery. Collected records remain unverified drafts.
                </CardDescription>
              </div>
              <Button onClick={() => void runAcquisition()} disabled={runningAcquisition}>
                <RefreshCw className="mr-2 h-4 w-4" />
                {runningAcquisition ? "Starting acquisition..." : "Run acquisition now"}
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-md border p-3">
                  <p className="text-xs text-muted-foreground">Automated sources</p>
                  <p className="text-xl font-semibold">{sources.filter((source) => source.acquisition_enabled).length}</p>
                </div>
                <div className="rounded-md border p-3">
                  <p className="text-xs text-muted-foreground">Queued / running / retrying</p>
                  <p className="text-xl font-semibold">{acquisitionJobs.filter((job) => ["queued", "running", "retry_wait"].includes(job.status)).length}</p>
                </div>
                <div className="rounded-md border p-3">
                  <p className="text-xs text-muted-foreground">Failed jobs</p>
                  <p className="text-xl font-semibold">{acquisitionJobs.filter((job) => job.status === "failed").length}</p>
                </div>
                <div className="rounded-md border p-3">
                  <p className="text-xs text-muted-foreground">Records collected in recent jobs</p>
                  <p className="text-xl font-semibold">{acquisitionJobs.reduce((total, job) => total + Number(job.items_inserted || 0), 0)}</p>
                </div>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium">Recent acquisition jobs</p>
                  <Button size="sm" variant="outline" onClick={() => void load()}>
                    Refresh monitor
                  </Button>
                </div>
                {acquisitionJobs.slice(0, 8).map((job) => (
                  <div key={job.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm">
                    <div className="min-w-0">
                      <p className="font-medium">{sourceName(job.source_id)}</p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(job.created_at).toLocaleString()} · Attempt {job.attempt_count}/{job.max_attempts}
                        {job.items_seen ? " · Seen " + job.items_seen + " · Added " + job.items_inserted + " · Duplicates " + job.items_duplicates : ""}
                      </p>
                      {job.error_message && <p className="mt-1 text-xs text-destructive">{job.error_message}</p>}
                    </div>
                    <Badge variant={job.status === "failed" ? "destructive" : job.status === "succeeded" ? "default" : "outline"}>
                      {nice(job.status)}
                    </Badge>
                  </div>
                ))}
                {!acquisitionJobs.length && (
                  <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">
                    No acquisition jobs yet. Approve a source, configure a permitted feed or API and enable collection.
                  </p>
                )}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Registered Sources &amp; Integration Status</CardTitle>
              <CardDescription>
                Distinguishes registered vs configured vs connected vs verified. Live feeds never auto-verify claims.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {sources.map((s) => (
                <div key={s.id} className="space-y-2 border-b pb-3">
                  <div className="flex flex-wrap justify-between gap-2">
                    <div>
                      <b>{s.name}</b>
                      <p className="text-xs text-muted-foreground">
                        {s.institution || "No institution"} · {nice(s.source_type)} · {nice(s.acquisition_mode)}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <select
                        className="h-8 rounded border bg-background px-2 text-xs"
                        value={s.access_status}
                        onChange={(e) =>
                          void updateSourceField(s, {
                            access_status: e.target.value,
                            is_active: e.target.value !== "inactive",
                            acquisition_enabled: e.target.value === "approved" ? Boolean(s.acquisition_enabled) : false,
                          })
                        }
                      >
                        {["pending", "approved", "restricted", "inactive"].map((v) => (
                          <option key={v} value={v}>
                            Access: {v}
                          </option>
                        ))}
                      </select>
                      <select
                        className="h-8 rounded border bg-background px-2 text-xs"
                        value={s.connection_status || "not_configured"}
                        onChange={(e) => void updateSourceField(s, { connection_status: e.target.value })}
                      >
                        {["not_configured", "configured", "connected", "error"].map((v) => (
                          <option key={v} value={v}>
                            Feed: {nice(v)}
                          </option>
                        ))}
                      </select>
                      <select
                        className="h-8 rounded border bg-background px-2 text-xs"
                        value={s.reliability_rating || "unassessed"}
                        onChange={(e) => void updateSourceField(s, { reliability_rating: e.target.value })}
                      >
                        {["high", "medium", "low", "unassessed"].map((v) => (
                          <option key={v} value={v}>
                            Reliability: {v}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={Boolean(s.acquisition_enabled)}
                        disabled={busy || s.access_status !== "approved" || !s.source_url?.startsWith("https://")}
                        onChange={(e) =>
                          void updateSourceField(s, {
                            acquisition_enabled: e.target.checked,
                            acquisition_mode: e.target.checked ? "api" : s.acquisition_mode,
                          })
                        }
                      />
                      Automated collection
                    </label>
                    <Badge variant="outline">{nice(s.last_acquisition_status || "not_configured")}</Badge>
                    {typeof s.last_acquisition_count === "number" && <span>{s.last_acquisition_count} records in last run</span>}
                    {s.last_acquisition_at && <span>Last run: {new Date(s.last_acquisition_at).toLocaleString()}</span>}
                  </div>
                  {s.last_acquisition_error && <p className="text-xs text-destructive">{s.last_acquisition_error}</p>}
                  {s.contact_reference && <p className="text-xs text-muted-foreground">Contact: {s.contact_reference}</p>}
                  {s.notes && <p className="text-xs text-muted-foreground">{s.notes}</p>}
                </div>
              ))}
              {!sources.length && <p className="text-sm text-muted-foreground">No sources registered yet.</p>}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Register Information Source</CardTitle>
            </CardHeader>
            <CardContent>
              <form className="space-y-3" onSubmit={saveSource}>
                <label className="block text-sm">
                  Source name
                  <input
                    required
                    className="mt-1 h-10 w-full rounded border bg-background px-3"
                    value={sourceForm.name}
                    onChange={(e) => setSourceForm((p) => ({ ...p, name: e.target.value }))}
                  />
                </label>
                <label className="block text-sm">
                  Institution / provider
                  <input
                    className="mt-1 h-10 w-full rounded border bg-background px-3"
                    value={sourceForm.institution}
                    onChange={(e) => setSourceForm((p) => ({ ...p, institution: e.target.value }))}
                  />
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <label className="block text-sm">
                    Source type
                    <select
                      className="mt-1 h-10 w-full rounded border bg-background px-2"
                      value={sourceForm.source_type}
                      onChange={(e) => setSourceForm((p) => ({ ...p, source_type: e.target.value }))}
                    >
                      {["fieldwork", "official", "company_submission", "trade_data", "api", "publication", "internal_research", "other"].map((s) => (
                        <option key={s} value={s}>
                          {nice(s)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-sm">
                    Acquisition mode
                    <select
                      className="mt-1 h-10 w-full rounded border bg-background px-2"
                      value={sourceForm.acquisition_mode}
                      onChange={(e) => setSourceForm((p) => ({ ...p, acquisition_mode: e.target.value }))}
                    >
                      {["manual", "field_collection", "file_import", "business_submission", "api"].map((s) => (
                        <option key={s} value={s}>
                          {nice(s)}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="block text-sm">
                    Reliability assessment
                    <select
                      className="mt-1 h-10 w-full rounded border bg-background px-2"
                      value={sourceForm.reliability_rating}
                      onChange={(e) => setSourceForm((p) => ({ ...p, reliability_rating: e.target.value }))}
                    >
                      {["high", "medium", "low", "unassessed"].map((v) => (
                        <option key={v} value={v}>
                          {nice(v)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-sm">
                    Access status
                    <select
                      className="mt-1 h-10 w-full rounded border bg-background px-2"
                      value={sourceForm.access_status}
                      onChange={(e) => setSourceForm((p) => ({ ...p, access_status: e.target.value }))}
                    >
                      {["pending", "approved", "restricted", "inactive"].map((v) => (
                        <option key={v} value={v}>
                          {nice(v)}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <label className="block text-sm">
                  Contact / reference info
                  <input
                    className="mt-1 h-10 w-full rounded border bg-background px-3"
                    value={sourceForm.contact_reference}
                    onChange={(e) => setSourceForm((p) => ({ ...p, contact_reference: e.target.value }))}
                  />
                </label>
                <label className="block text-sm">
                  Source URL
                  <input
                    type="url"
                    required={sourceForm.acquisition_enabled}
                    className="mt-1 h-10 w-full rounded border bg-background px-3"
                    value={sourceForm.source_url}
                    onChange={(e) => setSourceForm((p) => ({ ...p, source_url: e.target.value }))}
                    placeholder="https://provider.example/feed.xml"
                  />
                </label>
                <div className="space-y-3 rounded-md border p-3">
                  <label className="flex items-start gap-2 text-sm font-medium">
                    <input
                      type="checkbox"
                      className="mt-1"
                      checked={sourceForm.acquisition_enabled}
                      onChange={(e) => setSourceForm((p) => ({ ...p, acquisition_enabled: e.target.checked, acquisition_mode: e.target.checked ? "api" : p.acquisition_mode }))}
                    />
                    Enable scheduled automated collection
                  </label>
                  {sourceForm.acquisition_enabled && (
                    <div className="space-y-3">
                      <p className="text-xs text-muted-foreground">
                        Only enable an API or feed when its provider permits automated access and the intended use is allowed. Source approval is required.
                      </p>
                      <div className="grid gap-2 sm:grid-cols-3">
                        <label className="block text-sm">
                          Connector
                          <select
                            className="mt-1 h-10 w-full rounded border bg-background px-2"
                            value={sourceForm.acquisition_connector}
                            onChange={(e) => setSourceForm((p) => ({ ...p, acquisition_connector: e.target.value }))}
                          >
                            <option value="rss">RSS feed</option>
                            <option value="atom">Atom feed</option>
                            <option value="json_api">JSON API</option>
                          </select>
                        </label>
                        <label className="block text-sm">
                          Refresh interval (minutes)
                          <input
                            type="number"
                            min={15}
                            max={10080}
                            required
                            className="mt-1 h-10 w-full rounded border bg-background px-3"
                            value={sourceForm.acquisition_interval_minutes}
                            onChange={(e) => setSourceForm((p) => ({ ...p, acquisition_interval_minutes: Number(e.target.value) }))}
                          />
                        </label>
                        <label className="block text-sm">
                          Classify under sector
                          <select
                            required
                            className="mt-1 h-10 w-full rounded border bg-background px-2"
                            value={sourceForm.acquisition_sector_id}
                            onChange={(e) => setSourceForm((p) => ({ ...p, acquisition_sector_id: e.target.value }))}
                          >
                            <option value="">Select sector</option>
                            {sectors.filter((sector) => sector.is_active).map((sector) => (
                              <option key={sector.id} value={sector.id}>{sector.name}</option>
                            ))}
                          </select>
                        </label>
                      </div>
                      <label className="block text-sm">
                        Source-specific collection rules (JSON)
                        <textarea
                          className="mt-1 w-full rounded border bg-background p-2 font-mono text-xs"
                          rows={5}
                          value={sourceForm.acquisition_rules_text}
                          onChange={(e) => setSourceForm((p) => ({ ...p, acquisition_rules_text: e.target.value }))}
                        />
                      </label>
                      <p className="text-xs text-muted-foreground">
                        JSON API sources can define items_path, fields, include_keywords, exclude_keywords, allowed_hosts, api_key_env and api_key_header. Keep API keys in Edge Function secrets, never here.
                      </p>
                    </div>
                  )}
                </div>
                <label className="block text-sm">
                  Notes
                  <textarea
                    className="mt-1 w-full rounded border bg-background p-2"
                    rows={2}
                    value={sourceForm.notes}
                    onChange={(e) => setSourceForm((p) => ({ ...p, notes: e.target.value }))}
                  />
                </label>
                <Button type="submit" disabled={busy}>
                  Register source
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {pane === "review" && (
        <div className="grid gap-4 xl:grid-cols-[1.35fr_0.65fr]">
          <Card>
            <CardHeader>
              <CardTitle>Verification &amp; Publication Centre</CardTitle>
              <CardDescription>
                Approve verified records for publication or request corrections. Unverified data cannot be published.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {records
                .filter((r) => r.publication_status !== "archived")
                .map((r) => (
                  <div key={r.id} className="flex flex-wrap items-start justify-between gap-3 border-b pb-3">
                    <div className="min-w-0">
                      <b>{r.title}</b>
                      <p className="text-xs text-muted-foreground">
                        {sectorName(r.sector_id)} · {sourceName(r.source_id)} · v{r.version || 1}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Last verified: {r.last_verified_at ? new Date(r.last_verified_at).toLocaleDateString() : "Not verified"}
                        {r.verified_by ? ` by ${r.verified_by}` : ""}
                      </p>
                      {r.evidence_url && (
                        <a className="text-xs text-primary underline" href={r.evidence_url} target="_blank" rel="noreferrer">
                          Open evidence
                        </a>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <select
                        className="h-9 rounded border bg-background px-2 text-xs"
                        value={r.verification_status}
                        onChange={(e) => void changeStatus(r, "verification_status", e.target.value)}
                      >
                        {verificationStates.map((s) => (
                          <option key={s} value={s}>
                            {nice(s)}
                          </option>
                        ))}
                      </select>
                      <select
                        className="h-9 rounded border bg-background px-2 text-xs"
                        value={r.publication_status}
                        onChange={(e) => void changeStatus(r, "publication_status", e.target.value)}
                      >
                        {publicationStates.map((s) => (
                          <option key={s} value={s}>
                            {nice(s)}
                          </option>
                        ))}
                      </select>
                      <Button size="sm" variant="outline" onClick={() => editRecord(r)}>
                        Inspect
                      </Button>
                    </div>
                  </div>
                ))}
              {!records.length && <p className="py-6 text-sm text-muted-foreground">No records in queue.</p>}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <History className="h-4 w-4" /> Verification History
              </CardTitle>
              <CardDescription>Audit log of recent verification decisions.</CardDescription>
            </CardHeader>
            <CardContent className="max-h-[540px] space-y-2 overflow-auto">
              {verificationLogs.map((l) => (
                <div key={l.id} className="rounded border p-2 text-xs">
                  <div className="font-semibold">
                    {records.find((r) => r.id === l.record_id)?.title || l.record_id.slice(0, 8)}
                  </div>
                  <div className="text-muted-foreground">
                    {l.previous_status ? `${nice(l.previous_status)} → ` : ""}
                    <b>{nice(l.new_status)}</b>
                    {l.verification_method ? ` · ${nice(l.verification_method)}` : ""}
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    {new Date(l.created_at).toLocaleString()}
                    {l.reviewer_name ? ` · ${l.reviewer_name}` : ""}
                  </div>
                </div>
              ))}
              {!verificationLogs.length && (
                <p className="text-xs text-muted-foreground">Verification history will appear as records are reviewed.</p>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
