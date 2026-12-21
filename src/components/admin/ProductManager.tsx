import React, { useCallback, useEffect, useRef, useState } from "react";
import { PackageCheck, RefreshCw, Save, UploadCloud } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { adminApi } from "@/lib/backend";
import { businessTypeOptions, informationCategoryOptions } from "@/components/platform/types";

type Product = {
  id: string;
  intelligence_record_id: string | null;
  title: string;
  slug: string;
  product_type: string;
  description: string;
  scope: string | null;
  sector_id: string | null;
  geography: string | null;
  currency: string;
  price: number;
  pricing_method: string;
  access_duration_days: number | null;
  subscription_interval: string;
  subscription_interval_count: number;
  coverage_start_date: string | null;
  coverage_end_date: string | null;
  record_count: number | null;
  refresh_frequency: string | null;
  methodology: string | null;
  delivery_format: string;
  product_status: string;
  preview_content: Record<string, any>;
  deliverable_content: Record<string, any>;
  published_at: string | null;
};
type RecordItem = {
  id: string;
  title: string;
  sector_id: string;
  verification_status: string;
  publication_status: string;
};
type Sector = { id: string; name: string };
type Subsector = { id: string; sector_id: string; name: string };

const blank = {
  intelligence_record_id: "",
  title: "",
  slug: "",
  product_type: "dataset",
  description: "",
  content_overview: "",
  scope: "",
  sector_id: "",
  subsector_name: "",
  information_category: "",
  business_type: "",
  geography: "",
  currency: "USD",
  price: "",
  pricing_method: "one_time",
  access_duration_days: "",
  subscription_interval: "month",
  subscription_interval_count: "3",
  coverage_start_date: "",
  coverage_end_date: "",
  record_count: "",
  refresh_frequency: "",
  methodology: "",
  delivery_format: "dashboard_and_download",
  product_status: "draft",
  sample_preview: "",
  deliverable_content: "",
};

const slugify = (v: string) =>
  v
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

export default function ProductManager({
  setNotice,
}: {
  setNotice: (n: { kind: "success" | "error" | "info"; text: string }) => void;
}) {
  const noticeRef = useRef(setNotice);
  noticeRef.current = setNotice;

  const [products, setProducts] = useState<Product[]>([]);
  const [records, setRecords] = useState<RecordItem[]>([]);
  const [sectors, setSectors] = useState<Sector[]>([]);
  const [subsectors, setSubsectors] = useState<Subsector[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [p, r, s, sub, ord] = await Promise.all([
        adminApi.table<Product>("information_products", "select=*&order=created_at.desc"),
        adminApi.table<RecordItem>(
          "intelligence_records",
          "select=id,title,sector_id,verification_status,publication_status&order=created_at.desc",
        ),
        adminApi.table<Sector>("intelligence_sectors", "select=id,name&order=name.asc"),
        adminApi.table<Subsector>("intelligence_subsectors", "select=id,sector_id,name&order=name.asc").catch(() => []),
        adminApi.table<any>("information_product_orders", "select=id,product_id,payment_status,amount,currency").catch(() => []),
      ]);
      setProducts(p || []);
      setRecords(r || []);
      setSectors(s || []);
      setSubsectors(sub || []);
      setOrders(ord || []);
    } catch (e: any) {
      noticeRef.current({ kind: "error", text: e.message || "Product catalog failed to load." });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function choose(p: Product) {
    const prev = (p.preview_content && typeof p.preview_content === "object" ? p.preview_content : {}) as Record<
      string,
      any
    >;
    const sampleVal = prev.sample !== undefined ? prev.sample : prev;
    setEditing(p.id);
    setForm({
      intelligence_record_id: p.intelligence_record_id || "",
      title: p.title,
      slug: p.slug,
      product_type: p.product_type,
      description: p.description,
      content_overview: String(prev.overview || p.description || ""),
      scope: String(p.scope || prev.included || ""),
      sector_id: p.sector_id || "",
      subsector_name: String(prev.subsector || ""),
      information_category: String(prev.information_category || ""),
      business_type: String(prev.business_type || ""),
      geography: p.geography || "",
      currency: p.currency || "USD",
      price: String(p.price),
      pricing_method: p.pricing_method,
      access_duration_days: p.access_duration_days == null ? "" : String(p.access_duration_days),
      subscription_interval: p.subscription_interval || "month",
      subscription_interval_count: String(p.subscription_interval_count || 3),
      coverage_start_date: p.coverage_start_date || "",
      coverage_end_date: p.coverage_end_date || "",
      record_count: p.record_count == null ? "" : String(p.record_count),
      refresh_frequency: p.refresh_frequency || "",
      methodology: p.methodology || "",
      delivery_format: p.delivery_format,
      product_status: p.product_status,
      sample_preview: sampleVal && Object.keys(sampleVal).length ? JSON.stringify(sampleVal, null, 2) : "",
      deliverable_content: JSON.stringify(p.deliverable_content || {}, null, 2),
    });
  }

  function onPricingMethodChange(method: string) {
    setForm((p) => ({
      ...p,
      pricing_method: method,
      // Default to genuine quarterly recurring billing; the billing portal manages renewal/cancellation.
      access_duration_days: method === "subscription" ? p.access_duration_days || "90" : method === "one_time" ? "" : p.access_duration_days,
      subscription_interval: method === "subscription" ? p.subscription_interval || "month" : p.subscription_interval,
      subscription_interval_count: method === "subscription" ? p.subscription_interval_count || "3" : p.subscription_interval_count,
    }));
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title.trim() || !form.description.trim() || !form.sector_id) {
      setNotice({ kind: "error", text: "Enter a product title and description and select its sector." });
      return;
    }
    const linkedRecord = form.intelligence_record_id
      ? records.find((x) => x.id === form.intelligence_record_id)
      : null;

    if (form.product_status === "published" && form.intelligence_record_id) {
      if (
        !linkedRecord ||
        linkedRecord.verification_status !== "verified" ||
        !["approved", "published"].includes(linkedRecord.publication_status)
      ) {
        setNotice({
          kind: "error",
          text: "A product linked to a central record can only be published when that record is verified and approved/published.",
        });
        return;
      }
    }

    let sampleObj: unknown = {};
    if (form.sample_preview.trim()) {
      try {
        sampleObj = JSON.parse(form.sample_preview);
      } catch {
        sampleObj = { excerpt: form.sample_preview.trim() };
      }
    }

    let deliverable: Record<string, unknown> = {};
    if (form.deliverable_content.trim()) {
      try {
        deliverable = JSON.parse(form.deliverable_content);
      } catch {
        deliverable = { content: form.deliverable_content.trim() };
      }
    }

    setBusy(true);
    try {
      const priceVal = Number(form.price || 0);
      if (priceVal < 0 || !Number.isFinite(priceVal)) {
        throw new Error("Enter a valid non-negative USD price.");
      }
      if (form.pricing_method === "subscription") {
        const intervalCount = Number(form.subscription_interval_count);
        if (!["week","month","year"].includes(form.subscription_interval) || !Number.isInteger(intervalCount) || intervalCount < 1 || intervalCount > 12) {
          throw new Error("Choose a valid recurring billing interval and interval count (1–12).");
        }
      }
      if (form.record_count && (!Number.isInteger(Number(form.record_count)) || Number(form.record_count) < 0)) {
        throw new Error("Record count must be a non-negative whole number.");
      }
      if (form.coverage_start_date && form.coverage_end_date && form.coverage_start_date > form.coverage_end_date) {
        throw new Error("Coverage end date must be on or after the coverage start date.");
      }

      // Store overview, scope summary, and classification tags in preview_content so it is compatible with 0007 schema
      const previewPayload: Record<string, unknown> = {
        overview: form.content_overview.trim() || form.description.trim(),
        included: form.scope.trim() || null,
        subsector: form.subsector_name.trim() || null,
        information_category: form.information_category || null,
        business_type: form.business_type || null,
        coverage_start_date: form.coverage_start_date || null,
        coverage_end_date: form.coverage_end_date || null,
        record_count: form.record_count ? Number(form.record_count) : null,
        refresh_frequency: form.refresh_frequency.trim() || null,
        methodology: form.methodology.trim() || null,
        last_verified_at: form.product_status === "published" ? new Date().toISOString() : null,
        sample: sampleObj,
      };

      const durationDays =
        form.pricing_method === "subscription"
          ? Number(form.access_duration_days || 90)
          : form.access_duration_days
            ? Number(form.access_duration_days)
            : null;

      // Uses only guaranteed base columns from 0007 / 202612100002+0003
      const values = {
        intelligence_record_id: form.intelligence_record_id || null,
        title: form.title.trim(),
        slug: slugify(form.slug || form.title),
        product_type: form.product_type,
        description: form.description.trim(),
        scope: form.scope.trim() || null,
        sector_id: form.sector_id,
        geography: form.geography.trim() || null,
        currency: (form.currency || "USD").trim().toUpperCase(),
        price: priceVal,
        pricing_method: form.pricing_method,
        access_duration_days: durationDays,
        subscription_interval: form.subscription_interval,
        subscription_interval_count: form.pricing_method === "subscription" ? Number(form.subscription_interval_count || 3) : 3,
        coverage_start_date: form.coverage_start_date || null,
        coverage_end_date: form.coverage_end_date || null,
        record_count: form.record_count ? Number(form.record_count) : null,
        refresh_frequency: form.refresh_frequency.trim() || null,
        methodology: form.methodology.trim() || null,
        delivery_format: form.delivery_format,
        product_status: form.product_status,
        preview_content: previewPayload,
        deliverable_content: deliverable,
        published_at: form.product_status === "published" ? new Date().toISOString() : null,
      };

      if (editing) await adminApi.update("information_products", "id=eq." + editing, values);
      else await adminApi.insert("information_products", values);
      setNotice({ kind: "success", text: editing ? "Information product updated." : "Information product created." });
      setForm(blank);
      setEditing(null);
      await load();
    } catch (e: any) {
      setNotice({ kind: "error", text: e.message || "Could not save product." });
    } finally {
      setBusy(false);
    }
  }

  async function handleDeliverableFile(file: File | null) {
    if (!file) return;
    const text = await file.text();
    if (file.name.toLowerCase().endsWith(".json")) {
      try {
        const parsed = JSON.parse(text);
        setForm((p) => ({ ...p, deliverable_content: JSON.stringify(parsed, null, 2) }));
        setNotice({ kind: "success", text: `Loaded JSON deliverable from ${file.name}.` });
        return;
      } catch {
        // Fall through to plain text wrapping if JSON is malformed
      }
    }
    if (file.name.toLowerCase().endsWith(".csv")) {
      const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
      if (lines.length >= 2) {
        const splitCsv = (line: string) =>
          line.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map((c) => c.trim().replace(/^"|"$/g, ""));
        const headers = splitCsv(lines[0]);
        const rows = lines.slice(1).map((line) => {
          const vals = splitCsv(line);
          return Object.fromEntries(headers.map((h, idx) => [h || `column_${idx + 1}`, vals[idx] || ""]));
        });
        setForm((p) => ({ ...p, deliverable_content: JSON.stringify({ records: rows }, null, 2) }));
        setNotice({ kind: "success", text: `Uploaded ${rows.length} records from ${file.name}.` });
        return;
      }
    }
    setForm((p) => ({
      ...p,
      deliverable_content: JSON.stringify({ title: file.name, content: text.trim() }, null, 2),
    }));
    setNotice({ kind: "success", text: `Uploaded content from ${file.name}.` });
  }

  const sectorSubsectors = subsectors.filter((s) => s.sector_id === form.sector_id);
  const paidSalesFor = (productId: string) =>
    orders.filter((o) => o.product_id === productId && o.payment_status === "paid").length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <PackageCheck className="h-5 w-5 text-primary" />
            <h2 className="text-xl font-semibold">Commercial Information Products</h2>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Configure product descriptions, content overviews, USD pricing, purchase types (one-time or quarterly
            sector subscriptions), sector classifications, access permissions and publication status.
          </p>
        </div>
        <Button variant="outline" onClick={() => void load()}>
          <RefreshCw className="mr-2 h-4 w-4" />
          Refresh catalog
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Catalog products</p>
            <p className="text-2xl font-semibold">{products.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Published in Directory</p>
            <p className="text-2xl font-semibold">{products.filter((p) => p.product_status === "published").length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Confirmed paid orders</p>
            <p className="text-2xl font-semibold">{orders.filter((o) => o.payment_status === "paid").length}</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{editing ? "Edit information product" : "Create information product"}</CardTitle>
            <CardDescription>
              Only published products appear in the Information Directory. Paid deliverable content is never exposed
              until Stripe confirms payment.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-3" onSubmit={save}>
              <label className="block text-sm">
                Product title
                <input
                  required
                  className="mt-1 h-10 w-full rounded border bg-background px-3"
                  value={form.title}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, title: e.target.value, slug: p.slug || slugify(e.target.value) }))
                  }
                />
              </label>

              <label className="block text-sm">
                Product slug
                <input
                  required
                  className="mt-1 h-10 w-full rounded border bg-background px-3"
                  value={form.slug}
                  onChange={(e) => setForm((p) => ({ ...p, slug: slugify(e.target.value) }))}
                />
              </label>

              <label className="block text-sm">
                Public description
                <textarea
                  required
                  rows={2}
                  className="mt-1 w-full rounded border bg-background p-2"
                  value={form.description}
                  onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                />
              </label>

              <label className="block text-sm">
                Content overview (shown in Information Directory without exposing paid data)
                <textarea
                  rows={2}
                  className="mt-1 w-full rounded border bg-background p-2"
                  value={form.content_overview}
                  onChange={(e) => setForm((p) => ({ ...p, content_overview: e.target.value }))}
                  placeholder="Concise summary of what the information covers"
                />
              </label>

              <label className="block text-sm">
                Scope &amp; what customer receives
                <textarea
                  rows={2}
                  className="mt-1 w-full rounded border bg-background p-2"
                  value={form.scope}
                  onChange={(e) => setForm((p) => ({ ...p, scope: e.target.value }))}
                  placeholder="e.g. 85 verified exporters with contacts, capacities and certification status"
                />
              </label>

              <div className="grid gap-2 sm:grid-cols-2">
                <label className="block text-sm">
                  Product format
                  <select
                    className="mt-1 h-10 w-full rounded border bg-background px-2"
                    value={form.product_type}
                    onChange={(e) => setForm((p) => ({ ...p, product_type: e.target.value }))}
                  >
                    <option value="dataset">Structured Dataset</option>
                    <option value="directory">Verified Directory</option>
                    <option value="report">Industry Report</option>
                    <option value="market_brief">Market Brief</option>
                    <option value="subscription">Quarterly Sector Subscription</option>
                    <option value="country_profile">Country Investment Profile</option>
                    <option value="sector_report">Sector-Specific Analysis Report</option>
                    <option value="industry_analysis">Industry &amp; Opportunity Gap Report</option>
                    <option value="regulatory_update">Regulatory &amp; Incentive Updates</option>
                  </select>
                </label>

                <label className="block text-sm">
                  Sector classification
                  <select
                    required
                    className="mt-1 h-10 w-full rounded border bg-background px-2"
                    value={form.sector_id}
                    onChange={(e) => setForm((p) => ({ ...p, sector_id: e.target.value, subsector_name: "" }))}
                  >
                    <option value="">Select sector</option>
                    {sectors.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                <label className="block text-sm">
                  Subsector / Niche (optional)
                  <input
                    list="product-subsector-list"
                    className="mt-1 h-10 w-full rounded border bg-background px-3"
                    value={form.subsector_name}
                    onChange={(e) => setForm((p) => ({ ...p, subsector_name: e.target.value }))}
                    placeholder="e.g. Cold Storage & Warehousing"
                  />
                  <datalist id="product-subsector-list">
                    {sectorSubsectors.map((s) => (
                      <option key={s.id} value={s.name} />
                    ))}
                  </datalist>
                </label>

                <label className="block text-sm">
                  Information category
                  <select
                    className="mt-1 h-10 w-full rounded border bg-background px-2"
                    value={form.information_category}
                    onChange={(e) => setForm((p) => ({ ...p, information_category: e.target.value }))}
                  >
                    <option value="">Not specified</option>
                    {informationCategoryOptions.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                <label className="block text-sm">
                  Business type focus
                  <select
                    className="mt-1 h-10 w-full rounded border bg-background px-2"
                    value={form.business_type}
                    onChange={(e) => setForm((p) => ({ ...p, business_type: e.target.value }))}
                  >
                    <option value="">Not specified</option>
                    {businessTypeOptions.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-sm">
                  Linked central record (optional)
                  <select
                    className="mt-1 h-10 w-full rounded border bg-background px-2"
                    value={form.intelligence_record_id}
                    onChange={(e) => setForm((p) => ({ ...p, intelligence_record_id: e.target.value }))}
                  >
                    <option value="">Standalone compiled product</option>
                    {records.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.title} · {r.verification_status} · {r.publication_status}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block text-sm">
                Geographic coverage
                <input
                  className="mt-1 h-10 w-full rounded border bg-background px-3"
                  value={form.geography}
                  onChange={(e) => setForm((p) => ({ ...p, geography: e.target.value }))}
                  placeholder="e.g. Ghana & West Africa"
                />
              </label>

              <div className="grid gap-2 sm:grid-cols-3">
                <label className="block text-sm">
                  Coverage start date
                  <input type="date" className="mt-1 h-10 w-full rounded border bg-background px-3" value={form.coverage_start_date} onChange={(e) => setForm((p) => ({ ...p, coverage_start_date: e.target.value }))} />
                </label>
                <label className="block text-sm">
                  Coverage end date
                  <input type="date" className="mt-1 h-10 w-full rounded border bg-background px-3" value={form.coverage_end_date} onChange={(e) => setForm((p) => ({ ...p, coverage_end_date: e.target.value }))} />
                </label>
                <label className="block text-sm">
                  Number of records
                  <input type="number" min="0" step="1" className="mt-1 h-10 w-full rounded border bg-background px-3" value={form.record_count} onChange={(e) => setForm((p) => ({ ...p, record_count: e.target.value }))} placeholder="e.g. 450" />
                </label>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <label className="block text-sm">
                  Refresh / update frequency
                  <input className="mt-1 h-10 w-full rounded border bg-background px-3" value={form.refresh_frequency} onChange={(e) => setForm((p) => ({ ...p, refresh_frequency: e.target.value }))} placeholder="e.g. Monthly, quarterly, annual" />
                </label>
                <label className="block text-sm">
                  Methodology / data notes
                  <input className="mt-1 h-10 w-full rounded border bg-background px-3" value={form.methodology} onChange={(e) => setForm((p) => ({ ...p, methodology: e.target.value }))} placeholder="e.g. Official registry and field verification" />
                </label>
              </div>

              <div className="grid gap-2 sm:grid-cols-3">
                <label className="block text-sm">
                  Purchase type
                  <select
                    className="mt-1 h-10 w-full rounded border bg-background px-2"
                    value={form.pricing_method}
                    onChange={(e) => onPricingMethodChange(e.target.value)}
                  >
                    <option value="one_time">One-time purchase</option>
                    <option value="subscription">Recurring sector subscription</option>
                    <option value="quote">Quotation / Service Request</option>
                  </select>
                </label>
                <label className="block text-sm">
                  Price (USD)
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className="mt-1 h-10 w-full rounded border bg-background px-3"
                    value={form.price}
                    onChange={(e) => setForm((p) => ({ ...p, price: e.target.value }))}
                  />
                </label>
                <label className="block text-sm">
                  Currency
                  <input
                    maxLength={3}
                    className="mt-1 h-10 w-full rounded border bg-background px-3"
                    value={form.currency}
                    onChange={(e) => setForm((p) => ({ ...p, currency: e.target.value.toUpperCase() }))}
                  />
                </label>
              </div>

              {form.pricing_method === "subscription" && (
                <div className="grid gap-2 rounded-lg border p-3 sm:grid-cols-2">
                  <label className="block text-sm">
                    Billing interval
                    <select className="mt-1 h-10 w-full rounded border bg-background px-2" value={form.subscription_interval} onChange={(e) => setForm((p) => ({ ...p, subscription_interval: e.target.value }))}>
                      <option value="week">Weekly</option>
                      <option value="month">Monthly</option>
                      <option value="year">Yearly</option>
                    </select>
                  </label>
                  <label className="block text-sm">
                    Repeat interval count
                    <input type="number" min="1" max="12" step="1" required className="mt-1 h-10 w-full rounded border bg-background px-3" value={form.subscription_interval_count} onChange={(e) => setForm((p) => ({ ...p, subscription_interval_count: e.target.value }))} />
                  </label>
                  <p className="text-xs text-muted-foreground sm:col-span-2">
                    Stripe charges again automatically at this interval. Customers can manage or cancel renewals through the billing portal.
                  </p>
                </div>
              )}

              <div className="grid gap-2 sm:grid-cols-2">
                <label className="block text-sm">
                  Access permissions
                  <select
                    className="mt-1 h-10 w-full rounded border bg-background px-2"
                    value={form.delivery_format}
                    onChange={(e) => setForm((p) => ({ ...p, delivery_format: e.target.value }))}
                  >
                    <option value="dashboard">Customer Dashboard View Only</option>
                    <option value="download">Customer File Download (after payment)</option>
                    <option value="dashboard_and_download">Customer Dashboard View &amp; File Download</option>
                  </select>
                </label>
                <label className="block text-sm">
                  {form.pricing_method === "subscription" ? "Fallback access duration (days)" : "Entitlement duration (days)"}
                  <input
                    type="number"
                    min="1"
                    className="mt-1 h-10 w-full rounded border bg-background px-3"
                    value={form.access_duration_days}
                    onChange={(e) => setForm((p) => ({ ...p, access_duration_days: e.target.value }))}
                    placeholder={form.pricing_method === "subscription" ? "Only used if Stripe period is unavailable" : "Unlimited"}
                  />
                  {form.pricing_method === "subscription" && (
                    <small className="mt-1 block text-muted-foreground">
                      Normal subscription access follows Stripe's current paid billing period. This is only a fallback value.
                    </small>
                  )}
                </label>
              </div>

              <label className="block text-sm">
                Public sample preview (JSON or excerpt text)
                <textarea
                  rows={3}
                  className="mt-1 w-full rounded border bg-background p-2 font-mono text-xs"
                  value={form.sample_preview}
                  onChange={(e) => setForm((p) => ({ ...p, sample_preview: e.target.value }))}
                  placeholder='{"sample":"Preview excerpt without paid records"}'
                />
              </label>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-medium">
                    Paid customer deliverable (JSON or text — unlocked in Customer Dashboard after Stripe payment)
                  </span>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#d8ccf2] bg-[#f5f1fc] px-2.5 py-1 text-xs font-semibold text-[#5935a8] hover:bg-[#ebe3fb]">
                    <UploadCloud size={14} /> Upload CSV / JSON / TXT
                    <input
                      type="file"
                      accept=".csv,.json,.txt,text/csv,application/json,text/plain"
                      className="sr-only"
                      onChange={(e) => void handleDeliverableFile(e.target.files?.[0] || null)}
                    />
                  </label>
                </div>
                <textarea
                  rows={5}
                  className="w-full rounded border bg-background p-2 font-mono text-xs"
                  value={form.deliverable_content}
                  onChange={(e) => setForm((p) => ({ ...p, deliverable_content: e.target.value }))}
                  placeholder='{"records":[{"company":"...","country":"...","contact":"..."}]} or upload a CSV / JSON / TXT file above'
                />
              </div>

              <label className="block text-sm">
                Publication status
                <select
                  className="mt-1 h-10 w-full rounded border bg-background px-2"
                  value={form.product_status}
                  onChange={(e) => setForm((p) => ({ ...p, product_status: e.target.value }))}
                >
                  {["draft", "review", "published", "unavailable", "archived"].map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>

              <div className="flex gap-2">
                <Button type="submit" disabled={busy}>
                  {busy ? <RefreshCw className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                  {busy ? "Saving…" : editing ? "Update product" : "Save product"}
                </Button>
                {editing && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setEditing(null);
                      setForm(blank);
                    }}
                  >
                    Cancel
                  </Button>
                )}
              </div>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Catalog Inventory</CardTitle>
            <CardDescription>Configured commercial products with USD pricing, type, permissions and sales.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {loading ? (
              <p>Loading products…</p>
            ) : (
              products.map((p) => (
                <div key={p.id} className="rounded-lg border p-3">
                  <div className="flex flex-wrap justify-between gap-2">
                    <div>
                      <b>{p.title}</b>
                      <p className="text-sm text-muted-foreground">
                        {p.currency} {Number(p.price).toFixed(2)} ·{" "}
                        {p.pricing_method === "subscription"
                          ? `Recurring every ${p.subscription_interval_count || 3} ${p.subscription_interval || "month"}(s)`
                          : p.pricing_method.replaceAll("_", " ")}{" "}
                        · {paidSalesFor(p.id)} paid order(s)
                      </p>
                      <p className="text-sm">{p.description}</p>
                      <small>
                        {p.geography || "Coverage not set"} · {p.record_count == null ? "Record count not stated" : Number(p.record_count).toLocaleString() + " records"} · {p.delivery_format.replaceAll("_", " ")}
                      </small>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge>{p.product_status}</Badge>
                      <Button size="sm" variant="outline" onClick={() => choose(p)}>
                        Edit
                      </Button>
                    </div>
                  </div>
                </div>
              ))
            )}
            {!products.length && !loading && (
              <p className="py-6 text-sm text-muted-foreground">
                No products configured yet. Create and publish products here to display them in the Information Directory.
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
