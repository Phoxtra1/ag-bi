import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeftRight, Plus, RefreshCw, Save, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { adminApi } from "@/lib/backend";
import { MATERIAL_CATEGORIES, MATCH_ROLE_OPTIONS, niceLabel } from "@/components/platform/types";

const TRADE_ROLES = new Set(["supplier", "manufacturer", "producer", "exporter", "importer", "buyer"]);

const blankEntity = {
  title: "",
  record_type: "supplier",
  sector_id: "",
  source_id: "",
  material_category: "General Industrial Materials",
  materials_text: "",
  supply_direction: "supplies",
  country: "",
  geography: "",
  capacity_note: "",
  moq_note: "",
  certifications_text: "",
  summary: "",
  source_reference: "",
  evidence_url: "",
  verification_status: "unverified",
  publication_status: "draft",
};

const parseTags = (text: string) =>
  Array.from(
    new Set(
      text
        .split(/[,;\n]/)
        .map((s) => s.trim())
        .filter(Boolean),
    ),
  );

export default function TradeMatchManager({
  setNotice,
}: {
  setNotice: (n: { kind: "success" | "error" | "info"; text: string }) => void;
}) {
  const noticeRef = useRef(setNotice);
  noticeRef.current = setNotice;

  const [records, setRecords] = useState<any[]>([]);
  const [sectors, setSectors] = useState<any[]>([]);
  const [sources, setSources] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [roleFilter, setRoleFilter] = useState("all");
  const [materialFilter, setMaterialFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [form, setForm] = useState(blankEntity);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [recs, secs, srcs] = await Promise.all([
        adminApi.table<any>("intelligence_records", "select=*&order=updated_at.desc&limit=500").catch(() => []),
        adminApi.table<any>("intelligence_sectors", "select=id,name&order=display_order.asc").catch(() => []),
        adminApi
          .table<any>("intelligence_sources", "select=id,name,access_status,is_active&order=name.asc")
          .catch(() => []),
      ]);
      setRecords(recs || []);
      setSectors(secs || []);
      setSources(srcs || []);
      if (secs?.[0]) {
        setForm((p) => (p.sector_id ? p : { ...p, sector_id: secs[0].id }));
      }
    } catch (err: any) {
      noticeRef.current({ kind: "error", text: err?.message || "Could not load Trade & Material Match entities." });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const tradeRecords = useMemo(
    () =>
      records.filter(
        (r) =>
          TRADE_ROLES.has(String(r.record_type || "").toLowerCase()) ||
          r.material_category ||
          (Array.isArray(r.materials) && r.materials.length > 0),
      ),
    [records],
  );

  const visibleRecords = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tradeRecords.filter((r) => {
      if (roleFilter !== "all" && r.record_type !== roleFilter) return false;
      const cat = String(r.material_category || r.public_content?.material_category || r.product_category || "");
      if (materialFilter !== "all" && cat !== materialFilter) return false;
      if (q) {
        const mats = Array.isArray(r.materials)
          ? r.materials
          : Array.isArray(r.public_content?.materials)
            ? r.public_content.materials
            : [];
        const hay = [r.title, r.summary, r.country, r.geography, cat, ...mats].filter(Boolean).join(" ").toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tradeRecords, roleFilter, materialFilter, search]);

  function editEntity(r: any) {
    const pub = (r.public_content && typeof r.public_content === "object" ? r.public_content : {}) as Record<string, any>;
    const mats = Array.isArray(r.materials) ? r.materials : Array.isArray(pub.materials) ? pub.materials : [];
    const certs = Array.isArray(r.certifications)
      ? r.certifications
      : Array.isArray(pub.certifications)
        ? pub.certifications
        : [];
    setEditingId(r.id);
    setForm({
      title: r.title || "",
      record_type: TRADE_ROLES.has(r.record_type) ? r.record_type : "supplier",
      sector_id: r.sector_id || sectors[0]?.id || "",
      source_id: r.source_id || "",
      material_category: r.material_category || pub.material_category || r.product_category || "General Industrial Materials",
      materials_text: mats.join(", "),
      supply_direction: r.supply_direction || pub.supply_direction || "supplies",
      country: r.country || "",
      geography: r.geography || "",
      capacity_note: r.capacity_note || pub.capacity_note || "",
      moq_note: r.moq_note || pub.moq_note || "",
      certifications_text: certs.join(", "),
      summary: r.summary || "",
      source_reference: r.source_reference || "",
      evidence_url: r.evidence_url || "",
      verification_status: r.verification_status || "unverified",
      publication_status: r.publication_status || "draft",
    });
  }

  function startNew() {
    setEditingId(null);
    setForm({ ...blankEntity, sector_id: sectors[0]?.id || "" });
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title.trim() || !form.sector_id) {
      setNotice({ kind: "error", text: "Entity name and industry sector are required." });
      return;
    }
    if (form.verification_status === "verified" && (!form.source_id || (!form.source_reference.trim() && !form.evidence_url.trim()))) {
      setNotice({
        kind: "error",
        text: "Verified entities require an approved source plus a source reference or evidence URL.",
      });
      return;
    }
    if (form.publication_status === "published" && form.verification_status !== "verified") {
      setNotice({ kind: "error", text: "Only verified entities can be published to Trade & Material Match." });
      return;
    }

    const materials = parseTags(form.materials_text);
    const certifications = parseTags(form.certifications_text);
    const publicPayload = {
      material_category: form.material_category,
      materials,
      supply_direction: form.supply_direction,
      capacity_note: form.capacity_note.trim() || null,
      moq_note: form.moq_note.trim() || null,
      certifications,
    };

    const basePayload = {
      title: form.title.trim(),
      record_type: form.record_type,
      sector_id: form.sector_id,
      source_id: form.source_id || null,
      product_category: form.material_category,
      country: form.country.trim() || null,
      geography: form.geography.trim() || null,
      summary: form.summary.trim() || null,
      source_reference: form.source_reference.trim() || null,
      evidence_url: form.evidence_url.trim() || null,
      verification_status: form.verification_status,
      publication_status: form.publication_status,
      last_verified_at: form.verification_status === "verified" ? new Date().toISOString() : null,
      published_at: form.publication_status === "published" ? new Date().toISOString() : null,
      public_content: publicPayload,
    };

    const extendedPayload = {
      ...basePayload,
      material_category: form.material_category,
      materials,
      supply_direction: form.supply_direction,
      capacity_note: form.capacity_note.trim() || null,
      moq_note: form.moq_note.trim() || null,
      certifications,
    };

    setBusy(true);
    try {
      try {
        if (editingId) await adminApi.update("intelligence_records", `id=eq.${editingId}`, extendedPayload);
        else await adminApi.insert("intelligence_records", extendedPayload);
      } catch (colErr: any) {
        if (/does not exist|schema cache/i.test(String(colErr?.message || ""))) {
          if (editingId) await adminApi.update("intelligence_records", `id=eq.${editingId}`, basePayload);
          else await adminApi.insert("intelligence_records", basePayload);
        } else {
          throw colErr;
        }
      }
      setNotice({
        kind: "success",
        text: editingId ? "Trade match entity updated." : "Trade match entity added to Central Intelligence Database.",
      });
      startNew();
      await load();
    } catch (err: any) {
      setNotice({ kind: "error", text: err?.message || "Could not save entity." });
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <div className="py-10 text-center text-sm text-muted-foreground">Loading Trade &amp; Material Match…</div>;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <ArrowLeftRight className="h-5 w-5 text-[#5935a8]" />
            <h2 className="text-xl font-semibold">Trade &amp; Material Match Directory</h2>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage verified suppliers, manufacturers, producers, exporters, importers, and buyers across all materials.
            Saved directly in the Central Intelligence Database to power automated matchmaking.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={startNew}>
            <Plus className="mr-1.5 h-3.5 w-3.5" /> New Entity
          </Button>
          <Button variant="outline" size="sm" onClick={() => void load()}>
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Refresh
          </Button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {MATCH_ROLE_OPTIONS.map((role) => (
          <Card key={role.id}>
            <CardContent className="p-3.5">
              <p className="text-[11px] text-muted-foreground">{role.label}</p>
              <p className="text-xl font-semibold">
                {tradeRecords.filter((r) => r.record_type === role.id).length}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.15fr_0.85fr]">
        <Card>
          <CardHeader>
            <CardTitle>{editingId ? `Edit Entity: ${form.title}` : "Add Supplier / Manufacturer / Producer / Buyer"}</CardTitle>
            <CardDescription>
              Tag exact materials (comma-separated) so the matching engine pairs counterparties automatically.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={(e) => void save(e)} className="space-y-3">
              <div className="grid gap-2 sm:grid-cols-2">
                <label className="block text-xs font-medium">
                  Company / Entity Name *
                  <input
                    required
                    className="mt-1 h-9 w-full rounded border bg-background px-2.5 text-xs"
                    value={form.title}
                    onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                    placeholder="e.g. Tema Industrial Steel Mills"
                  />
                </label>
                <label className="block text-xs font-medium">
                  Entity Role *
                  <select
                    className="mt-1 h-9 w-full rounded border bg-background px-2 text-xs"
                    value={form.record_type}
                    onChange={(e) => setForm((p) => ({ ...p, record_type: e.target.value }))}
                  >
                    {MATCH_ROLE_OPTIONS.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.label.replace(/s$/, "")}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                <label className="block text-xs font-medium">
                  Industry Sector *
                  <select
                    required
                    className="mt-1 h-9 w-full rounded border bg-background px-2 text-xs"
                    value={form.sector_id}
                    onChange={(e) => setForm((p) => ({ ...p, sector_id: e.target.value }))}
                  >
                    <option value="">Select sector</option>
                    {sectors.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-xs font-medium">
                  Material Category *
                  <select
                    className="mt-1 h-9 w-full rounded border bg-background px-2 text-xs"
                    value={form.material_category}
                    onChange={(e) => setForm((p) => ({ ...p, material_category: e.target.value }))}
                  >
                    {MATERIAL_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block text-xs font-medium">
                Specific Materials (comma-separated)
                <input
                  className="mt-1 h-9 w-full rounded border bg-background px-2.5 text-xs"
                  value={form.materials_text}
                  onChange={(e) => setForm((p) => ({ ...p, materials_text: e.target.value }))}
                  placeholder="e.g. Steel Rebar, Galvanized Coils, Cold-Rolled Sheet"
                />
              </label>

              <div className="grid gap-2 sm:grid-cols-3">
                <label className="block text-xs font-medium">
                  Country
                  <input
                    className="mt-1 h-9 w-full rounded border bg-background px-2.5 text-xs"
                    value={form.country}
                    onChange={(e) => setForm((p) => ({ ...p, country: e.target.value }))}
                    placeholder="e.g. Ghana"
                  />
                </label>
                <label className="block text-xs font-medium">
                  City / Hub
                  <input
                    className="mt-1 h-9 w-full rounded border bg-background px-2.5 text-xs"
                    value={form.geography}
                    onChange={(e) => setForm((p) => ({ ...p, geography: e.target.value }))}
                    placeholder="e.g. Tema / Accra"
                  />
                </label>
                <label className="block text-xs font-medium">
                  Trade Direction
                  <select
                    className="mt-1 h-9 w-full rounded border bg-background px-2 text-xs"
                    value={form.supply_direction}
                    onChange={(e) => setForm((p) => ({ ...p, supply_direction: e.target.value }))}
                  >
                    <option value="supplies">Supplies</option>
                    <option value="manufactures">Manufactures</option>
                    <option value="produces">Produces</option>
                    <option value="buys">Buys</option>
                    <option value="exports">Exports</option>
                    <option value="imports">Imports</option>
                    <option value="both">Both (Supplies &amp; Buys)</option>
                  </select>
                </label>
              </div>

              <div className="grid gap-2 sm:grid-cols-3">
                <input
                  className="h-9 rounded border bg-background px-2.5 text-xs"
                  placeholder="Capacity (e.g. 500 MT/month)"
                  value={form.capacity_note}
                  onChange={(e) => setForm((p) => ({ ...p, capacity_note: e.target.value }))}
                />
                <input
                  className="h-9 rounded border bg-background px-2.5 text-xs"
                  placeholder="MOQ (e.g. 20 MT)"
                  value={form.moq_note}
                  onChange={(e) => setForm((p) => ({ ...p, moq_note: e.target.value }))}
                />
                <input
                  className="h-9 rounded border bg-background px-2.5 text-xs"
                  placeholder="Certifications (ISO 9001, GSA...)"
                  value={form.certifications_text}
                  onChange={(e) => setForm((p) => ({ ...p, certifications_text: e.target.value }))}
                />
              </div>

              <label className="block text-xs font-medium">
                Public Summary
                <textarea
                  rows={2}
                  className="mt-1 w-full rounded border bg-background p-2 text-xs"
                  value={form.summary}
                  onChange={(e) => setForm((p) => ({ ...p, summary: e.target.value }))}
                  placeholder="Short public description of materials handled, capabilities, and trade profile."
                />
              </label>

              <div className="grid gap-2 sm:grid-cols-3">
                <select
                  className="h-9 rounded border bg-background px-2 text-xs"
                  value={form.source_id}
                  onChange={(e) => setForm((p) => ({ ...p, source_id: e.target.value }))}
                >
                  <option value="">Source (required to verify)</option>
                  {sources
                    .filter((s) => s.is_active)
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.access_status})
                      </option>
                    ))}
                </select>
                <input
                  className="h-9 rounded border bg-background px-2.5 text-xs"
                  placeholder="Source Reference"
                  value={form.source_reference}
                  onChange={(e) => setForm((p) => ({ ...p, source_reference: e.target.value }))}
                />
                <input
                  className="h-9 rounded border bg-background px-2.5 text-xs"
                  placeholder="Evidence URL"
                  value={form.evidence_url}
                  onChange={(e) => setForm((p) => ({ ...p, evidence_url: e.target.value }))}
                />
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                <select
                  className="h-9 rounded border bg-background px-2 text-xs"
                  value={form.verification_status}
                  onChange={(e) => setForm((p) => ({ ...p, verification_status: e.target.value }))}
                >
                  <option value="unverified">Verification: Unverified</option>
                  <option value="under_review">Verification: Under Review</option>
                  <option value="verified">Verification: Verified</option>
                </select>
                <select
                  className="h-9 rounded border bg-background px-2 text-xs"
                  value={form.publication_status}
                  onChange={(e) => setForm((p) => ({ ...p, publication_status: e.target.value }))}
                >
                  <option value="draft">Publication: Draft</option>
                  <option value="review">Publication: Review</option>
                  <option value="published">Publication: Published (Live)</option>
                </select>
              </div>

              <div className="flex gap-2 pt-1">
                <Button type="submit" disabled={busy}>
                  <Save className="mr-1.5 h-3.5 w-3.5" />
                  {busy ? "Saving…" : editingId ? "Update Entity" : "Save Entity"}
                </Button>
                {editingId && (
                  <Button type="button" variant="outline" onClick={startNew}>
                    Cancel
                  </Button>
                )}
              </div>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Existing Entities ({visibleRecords.length})</CardTitle>
            <div className="mt-2 flex flex-wrap gap-2">
              <div className="relative flex-1 min-w-[140px]">
                <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
                <input
                  className="h-8 w-full rounded border bg-background pl-7 pr-2 text-xs"
                  placeholder="Search..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <select
                className="h-8 rounded border bg-background px-2 text-xs"
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
              >
                <option value="all">All Roles</option>
                {MATCH_ROLE_OPTIONS.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
              <select
                className="h-8 rounded border bg-background px-2 text-xs"
                value={materialFilter}
                onChange={(e) => setMaterialFilter(e.target.value)}
              >
                <option value="all">All Material Categories</option>
                {MATERIAL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </CardHeader>
          <CardContent className="max-h-[600px] space-y-2 overflow-auto">
            {visibleRecords.map((r) => {
              const mats = Array.isArray(r.materials)
                ? r.materials
                : Array.isArray(r.public_content?.materials)
                  ? r.public_content.materials
                  : [];
              return (
                <div key={r.id} className="rounded-lg border p-2.5 text-xs space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <b className="text-[#241638]">{r.title}</b>
                      <div className="text-muted-foreground">
                        {niceLabel(r.record_type)}
                        {r.country ? ` · ${r.country}` : ""}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Badge variant={r.publication_status === "published" ? "default" : "outline"}>
                        {r.publication_status}
                      </Badge>
                      <Button size="sm" variant="outline" onClick={() => editEntity(r)}>
                        Edit
                      </Button>
                    </div>
                  </div>
                  {mats.length > 0 && (
                    <div className="text-[11px] text-[#5935a8]">{mats.join(" · ")}</div>
                  )}
                </div>
              );
            })}
            {!visibleRecords.length && (
              <p className="py-8 text-center text-xs text-muted-foreground">
                No trade entities found yet. Add suppliers, manufacturers, producers, or buyers using the form.
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
