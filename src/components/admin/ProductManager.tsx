import React, { useCallback, useEffect, useRef, useState } from "react";
import { PackageCheck, RefreshCw, Save } from "lucide-react";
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
  subsector_id?: string | null;
  information_category?: string | null;
  business_type?: string | null;
  product_category?: string | null;
  geography: string | null;
  currency: string;
  price: number;
  pricing_method: string;
  access_duration_days: number | null;
  delivery_format: string;
  product_status: string;
  preview_content: Record<string, unknown>;
  deliverable_content: Record<string, unknown>;
  last_verified_at?: string | null;
  published_at: string | null;
};
type RecordItem = {
  id: string;
  title: string;
  sector_id: string;
  subsector_id?: string | null;
  verification_status: string;
  publication_status: string;
  last_verified_at?: string | null;
};
type Sector = { id: string; name: string };
type Subsector = { id: string; sector_id: string; name: string };

const blank = {
  intelligence_record_id: "",
  title: "",
  slug: "",
  product_type: "dataset",
  description: "",
  scope: "",
  sector_id: "",
  subsector_id: "",
  information_category: "",
  business_type: "",
  product_category: "",
  geography: "",
  currency: "GHS",
  price: "",
  pricing_method: "one_time",
  access_duration_days: "",
  delivery_format: "dashboard",
  product_status: "draft",
  preview_content: "",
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
          "select=id,title,sector_id,subsector_id,verification_status,publication_status,last_verified_at&order=created_at.desc",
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
    setEditing(p.id);
    setForm({
      intelligence_record_id: p.intelligence_record_id || "",
      title: p.title,
      slug: p.slug,
      product_type: p.product_type,
      description: p.description,
      scope: p.scope || "",
      sector_id: p.sector_id || "",
      subsector_id: p.subsector_id || "",
      information_category: p.information_category || "",
      business_type: p.business_type || "",
      product_category: p.product_category || "",
      geography: p.geography || "",
      currency: p.currency,
      price: String(p.price),
      pricing_method: p.pricing_method,
      access_duration_days: p.access_duration_days == null ? "" : String(p.access_duration_days),
      delivery_format: p.delivery_format,
      product_status: p.product_status,
      preview_content: JSON.stringify(p.preview_content || {}, null, 2),
      deliverable_content: JSON.stringify(p.deliverable_content || {}, null, 2),
    });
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

    let preview: Record<string, unknown> = {};
    let deliverable: Record<string, unknown> = {};
    try {
      preview = form.preview_content.trim() ? JSON.parse(form.preview_content) : {};
      deliverable = form.deliverable_content.trim() ? JSON.parse(form.deliverable_content) : {};
    } catch {
      setNotice({ kind: "error", text: "Preview and customer deliverable must be valid JSON." });
      return;
    }

    setBusy(true);
    try {
      const priceVal = Number(form.price || 0);
      if (priceVal < 0 || !Number.isFinite(priceVal)) {
        throw new Error("Enter a valid non-negative price.");
      }
      const values = {
        intelligence_record_id: form.intelligence_record_id || null,
        title: form.title.trim(),
        slug: slugify(form.slug || form.title),
        product_type: form.product_type,
        description: form.description.trim(),
        scope: form.scope.trim() || null,
        sector_id: form.sector_id,
        subsector_id: form.subsector_id || null,
        information_category: form.information_category || null,
        business_type: form.business_type || null,
        product_category: form.product_category || null,
        geography: form.geography.trim() || null,
        currency: form.currency.trim().toUpperCase(),
        price: priceVal,
        pricing_method: form.pricing_method,
        access_duration_days: form.access_duration_days ? Number(form.access_duration_days) : null,
        delivery_format: form.delivery_format,
        product_status: form.product_status,
        preview_content: preview,
        deliverable_content: deliverable,
        last_verified_at: linkedRecord?.last_verified_at || (form.product_status === "published" ? new Date().toISOString() : null),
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
            Package verified central intelligence into customer-facing products for the Information Directory.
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
            <p className="text-sm text-muted-foreground">Confirmed product sales</p>
            <p className="text-2xl font-semibold">{orders.filter((o) => o.payment_status === "paid").length}</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{editing ? "Edit information product" : "Create information product"}</CardTitle>
            <CardDescription>
              Products reference existing verified records. Linked products cannot publish unless their record is verified.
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
                  onChange={(e) => setForm((p) => ({ ...p, title: e.target.value, slug: p.slug || slugify(e.target.value) }))}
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
                Description
                <textarea
                  required
                  rows={3}
                  className="mt-1 w-full rounded border bg-background p-2"
                  value={form.description}
                  onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                />
              </label>
              <label className="block text-sm">
                Scope / What customer receives
                <textarea
                  rows={2}
                  className="mt-1 w-full rounded border bg-background p-2"
                  value={form.scope}
                  onChange={(e) => setForm((p) => ({ ...p, scope: e.target.value }))}
                />
              </label>

              <div className="grid gap-2 sm:grid-cols-2">
                <label className="block text-sm">
                  Product type
                  <select
                    className="mt-1 h-10 w-full rounded border bg-background px-2"
                    value={form.product_type}
                    onChange={(e) => setForm((p) => ({ ...p, product_type: e.target.value }))}
                  >
                    {["dataset", "directory", "report", "market_brief", "subscription"].map((v) => (
                      <option key={v} value={v}>
                        {v.replaceAll("_", " ")}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-sm">
                  Industry / Sector
                  <select
                    required
                    className="mt-1 h-10 w-full rounded border bg-background px-2"
                    value={form.sector_id}
                    onChange={(e) => setForm((p) => ({ ...p, sector_id: e.target.value, subsector_id: "" }))}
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
                  Subsector
                  <select
                    className="mt-1 h-10 w-full rounded border bg-background px-2"
                    value={form.subsector_id}
                    onChange={(e) => setForm((p) => ({ ...p, subsector_id: e.target.value }))}
                  >
                    <option value="">All / none</option>
                    {sectorSubsectors.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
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
                  Linked central record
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
                />
              </label>

              <div className="grid gap-2 sm:grid-cols-3">
                <label className="block text-sm">
                  Price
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
                    onChange={(e) => setForm((p) => ({ ...p, currency: e.target.value }))}
                  />
                </label>
                <label className="block text-sm">
                  Pricing method
                  <select
                    className="mt-1 h-10 w-full rounded border bg-background px-2"
                    value={form.pricing_method}
                    onChange={(e) => setForm((p) => ({ ...p, pricing_method: e.target.value }))}
                  >
                    {["one_time", "subscription", "quote"].map((v) => (
                      <option key={v} value={v}>
                        {v.replaceAll("_", " ")}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                <label className="block text-sm">
                  Access duration days (optional)
                  <input
                    type="number"
                    min="1"
                    className="mt-1 h-10 w-full rounded border bg-background px-3"
                    value={form.access_duration_days}
                    onChange={(e) => setForm((p) => ({ ...p, access_duration_days: e.target.value }))}
                  />
                </label>
                <label className="block text-sm">
                  Delivery format
                  <select
                    className="mt-1 h-10 w-full rounded border bg-background px-2"
                    value={form.delivery_format}
                    onChange={(e) => setForm((p) => ({ ...p, delivery_format: e.target.value }))}
                  >
                    {["dashboard", "download", "dashboard_and_download"].map((v) => (
                      <option key={v} value={v}>
                        {v.replaceAll("_", " ")}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block text-sm">
                Public sample preview (JSON)
                <textarea
                  rows={3}
                  className="mt-1 w-full rounded border bg-background p-2 font-mono text-xs"
                  value={form.preview_content}
                  onChange={(e) => setForm((p) => ({ ...p, preview_content: e.target.value }))}
                  placeholder='{"sample":"Public preview excerpt"}'
                />
              </label>

              <label className="block text-sm">
                Paid customer deliverable (JSON — private, entitlement-gated)
                <textarea
                  rows={5}
                  className="mt-1 w-full rounded border bg-background p-2 font-mono text-xs"
                  value={form.deliverable_content}
                  onChange={(e) => setForm((p) => ({ ...p, deliverable_content: e.target.value }))}
                  placeholder='{"records":[{"company":"...","country":"..."}]}'
                />
              </label>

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
            <CardDescription>Actual stored commercial products with pricing and confirmed purchase counts.</CardDescription>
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
                        {p.product_type.replaceAll("_", " ")} · {p.currency} {Number(p.price).toFixed(2)} ·{" "}
                        {p.pricing_method.replaceAll("_", " ")} · {paidSalesFor(p.id)} paid order(s)
                      </p>
                      <p className="text-sm">{p.description}</p>
                      <small>
                        {p.geography || "Coverage not set"} · {p.delivery_format.replaceAll("_", " ")}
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
                No products in catalog yet. Create products from verified intelligence records.
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
