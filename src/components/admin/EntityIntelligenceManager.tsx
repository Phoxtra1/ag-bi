import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Network, Plus, RefreshCw, Search, ShieldCheck, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { adminApi } from "@/lib/backend";

type Entity = {
  id: string; entity_type: string; display_name: string; normalized_name: string;
  registration_number?: string | null; website_url?: string | null; sector_id?: string | null;
  country?: string | null; region?: string | null; city?: string | null;
  entity_status: string; source_id?: string | null; confidence?: number | null;
};
type Relationship = {
  id: string; from_entity_id: string; to_entity_id: string; relationship_type: string;
  relationship_status: string; suggestion_method: string; confidence?: number | null;
  rationale?: string | null; model_name?: string | null; evidence_id?: string | null;
  created_at: string;
};
type Evidence = {
  id: string; entity_id?: string | null; record_id?: string | null; source_id?: string | null;
  claim_text: string; evidence_url?: string | null; source_reference?: string | null;
  stance: string; evidence_status: string; captured_at: string;
};

const human = (value: string) => value.replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase());

export default function EntityIntelligenceManager({ setNotice }: {
  setNotice: (notice: { kind: "success" | "error" | "info"; text: string }) => void;
}) {
  const [entities, setEntities] = useState<Entity[]>([]);
  const [relationships, setRelationships] = useState<Relationship[]>([]);
  const [evidence, setEvidence] = useState<Evidence[]>([]);
  const [sources, setSources] = useState<any[]>([]);
  const [records, setRecords] = useState<any[]>([]);
  const [sectors, setSectors] = useState<any[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    entity_type: "business", display_name: "", registration_number: "", website_url: "",
    sector_id: "", country: "Ghana", region: "", city: "", source_id: "",
  });
  const [evidenceForm, setEvidenceForm] = useState({
    claim_text: "", evidence_url: "", source_reference: "", stance: "supports", source_id: "", record_id: "",
  });

  const load = useCallback(async () => {
    const [e, r, v, s, sec, rec] = await Promise.all([
      adminApi.table<Entity>("intelligence_entities", "select=*&order=display_name.asc&limit=1000"),
      adminApi.table<Relationship>("intelligence_entity_relationships", "select=*&order=created_at.desc&limit=500").catch(() => []),
      adminApi.table<Evidence>("intelligence_record_evidence", "select=*&order=captured_at.desc&limit=500").catch(() => []),
      adminApi.table<any>("intelligence_sources", "select=id,name,access_status,is_active&order=name.asc").catch(() => []),
      adminApi.table<any>("intelligence_sectors", "select=id,name&is_active=eq.true&order=name.asc").catch(() => []),
      adminApi.table<any>("intelligence_records", "select=id,title&order=title.asc&limit=1000").catch(() => []),
    ]);
    setEntities(e || []); setRelationships(r || []); setEvidence(v || []);
    setSources(s || []); setSectors(sec || []); setRecords(rec || []);
    setSelectedId((current) => current || e?.[0]?.id || "");
  }, []);

  useEffect(() => { void load().catch((error) => setNotice({ kind: "error", text: error.message || "Entity intelligence could not be loaded." })); }, [load, setNotice]);

  const visibleEntities = useMemo(() => {
    const term = search.trim().toLowerCase();
    return entities.filter((entity) => !term || [
      entity.display_name, entity.normalized_name, entity.registration_number,
      entity.website_url, entity.country, entity.region, entity.city,
    ].filter(Boolean).join(" ").toLowerCase().includes(term));
  }, [entities, search]);

  const selected = entities.find((entity) => entity.id === selectedId) || null;
  const selectedEvidence = evidence.filter((item) => item.entity_id === selectedId);
  const selectedRelationships = relationships.filter((item) =>
    item.from_entity_id === selectedId || item.to_entity_id === selectedId,
  );

  async function createEntity(event: React.FormEvent) {
    event.preventDefault();
    if (!form.display_name.trim()) return;
    setBusy(true);
    try {
      const normalized = form.display_name.trim().normalize("NFKC").toLowerCase().replace(/\s+/g, " ");
      const [created] = await adminApi.insert<Entity>("intelligence_entities", {
        ...form, display_name: form.display_name.trim(), normalized_name: normalized,
        registration_number: form.registration_number.trim() || null,
        website_url: form.website_url.trim() || null, region: form.region.trim() || null,
        city: form.city.trim() || null, sector_id: form.sector_id || null, source_id: form.source_id || null,
      });
      setSelectedId(created.id);
      setForm({ entity_type: "business", display_name: "", registration_number: "", website_url: "", sector_id: "", country: "Ghana", region: "", city: "", source_id: "" });
      await load();
      setNotice({ kind: "success", text: "Business/entity profile created." });
    } catch (error: any) { setNotice({ kind: "error", text: error.message || "Entity could not be saved." }); }
    finally { setBusy(false); }
  }

  async function addEvidence(event: React.FormEvent) {
    event.preventDefault();
    if (!selected || !evidenceForm.source_id || !evidenceForm.claim_text.trim() || (!evidenceForm.evidence_url.trim() && !evidenceForm.source_reference.trim())) {
      setNotice({ kind: "error", text: "Select an entity and registered source, then provide a claim plus an evidence URL or source reference." });
      return;
    }
    setBusy(true);
    try {
      await adminApi.insert("intelligence_record_evidence", {
        entity_id: selected.id, record_id: evidenceForm.record_id || null, source_id: evidenceForm.source_id,
        claim_text: evidenceForm.claim_text.trim(), evidence_url: evidenceForm.evidence_url.trim() || null,
        source_reference: evidenceForm.source_reference.trim() || null, stance: evidenceForm.stance,
      });
      setEvidenceForm({ claim_text: "", evidence_url: "", source_reference: "", stance: "supports", source_id: "", record_id: "" });
      await load();
      setNotice({ kind: "success", text: "Evidence linked to entity. It remains unreviewed until assessed." });
    } catch (error: any) { setNotice({ kind: "error", text: error.message || "Evidence could not be saved." }); }
    finally { setBusy(false); }
  }

  async function runMapping() {
    if (!selected) return;
    setBusy(true);
    try {
      const result = await adminApi.suggestEntityRelationships(selected.id);
      await load();
      setNotice({ kind: "success", text: result?.created ? `${result.created} relationship suggestions added for review.` : "Relationship mapping completed. No new evidence-backed suggestions were found." });
    } catch (error: any) { setNotice({ kind: "error", text: error.message || "AI relationship mapping could not run." }); }
    finally { setBusy(false); }
  }

  async function reviewRelationship(item: Relationship, status: "confirmed" | "rejected") {
    setBusy(true);
    try {
      await adminApi.update("intelligence_entity_relationships", "id=eq." + item.id, {
        relationship_status: status, reviewed_at: new Date().toISOString(),
        review_notes: status === "confirmed" ? "Confirmed by System Manager review." : "Rejected by System Manager review.",
      });
      await load();
      setNotice({ kind: "success", text: status === "confirmed" ? "Relationship confirmed." : "Relationship suggestion rejected." });
    } catch (error: any) { setNotice({ kind: "error", text: error.message || "Relationship review failed." }); }
    finally { setBusy(false); }
  }

  async function reviewEvidence(item: Evidence, status: "accepted" | "rejected") {
    setBusy(true);
    try {
      await adminApi.update("intelligence_record_evidence", "id=eq." + item.id, { evidence_status: status });
      await load();
      setNotice({ kind: "success", text: `Evidence marked ${status}.` });
    } catch (error: any) { setNotice({ kind: "error", text: error.message || "Evidence review failed." }); }
    finally { setBusy(false); }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><div className="flex items-center gap-2"><Network className="h-5 w-5 text-primary" /><h3 className="text-xl font-semibold">Business & Entity Intelligence</h3></div>
          <p className="mt-1 text-sm text-muted-foreground">Canonical entity profiles, source-backed evidence and reviewable relationship suggestions.</p></div>
        <Button variant="outline" onClick={() => void load()}><RefreshCw className="mr-2 h-4 w-4" />Refresh</Button>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(260px,0.8fr)_minmax(0,1.5fr)]">
        <Card><CardHeader><CardTitle>Entity directory</CardTitle><CardDescription>{entities.length} identified entities</CardDescription></CardHeader>
          <CardContent className="space-y-3">
            <div className="relative"><Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" /><input className="h-9 w-full rounded border bg-background pl-9 pr-3 text-sm" placeholder="Search business, registration, location" value={search} onChange={(event) => setSearch(event.target.value)} /></div>
            <div className="max-h-[520px] space-y-2 overflow-auto">
              {visibleEntities.map((entity) => <button key={entity.id} type="button" onClick={() => setSelectedId(entity.id)} className={`w-full rounded-lg border p-3 text-left ${selectedId === entity.id ? "border-primary bg-primary/5" : "hover:bg-muted/50"}`}>
                <span className="block font-medium">{entity.display_name}</span><span className="text-xs text-muted-foreground">{human(entity.entity_type)} · {[entity.city, entity.country].filter(Boolean).join(", ") || "Location not recorded"}</span>
              </button>)}
              {!visibleEntities.length && <p className="py-6 text-center text-sm text-muted-foreground">No matching entities.</p>}
            </div>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card><CardHeader><CardTitle>Register business / entity</CardTitle><CardDescription>Use a stable canonical name. Add aliases and evidence as they are established.</CardDescription></CardHeader>
            <CardContent><form onSubmit={createEntity} className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm">Entity name<input required className="mt-1 h-9 w-full rounded border bg-background px-3" value={form.display_name} onChange={(e) => setForm(p => ({...p,display_name:e.target.value}))} /></label>
              <label className="text-sm">Entity type<select className="mt-1 h-9 w-full rounded border bg-background px-2" value={form.entity_type} onChange={(e) => setForm(p => ({...p,entity_type:e.target.value}))}>{["business","organization","person","product","location","other"].map(v => <option key={v} value={v}>{human(v)}</option>)}</select></label>
              <label className="text-sm">Registration number<input className="mt-1 h-9 w-full rounded border bg-background px-3" value={form.registration_number} onChange={(e) => setForm(p => ({...p,registration_number:e.target.value}))} /></label>
              <label className="text-sm">Website<input className="mt-1 h-9 w-full rounded border bg-background px-3" value={form.website_url} onChange={(e) => setForm(p => ({...p,website_url:e.target.value}))} /></label>
              <label className="text-sm">Industry sector<select className="mt-1 h-9 w-full rounded border bg-background px-2" value={form.sector_id} onChange={(e) => setForm(p => ({...p,sector_id:e.target.value}))}><option value="">Select sector</option>{sectors.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
              <label className="text-sm">Source<select className="mt-1 h-9 w-full rounded border bg-background px-2" value={form.source_id} onChange={(e) => setForm(p => ({...p,source_id:e.target.value}))}><option value="">No source linked yet</option>{sources.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
              <label className="text-sm">Country<input className="mt-1 h-9 w-full rounded border bg-background px-3" value={form.country} onChange={(e) => setForm(p => ({...p,country:e.target.value}))} /></label>
              <label className="text-sm">Region<input className="mt-1 h-9 w-full rounded border bg-background px-3" value={form.region} onChange={(e) => setForm(p => ({...p,region:e.target.value}))} /></label>
              <label className="text-sm">City<input className="mt-1 h-9 w-full rounded border bg-background px-3" value={form.city} onChange={(e) => setForm(p => ({...p,city:e.target.value}))} /></label>
              <div className="flex items-end"><Button type="submit" disabled={busy || !form.display_name.trim()}><Plus className="mr-2 h-4 w-4" />Save entity</Button></div>
            </form></CardContent>
          </Card>

          {selected && <Card><CardHeader><div className="flex flex-wrap items-center justify-between gap-2"><div><CardTitle>{selected.display_name}</CardTitle><CardDescription>{human(selected.entity_type)} · {[selected.city, selected.region, selected.country].filter(Boolean).join(", ")}</CardDescription></div><Button disabled={busy} onClick={() => void runMapping()}><Network className="mr-2 h-4 w-4" />Suggest relationships</Button></div></CardHeader>
            <CardContent className="space-y-5">
              <div className="grid gap-2 sm:grid-cols-3 text-sm"><div><span className="text-muted-foreground">Registration</span><p>{selected.registration_number || "Not recorded"}</p></div><div><span className="text-muted-foreground">Website</span><p>{selected.website_url || "Not recorded"}</p></div><div><span className="text-muted-foreground">Status</span><p>{human(selected.entity_status)}</p></div></div>
              <section className="space-y-2"><h4 className="font-medium">Evidence register ({selectedEvidence.length})</h4>
                <form onSubmit={addEvidence} className="grid gap-2 rounded-lg border p-3">
                  <input required className="h-9 rounded border bg-background px-3 text-sm" placeholder="Claim supported or contradicted by this evidence" value={evidenceForm.claim_text} onChange={e => setEvidenceForm(p=>({...p,claim_text:e.target.value}))} />
                  <div className="grid gap-2 sm:grid-cols-2"><input className="h-9 rounded border bg-background px-3 text-sm" placeholder="Evidence URL" value={evidenceForm.evidence_url} onChange={e=>setEvidenceForm(p=>({...p,evidence_url:e.target.value}))} /><input className="h-9 rounded border bg-background px-3 text-sm" placeholder="Source reference" value={evidenceForm.source_reference} onChange={e=>setEvidenceForm(p=>({...p,source_reference:e.target.value}))} /></div>
                  <div className="flex flex-wrap gap-2"><select required className="h-9 rounded border bg-background px-2 text-sm" value={evidenceForm.source_id} onChange={e=>setEvidenceForm(p=>({...p,source_id:e.target.value}))}><option value="">Select source</option>{sources.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select><select className="h-9 rounded border bg-background px-2 text-sm" value={evidenceForm.record_id} onChange={e=>setEvidenceForm(p=>({...p,record_id:e.target.value}))}><option value="">Entity evidence only</option>{records.map(r=><option key={r.id} value={r.id}>{r.title}</option>)}</select><select className="h-9 rounded border bg-background px-2 text-sm" value={evidenceForm.stance} onChange={e=>setEvidenceForm(p=>({...p,stance:e.target.value}))}><option value="supports">Supports claim</option><option value="contradicts">Contradicts claim</option><option value="neutral">Context only</option></select><Button size="sm" type="submit" disabled={busy}>Add evidence</Button></div>
                </form>
                {selectedEvidence.map(item=><div key={item.id} className="rounded border p-3 text-sm"><div className="flex flex-wrap justify-between gap-2"><p>{item.claim_text}</p><Badge variant="outline">{human(item.evidence_status)}</Badge></div><p className="mt-1 text-xs text-muted-foreground">{human(item.stance)} · {new Date(item.captured_at).toLocaleString()} · {item.evidence_url || item.source_reference}</p>{item.evidence_status==="unreviewed" && <div className="mt-2 flex gap-2"><Button size="sm" variant="outline" disabled={busy} onClick={()=>void reviewEvidence(item,"accepted")}><ShieldCheck className="mr-1 h-3 w-3"/>Accept</Button><Button size="sm" variant="outline" disabled={busy} onClick={()=>void reviewEvidence(item,"rejected")}><XCircle className="mr-1 h-3 w-3"/>Reject</Button></div>}</div>)}
                {!selectedEvidence.length && <p className="text-sm text-muted-foreground">No evidence has been linked to this entity.</p>}
              </section>
              <section className="space-y-2"><h4 className="font-medium">Relationships ({selectedRelationships.length})</h4>
                {selectedRelationships.map(item=>{const other=entities.find(e=>e.id===(item.from_entity_id===selectedId?item.to_entity_id:item.from_entity_id));return <div key={item.id} className="rounded border p-3 text-sm"><div className="flex flex-wrap justify-between gap-2"><p><strong>{other?.display_name || "Entity"}</strong> · {human(item.relationship_type)}</p><Badge variant="outline">{human(item.relationship_status)}</Badge></div><p className="mt-1 text-xs text-muted-foreground">{item.suggestion_method==="ai_assisted"?"AI-assisted suggestion":human(item.suggestion_method)}{item.confidence!=null? ` · ${Math.round(item.confidence*100)}% confidence`:""}{item.model_name? ` · ${item.model_name}`:""}</p>{item.rationale && <p className="mt-1">{item.rationale}</p>}{item.relationship_status==="suggested" && <div className="mt-2 flex gap-2"><Button size="sm" variant="outline" disabled={busy} onClick={()=>void reviewRelationship(item,"confirmed")}><ShieldCheck className="mr-1 h-3 w-3"/>Confirm</Button><Button size="sm" variant="outline" disabled={busy} onClick={()=>void reviewRelationship(item,"rejected")}><XCircle className="mr-1 h-3 w-3"/>Reject</Button></div>}</div>})}
                {!selectedRelationships.length && <p className="text-sm text-muted-foreground">No relationships recorded. Mapping suggestions require reviewed, source-backed evidence.</p>}
              </section>
            </CardContent>
          </Card>}
        </div>
      </div>
    </div>
  );
}
