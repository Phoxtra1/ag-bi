import React, { useCallback, useEffect, useRef, useState } from "react";
import { Globe2, RefreshCw, Save } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { adminApi } from "@/lib/backend";

const CONTINENTS = ["Africa", "Asia", "Europe", "North America", "South America", "Oceania"];

export default function BusinessInvestmentAdmin({
  setNotice,
}: {
  setNotice: (n: { kind: "success" | "error" | "info"; text: string }) => void;
}) {
  const noticeRef = useRef(setNotice);
  noticeRef.current = setNotice;

  const [profiles, setProfiles] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [contact, setContact] = useState({
    organization_name: "Amineva Global",
    contact_person: "",
    email: "",
    phone: "",
    office_address: "",
    website_url: "https://amineva.com",
    consultation_hours: "",
    assistance_scope: "",
  });

  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    continent: "Africa",
    country_code: "",
    country_name: "",
    availability_status: "active",
    research_status: "in_progress",
    verification_status: "unverified",
    publication_status: "draft",
    is_premium: true,
    linked_product_id: "",
    snapshot_currency: "",
    snapshot_legal_system: "",
    snapshot_standard_cit: "",
    snapshot_manufacturing_cit: "",
    snapshot_free_zone: "",
    snapshot_foreign_trading_min: "",
    snapshot_foreign_land_tenure: "",
    snapshot_trade_blocs: "",
    preview_data: "{}",
    full_profile_data: "{}",
    government_agencies_public: "[]",
  });

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [profs, prods, contacts] = await Promise.all([
        adminApi.table<any>("business_investment_profiles", "select=*&order=continent.asc,country_name.asc").catch(() => []),
        adminApi.table<any>("information_products", "select=id,title,product_type,product_status&order=created_at.desc").catch(() => []),
        adminApi.table<any>("platform_contact_settings", "select=*&key=eq.ghana_direct_assistance&limit=1").catch(() => []),
      ]);
      setProfiles(profs || []);
      setProducts(prods || []);
      if (contacts?.[0]) {
        const c = contacts[0];
        setContact({
          organization_name: c.organization_name || "Amineva Global",
          contact_person: c.contact_person || "",
          email: c.email || "",
          phone: c.phone || "",
          office_address: c.office_address || "",
          website_url: c.website_url || "https://amineva.com",
          consultation_hours: c.consultation_hours || "",
          assistance_scope: c.assistance_scope || "",
        });
      }
    } catch (err: any) {
      noticeRef.current({ kind: "error", text: err?.message || "Could not load Business & Investment data." });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function editProfile(p: any) {
    const snap = (p.full_profile_data?.snapshot || p.preview_data?.snapshot || {}) as Record<string, string>;
    setEditingId(p.id);
    setForm({
      continent: p.continent || "Africa",
      country_code: p.country_code || "",
      country_name: p.country_name || "",
      availability_status: p.availability_status || "active",
      research_status: p.research_status || "in_progress",
      verification_status: p.verification_status || "unverified",
      publication_status: p.publication_status || "draft",
      is_premium: Boolean(p.is_premium),
      linked_product_id: p.linked_product_id || "",
      snapshot_currency: snap.currency || "",
      snapshot_legal_system: snap.legal_system || "",
      snapshot_standard_cit: snap.standard_cit || "",
      snapshot_manufacturing_cit: snap.manufacturing_cit || "",
      snapshot_free_zone: snap.free_zone_holiday || "",
      snapshot_foreign_trading_min: snap.foreign_trading_min || "",
      snapshot_foreign_land_tenure: snap.foreign_land_tenure || "",
      snapshot_trade_blocs: snap.trade_blocs || "",
      preview_data: JSON.stringify(p.preview_data || {}, null, 2),
      full_profile_data: JSON.stringify(p.full_profile_data || {}, null, 2),
      government_agencies_public: JSON.stringify(p.government_agencies_public || [], null, 2),
    });
  }

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!form.country_code.trim() || !form.country_name.trim()) {
      setNotice({ kind: "error", text: "Country code and country name are required." });
      return;
    }
    if (
      form.publication_status === "published" &&
      (form.verification_status !== "verified" || !["verified", "published"].includes(form.research_status))
    ) {
      setNotice({
        kind: "error",
        text: "Incomplete or unverified country profiles cannot be activated as published premium products.",
      });
      return;
    }

    let previewObj: any = {};
    let fullObj: any = {};
    let agenciesArr: any[] = [];
    try {
      previewObj = JSON.parse(form.preview_data || "{}");
      fullObj = JSON.parse(form.full_profile_data || "{}");
      agenciesArr = JSON.parse(form.government_agencies_public || "[]");
    } catch {
      setNotice({ kind: "error", text: "Preview, full profile, and agencies fields must contain valid JSON." });
      return;
    }

    const mergedSnapshot = {
      ...(fullObj.snapshot || previewObj.snapshot || {}),
      ...(form.snapshot_currency ? { currency: form.snapshot_currency } : {}),
      ...(form.snapshot_legal_system ? { legal_system: form.snapshot_legal_system } : {}),
      ...(form.snapshot_standard_cit ? { standard_cit: form.snapshot_standard_cit } : {}),
      ...(form.snapshot_manufacturing_cit ? { manufacturing_cit: form.snapshot_manufacturing_cit } : {}),
      ...(form.snapshot_free_zone ? { free_zone_holiday: form.snapshot_free_zone } : {}),
      ...(form.snapshot_foreign_trading_min ? { foreign_trading_min: form.snapshot_foreign_trading_min } : {}),
      ...(form.snapshot_foreign_land_tenure ? { foreign_land_tenure: form.snapshot_foreign_land_tenure } : {}),
      ...(form.snapshot_trade_blocs ? { trade_blocs: form.snapshot_trade_blocs } : {}),
    };
    if (Object.keys(mergedSnapshot).length) {
      previewObj = { ...previewObj, snapshot: mergedSnapshot };
      fullObj = { ...fullObj, snapshot: mergedSnapshot };
    }

    setBusy(true);
    try {
      const payload = {
        continent: form.continent,
        country_code: form.country_code.trim().toUpperCase(),
        country_name: form.country_name.trim(),
        availability_status: form.availability_status,
        research_status: form.research_status,
        verification_status: form.verification_status,
        publication_status: form.publication_status,
        is_premium: form.is_premium,
        linked_product_id: form.linked_product_id || null,
        preview_data: previewObj,
        full_profile_data: fullObj,
        government_agencies_public: agenciesArr,
        last_verified_at: form.verification_status === "verified" ? new Date().toISOString() : null,
        published_at: form.publication_status === "published" ? new Date().toISOString() : null,
      };
      if (editingId) await adminApi.update("business_investment_profiles", `id=eq.${editingId}`, payload);
      else await adminApi.insert("business_investment_profiles", payload);
      setEditingId(null);
      await load();
      setNotice({ kind: "success", text: "Country investment profile saved." });
    } catch (err: any) {
      setNotice({ kind: "error", text: err?.message || "Could not save country profile." });
    } finally {
      setBusy(false);
    }
  }

  async function saveGhanaContact(e: React.FormEvent) {
    e.preventDefault();
    const mergedSnapshot = {
      ...(fullObj.snapshot || previewObj.snapshot || {}),
      ...(form.snapshot_currency ? { currency: form.snapshot_currency } : {}),
      ...(form.snapshot_legal_system ? { legal_system: form.snapshot_legal_system } : {}),
      ...(form.snapshot_standard_cit ? { standard_cit: form.snapshot_standard_cit } : {}),
      ...(form.snapshot_manufacturing_cit ? { manufacturing_cit: form.snapshot_manufacturing_cit } : {}),
      ...(form.snapshot_free_zone ? { free_zone_holiday: form.snapshot_free_zone } : {}),
      ...(form.snapshot_foreign_trading_min ? { foreign_trading_min: form.snapshot_foreign_trading_min } : {}),
      ...(form.snapshot_foreign_land_tenure ? { foreign_land_tenure: form.snapshot_foreign_land_tenure } : {}),
      ...(form.snapshot_trade_blocs ? { trade_blocs: form.snapshot_trade_blocs } : {}),
    };
    if (Object.keys(mergedSnapshot).length) {
      previewObj = { ...previewObj, snapshot: mergedSnapshot };
      fullObj = { ...fullObj, snapshot: mergedSnapshot };
    }

    setBusy(true);
    try {
      await adminApi.update("platform_contact_settings", "key=eq.ghana_direct_assistance", {
        ...contact,
        is_configured: true,
        updated_at: new Date().toISOString(),
      });
      setNotice({ kind: "success", text: "Official Amineva Global Ghana contact settings saved." });
    } catch (err: any) {
      setNotice({ kind: "error", text: err?.message || "Could not save Ghana contact configuration." });
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <div className="py-10 text-center text-sm text-muted-foreground">Loading Business &amp; Investment manager…</div>;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Globe2 className="h-5 w-5 text-[#5935a8]" />
            <h2 className="text-xl font-semibold">Business &amp; Investment Country Profiles</h2>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage verified country investment profiles, rules &amp; regulations, pre-investment checklists, regulatory
            snapshots, linked commercial products, and Amineva Global&apos;s official Ghana contact details.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void load()}>
          <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Refresh
        </Button>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.2fr_0.8fr]">
        <Card>
          <CardHeader>
            <CardTitle>{editingId ? `Edit Country Profile (${form.country_name})` : "Create / Edit Country Profile"}</CardTitle>
            <CardDescription>
              Only verified and complete profiles may be published as premium products.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-3" onSubmit={saveProfile}>
              <div className="grid gap-2 sm:grid-cols-3">
                <select
                  className="h-9 rounded border px-2 text-xs"
                  value={form.continent}
                  onChange={(e) => setForm((p) => ({ ...p, continent: e.target.value }))}
                >
                  {CONTINENTS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <input
                  required
                  className="h-9 rounded border px-2.5 text-xs"
                  placeholder="ISO Code (e.g. GH)"
                  value={form.country_code}
                  onChange={(e) => setForm((p) => ({ ...p, country_code: e.target.value.toUpperCase() }))}
                />
                <input
                  required
                  className="h-9 rounded border px-2.5 text-xs"
                  placeholder="Country Name"
                  value={form.country_name}
                  onChange={(e) => setForm((p) => ({ ...p, country_name: e.target.value }))}
                />
              </div>

              <div className="grid gap-2 sm:grid-cols-5">
                <select
                  className="h-9 rounded border px-2 text-xs"
                  value={form.availability_status}
                  onChange={(e) => setForm((p) => ({ ...p, availability_status: e.target.value }))}
                >
                  {["active", "coming_later", "unavailable", "draft"].map((s) => (
                    <option key={s} value={s}>
                      Availability: {s}
                    </option>
                  ))}
                </select>
                <select
                  className="h-9 rounded border px-2 text-xs"
                  value={form.research_status}
                  onChange={(e) => setForm((p) => ({ ...p, research_status: e.target.value }))}
                >
                  {["not_started", "in_progress", "needs_review", "verified", "published"].map((s) => (
                    <option key={s} value={s}>
                      Profile: {s}
                    </option>
                  ))}
                </select>
                <select
                  className="h-9 rounded border px-2 text-xs"
                  value={form.verification_status}
                  onChange={(e) => setForm((p) => ({ ...p, verification_status: e.target.value }))}
                >
                  {["unverified", "under_review", "verified", "requires_update"].map((s) => (
                    <option key={s} value={s}>
                      Verify: {s}
                    </option>
                  ))}
                </select>
                <select
                  className="h-9 rounded border px-2 text-xs"
                  value={form.publication_status}
                  onChange={(e) => setForm((p) => ({ ...p, publication_status: e.target.value }))}
                >
                  {["draft", "review", "approved", "published", "archived"].map((s) => (
                    <option key={s} value={s}>
                      Pub: {s}
                    </option>
                  ))}
                </select>
                <select
                  className="h-9 rounded border px-2 text-xs"
                  value={form.linked_product_id}
                  onChange={(e) => setForm((p) => ({ ...p, linked_product_id: e.target.value }))}
                >
                  <option value="">Linked Product (optional)</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="rounded-lg border bg-[#faf8fd] p-3 space-y-2">
                <div className="text-xs font-semibold text-[#382052]">
                  At-a-Glance Regulatory Snapshot (shown to investors before investing)
                </div>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  <input
                    className="h-8 rounded border bg-white px-2 text-xs"
                    placeholder="Currency (e.g. GHS)"
                    value={form.snapshot_currency}
                    onChange={(e) => setForm((p) => ({ ...p, snapshot_currency: e.target.value }))}
                  />
                  <input
                    className="h-8 rounded border bg-white px-2 text-xs"
                    placeholder="Legal System"
                    value={form.snapshot_legal_system}
                    onChange={(e) => setForm((p) => ({ ...p, snapshot_legal_system: e.target.value }))}
                  />
                  <input
                    className="h-8 rounded border bg-white px-2 text-xs"
                    placeholder="Standard CIT (e.g. 25%)"
                    value={form.snapshot_standard_cit}
                    onChange={(e) => setForm((p) => ({ ...p, snapshot_standard_cit: e.target.value }))}
                  />
                  <input
                    className="h-8 rounded border bg-white px-2 text-xs"
                    placeholder="Manufacturing CIT"
                    value={form.snapshot_manufacturing_cit}
                    onChange={(e) => setForm((p) => ({ ...p, snapshot_manufacturing_cit: e.target.value }))}
                  />
                  <input
                    className="h-8 rounded border bg-white px-2 text-xs"
                    placeholder="Free Zone Holiday"
                    value={form.snapshot_free_zone}
                    onChange={(e) => setForm((p) => ({ ...p, snapshot_free_zone: e.target.value }))}
                  />
                  <input
                    className="h-8 rounded border bg-white px-2 text-xs"
                    placeholder="Foreign Trading Min Capital"
                    value={form.snapshot_foreign_trading_min}
                    onChange={(e) => setForm((p) => ({ ...p, snapshot_foreign_trading_min: e.target.value }))}
                  />
                  <input
                    className="h-8 rounded border bg-white px-2 text-xs"
                    placeholder="Foreign Land Tenure"
                    value={form.snapshot_foreign_land_tenure}
                    onChange={(e) => setForm((p) => ({ ...p, snapshot_foreign_land_tenure: e.target.value }))}
                  />
                  <input
                    className="h-8 rounded border bg-white px-2 text-xs"
                    placeholder="Trade Blocs (e.g. ECOWAS/AfCFTA)"
                    value={form.snapshot_trade_blocs}
                    onChange={(e) => setForm((p) => ({ ...p, snapshot_trade_blocs: e.target.value }))}
                  />
                </div>
              </div>

              <label className="block text-xs font-medium">
                Public Preview JSON
                <textarea
                  rows={4}
                  className="mt-1 w-full rounded border p-2 font-mono text-xs"
                  value={form.preview_data}
                  onChange={(e) => setForm((p) => ({ ...p, preview_data: e.target.value }))}
                />
              </label>
              <label className="block text-xs font-medium">
                Full Structured Profile JSON (Sections A–H including pre_investment_checklist — protected by entitlement check)
                <textarea
                  rows={8}
                  className="mt-1 w-full rounded border p-2 font-mono text-xs"
                  value={form.full_profile_data}
                  onChange={(e) => setForm((p) => ({ ...p, full_profile_data: e.target.value }))}
                />
              </label>

              <div className="flex gap-2">
                <Button type="submit" disabled={busy}>
                  <Save className="mr-1.5 h-3.5 w-3.5" /> {editingId ? "Update Country Profile" : "Save Country Profile"}
                </Button>
                {editingId && (
                  <Button type="button" variant="outline" onClick={() => setEditingId(null)}>
                    New
                  </Button>
                )}
              </div>
            </form>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Existing Country Profiles ({profiles.length})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 max-h-64 overflow-auto">
              {profiles.map((p) => (
                <div key={p.id} className="flex items-center justify-between rounded border p-2.5 text-xs">
                  <div>
                    <b>
                      {p.country_name} ({p.country_code})
                    </b>
                    <div className="text-muted-foreground">
                      {p.continent} · {p.research_status} · {p.verification_status}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge>{p.publication_status}</Badge>
                    <Button size="sm" variant="outline" onClick={() => editProfile(p)}>
                      Edit
                    </Button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Ghana Direct Business Assistance Contact Config</CardTitle>
              <CardDescription>
                Configure Amineva Global&apos;s official Ghana contact details (only entered details are displayed).
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form className="space-y-2" onSubmit={saveGhanaContact}>
                <input
                  className="h-9 w-full rounded border px-2.5 text-xs"
                  placeholder="Organisation name"
                  value={contact.organization_name}
                  onChange={(e) => setContact((p) => ({ ...p, organization_name: e.target.value }))}
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    className="h-9 rounded border px-2.5 text-xs"
                    placeholder="Official email"
                    value={contact.email}
                    onChange={(e) => setContact((p) => ({ ...p, email: e.target.value }))}
                  />
                  <input
                    className="h-9 rounded border px-2.5 text-xs"
                    placeholder="Official phone"
                    value={contact.phone}
                    onChange={(e) => setContact((p) => ({ ...p, phone: e.target.value }))}
                  />
                </div>
                <input
                  className="h-9 w-full rounded border px-2.5 text-xs"
                  placeholder="Office address (optional)"
                  value={contact.office_address}
                  onChange={(e) => setContact((p) => ({ ...p, office_address: e.target.value }))}
                />
                <input
                  className="h-9 w-full rounded border px-2.5 text-xs"
                  placeholder="Consultation hours"
                  value={contact.consultation_hours}
                  onChange={(e) => setContact((p) => ({ ...p, consultation_hours: e.target.value }))}
                />
                <Button size="sm" type="submit" disabled={busy}>
                  Save Official Ghana Contact
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
