import React, { useEffect, useState } from "react";
import { Bell, Plus, RefreshCw, Trash2 } from "lucide-react";
import { adminApi, backend } from "@/lib/backend";

type AlertRule = {
  id: string;
  alert_name: string;
  keywords: string[];
  sector_id: string | null;
  record_types: string[];
  frequency: "every_15_minutes" | "daily" | "weekly";
  is_active: boolean;
  last_checked_at: string | null;
  created_at: string;
};
const recordTypes = ["business_profile","supplier","manufacturer","producer","importer","exporter","buyer","market_information","trade_data","industry_information","commercial_opportunity","research_finding"];
const label = (value: string) => value.replaceAll("_"," ");

export default function IntelligenceAlertManager({ setNotice }: { setNotice: (n: {kind:"success"|"error"|"info";text:string})=>void }) {
  const [rules,setRules] = useState<AlertRule[]>([]);
  const [sectors,setSectors] = useState<any[]>([]);
  const [loading,setLoading] = useState(true);
  const [saving,setSaving] = useState(false);
  const [form,setForm] = useState({alert_name:"",keywords:"",sector_id:"",record_types:[] as string[],frequency:"daily" as AlertRule["frequency"]});

  async function load() {
    setLoading(true);
    try {
      const [ruleRows,sectorRows] = await Promise.all([
        adminApi.table<AlertRule>("intelligence_alert_rules","select=*&order=created_at.desc"),
        adminApi.table<any>("intelligence_sectors","select=id,name&is_active=eq.true&order=display_order.asc"),
      ]);
      setRules(ruleRows || []);
      setSectors(sectorRows || []);
    } catch (error:any) {
      setNotice({kind:"error",text:error?.message || "Could not load administrator intelligence alerts."});
    } finally { setLoading(false); }
  }
  useEffect(()=>{ void load(); },[]);

  async function createRule(event:React.FormEvent) {
    event.preventDefault();
    const keywords=form.keywords.split(/[\n,;]/).map(x=>x.trim()).filter(Boolean);
    if(!form.alert_name.trim() || (!keywords.length && !form.sector_id && !form.record_types.length)) {
      setNotice({kind:"error",text:"Enter an alert name and at least one matching condition."}); return;
    }
    setSaving(true);
    try {
      await adminApi.insert("intelligence_alert_rules",{
        alert_name:form.alert_name.trim(),keywords,sector_id:form.sector_id || null,
        record_types:form.record_types,frequency:form.frequency,is_active:true,
      });
      setForm({alert_name:"",keywords:"",sector_id:"",record_types:[],frequency:"daily"});
      setNotice({kind:"success",text:"Intelligence alert rule created. Matching published information will be delivered to active customers."});
      await load();
    } catch(error:any) { setNotice({kind:"error",text:error?.message || "Could not create the alert rule."}); }
    finally { setSaving(false); }
  }

  async function toggleRule(rule:AlertRule) {
    try {
      await adminApi.update("intelligence_alert_rules","id=eq."+rule.id,{is_active:!rule.is_active});
      setRules(previous=>previous.map(item=>item.id===rule.id?{...item,is_active:!item.is_active}:item));
    } catch(error:any) { setNotice({kind:"error",text:error?.message || "Could not update the alert rule."}); }
  }

  async function removeRule(rule:AlertRule) {
    try {
      await adminApi.update("intelligence_alert_rules","id=eq."+rule.id,{is_active:false});
      setRules(previous=>previous.map(item=>item.id===rule.id?{...item,is_active:false}:item));
      setNotice({kind:"success",text:"Alert rule disabled. Existing delivery history is preserved."});
    } catch(error:any) { setNotice({kind:"error",text:error?.message || "Could not disable the alert rule."}); }
  }

  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="text-xl font-semibold">Intelligent Alerts</h2><p className="text-sm text-muted-foreground">Configure intelligence alerts centrally. Active customers receive notifications when newly published, verified information matches a rule.</p></div>
      <button type="button" className="btn btn-secondary btn-small" onClick={()=>void load()}><RefreshCw size={14}/> Refresh</button>
    </div>
    <form onSubmit={createRule} className="grid gap-3 rounded-xl border bg-white p-4 sm:grid-cols-2">
      <label className="text-sm">Alert name<input required maxLength={100} className="mt-1 h-10 w-full rounded border px-3" value={form.alert_name} onChange={e=>setForm(p=>({...p,alert_name:e.target.value}))} placeholder="e.g. Ghana cold-chain market updates"/></label>
      <label className="text-sm">Industry sector<select className="mt-1 h-10 w-full rounded border px-2" value={form.sector_id} onChange={e=>setForm(p=>({...p,sector_id:e.target.value}))}><option value="">Any sector</option>{sectors.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
      <label className="text-sm sm:col-span-2">Keywords<textarea rows={2} className="mt-1 w-full rounded border p-2" value={form.keywords} onChange={e=>setForm(p=>({...p,keywords:e.target.value}))} placeholder="cold storage, frozen food, refrigeration"/></label>
      <label className="text-sm">Record types<select className="mt-1 h-10 w-full rounded border px-2" value="" onChange={e=>{const v=e.target.value;if(v&&!form.record_types.includes(v))setForm(p=>({...p,record_types:[...p.record_types,v]}));}}><option value="">Add a record type…</option>{recordTypes.filter(t=>!form.record_types.includes(t)).map(t=><option key={t} value={t}>{label(t)}</option>)}</select><span className="mt-2 flex flex-wrap gap-1">{form.record_types.map(t=><button key={t} type="button" className="rounded-full bg-muted px-2 py-1 text-xs" onClick={()=>setForm(p=>({...p,record_types:p.record_types.filter(x=>x!==t)}))}>{label(t)} ×</button>)}</span></label>
      <label className="text-sm">Alert frequency<select className="mt-1 h-10 w-full rounded border px-2" value={form.frequency} onChange={e=>setForm(p=>({...p,frequency:e.target.value as AlertRule["frequency"]}))}><option value="every_15_minutes">Every 15 minutes</option><option value="daily">Daily</option><option value="weekly">Weekly</option></select></label>
      <div className="sm:col-span-2"><button className="btn btn-primary btn-small" type="submit" disabled={saving}>{saving?"Saving…":<><Plus size={14}/> Create alert rule</>}</button></div>
    </form>
    <div className="space-y-2">
      <h3 className="font-semibold">Configured rules ({rules.length})</h3>
      {loading?<div className="loading">Loading alert rules…</div>:rules.length?rules.map(rule=><article key={rule.id} className="flex flex-wrap items-start justify-between gap-3 rounded-xl border bg-white p-4">
        <div className="min-w-0"><div className="flex items-center gap-2"><Bell size={15}/><b>{rule.alert_name}</b><span className={"rounded-full px-2 py-0.5 text-[11px] "+(rule.is_active?"bg-emerald-50 text-emerald-700":"bg-muted text-muted-foreground")}>{rule.is_active?"Active":"Paused"}</span></div>
          <p className="mt-1 text-xs text-muted-foreground">{rule.keywords?.join(", ") || "No keyword filter"}{rule.sector_id?" · "+(sectors.find(s=>s.id===rule.sector_id)?.name || "Selected sector"):""}{rule.record_types?.length?" · "+rule.record_types.map(label).join(", "):""}</p>
          <p className="mt-1 text-xs text-muted-foreground">{label(rule.frequency)} · {rule.last_checked_at?"Last checked "+new Date(rule.last_checked_at).toLocaleString():"Not checked yet"}</p>
        </div>
        <div className="flex items-center gap-2"><button type="button" className="btn btn-secondary btn-small" onClick={()=>void toggleRule(rule)}>{rule.is_active?"Pause":"Activate"}</button>{rule.is_active&&<button type="button" className="btn btn-ghost btn-small" onClick={()=>void removeRule(rule)}><Trash2 size={14}/> Disable</button>}</div>
      </article>):<div className="empty-state">No administrator alert rules have been configured.</div>}
    </div>
  </div>;
}
