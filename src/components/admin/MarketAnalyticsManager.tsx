import React,{useCallback,useEffect,useMemo,useState}from"react";
import{CheckCircle2,Database,LineChart,RefreshCw,ShieldCheck,TrendingUp}from"lucide-react";
import{Button}from"@/components/ui/button";
import{Card,CardContent,CardDescription,CardHeader,CardTitle}from"@/components/ui/card";
import{adminApi}from"@/lib/backend";
type Sector={id:string;name:string};
type RecordRow={id:string;title:string;sector_id:string;geography:string|null;country:string|null};
type EvidenceRow={id:string;record_id:string;claim_text:string;evidence_status:string};
type Observation={id:string;sector_id:string;record_id:string;evidence_id:string;metric_code:string;metric_label:string;period_start:string;value:number;unit:string;geography:string;country:string|null;observation_status:string;created_at:string};
type ForecastRun={id:string;sector_id:string;sector_name:string;metric_code:string;metric_label:string;geography:string;country:string|null;unit:string;history_start:string;history_end:string;observation_count:number;month_count:number;slope_per_month:number;r_squared:number;mae:number;model_version:string;publication_status:string;generated_at:string;reviewed_at:string|null};
type ForecastPoint={id:string;forecast_run_id:string;period_start:string;predicted_value:number;lower_bound:number;upper_bound:number};
const emptyForm={record_id:"",evidence_id:"",metric_label:"",period_start:new Date().toISOString().slice(0,7)+"-01",value:"",unit:"",geography:"",country:""};
const slugMetric=(label:string)=>label.toLowerCase().trim().replace(/[^a-z0-9]+/g,"_").replace(/^_+|_+$/g,"").slice(0,80);
const money=(value:number,unit:string)=>Number(value).toLocaleString(undefined,{maximumFractionDigits:2})+" "+unit;

export default function MarketAnalyticsManager({setNotice}:{setNotice:(notice:{kind:"success"|"error"|"info";text:string})=>void}){
 const[sectors,setSectors]=useState<Sector[]>([]),[records,setRecords]=useState<RecordRow[]>([]),[evidence,setEvidence]=useState<EvidenceRow[]>([]);
 const[observations,setObservations]=useState<Observation[]>([]),[runs,setRuns]=useState<ForecastRun[]>([]),[points,setPoints]=useState<ForecastPoint[]>([]);
 const[form,setForm]=useState(emptyForm),[loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[running,setRunning]=useState(false);
 const load=useCallback(async()=>{
  setLoading(true);
  try{
   const[s,r,e,o,fr,fp]=await Promise.all([
    adminApi.table<Sector>("intelligence_sectors","select=id,name&order=name.asc"),
    adminApi.table<RecordRow>("intelligence_records","select=id,title,sector_id,geography,country&verification_status=eq.verified&publication_status=eq.published&order=title.asc&limit=2000"),
    adminApi.table<EvidenceRow>("intelligence_record_evidence","select=id,record_id,claim_text,evidence_status&evidence_status=eq.accepted&limit=5000"),
    adminApi.table<Observation>("market_metric_observations","select=*&order=period_start.desc&limit=2000"),
    adminApi.table<ForecastRun>("market_metric_forecast_runs","select=*&order=generated_at.desc&limit=500"),
    adminApi.table<ForecastPoint>("market_metric_forecast_points","select=*&order=period_start.asc&limit=3000"),
   ]);
   setSectors(s||[]);setRecords(r||[]);setEvidence(e||[]);setObservations(o||[]);setRuns(fr||[]);setPoints(fp||[]);
  }catch(error:any){setNotice({kind:"error",text:error?.message||"Market analytics could not be loaded. Apply its database migration first."});}
  finally{setLoading(false);}
 },[setNotice]);
 useEffect(()=>{void load();},[load]);
 const selectedRecord=records.find(record=>record.id===form.record_id)||null;
 const recordEvidence=useMemo(()=>evidence.filter(item=>item.record_id===form.record_id&&item.evidence_status==="accepted"),[evidence,form.record_id]);
 const pointsByRun=useMemo(()=>{const map=new Map<string,ForecastPoint[]>();points.forEach(p=>map.set(p.forecast_run_id,[...(map.get(p.forecast_run_id)||[]),p]));return map;},[points]);
 const sectorName=(id:string)=>sectors.find(sector=>sector.id===id)?.name||"Industry";
 function chooseRecord(recordId:string){
  const record=records.find(item=>item.id===recordId),first=evidence.find(item=>item.record_id===recordId&&item.evidence_status==="accepted");
  setForm(value=>({...value,record_id:recordId,evidence_id:first?.id||"",geography:record?.geography||value.geography,country:record?.country||value.country}));
 }
 async function addObservation(event:React.FormEvent){
  event.preventDefault();
  if(!selectedRecord||!form.evidence_id||!form.metric_label.trim()||!form.unit.trim()||!form.period_start||form.value.trim()===""){
   setNotice({kind:"error",text:"Select a verified published record and accepted evidence, then complete the metric and period fields."});return;
  }
  const metricCode=slugMetric(form.metric_label),value=Number(form.value);
  if(metricCode.length<2||!Number.isFinite(value)){setNotice({kind:"error",text:"Enter a descriptive metric name and a valid numeric value."});return;}
  setSaving(true);
  try{
   await adminApi.insert<Observation>("market_metric_observations",{
    sector_id:selectedRecord.sector_id,record_id:selectedRecord.id,evidence_id:form.evidence_id,metric_code:metricCode,
    metric_label:form.metric_label.trim(),period_start:form.period_start.slice(0,7)+"-01",value,unit:form.unit.trim(),
    geography:form.geography.trim()||"Global",country:form.country.trim()||null,observation_status:"approved",
   });
   setForm(value=>({...emptyForm,period_start:value.period_start}));
   setNotice({kind:"success",text:"Historical market observation saved with its accepted evidence reference."});await load();
  }catch(error:any){setNotice({kind:"error",text:error?.message||"The market observation could not be saved."});}
  finally{setSaving(false);}
 }
 async function generateForecasts(){
  setRunning(true);
  try{
   const result=await adminApi.runMarketForecasts(3);
   setNotice({kind:"success",text:String(result?.runs_created||0)+" forecast run(s) created for review; "+String(result?.series_below_data_threshold||0)+" series did not yet meet the historical data threshold."});await load();
  }catch(error:any){setNotice({kind:"error",text:error?.message||"Forecast generation could not complete."});}
  finally{setRunning(false);}
 }
 async function reviewRun(run:ForecastRun,status:"published"|"withdrawn"){
  setSaving(true);
  try{
   await adminApi.update("market_metric_forecast_runs","id=eq."+run.id,{publication_status:status,reviewed_at:new Date().toISOString()});
   setNotice({kind:"success",text:status==="published"?"Market forecast approved and published.":"Forecast withdrawn from public display."});await load();
  }catch(error:any){setNotice({kind:"error",text:error?.message||"Forecast review could not be saved."});}
  finally{setSaving(false);}
 }

 return <div className="space-y-5">
  <div className="flex flex-wrap items-start justify-between gap-3"><div><div className="flex items-center gap-2"><LineChart className="h-5 w-5 text-primary"/><h2 className="text-xl font-semibold">Market Analytics & Predictive Outlooks</h2></div><p className="mt-1 max-w-3xl text-sm text-muted-foreground">Capture source-backed monthly indicators, generate transparent trend projections and review each model output before publication.</p></div><Button variant="outline" onClick={()=>void load()}><RefreshCw className="mr-2 h-4 w-4"/>Refresh</Button></div>
  <div className="grid gap-3 sm:grid-cols-3">
   <Card><CardHeader className="pb-2"><CardDescription>Comparable observations</CardDescription><CardTitle className="text-2xl">{observations.length}</CardTitle></CardHeader><CardContent className="text-xs text-muted-foreground">Stored with accepted evidence and verified published records.</CardContent></Card>
   <Card><CardHeader className="pb-2"><CardDescription>Forecast runs</CardDescription><CardTitle className="text-2xl">{runs.length}</CardTitle></CardHeader><CardContent className="text-xs text-muted-foreground">{runs.filter(run=>run.publication_status==="published").length} published · {runs.filter(run=>run.publication_status==="pending_review").length} awaiting review.</CardContent></Card>
   <Card><CardHeader className="pb-2"><CardDescription>Minimum history</CardDescription><CardTitle className="text-2xl">12 months</CardTitle></CardHeader><CardContent className="text-xs text-muted-foreground">Distinct monthly periods and consistent units per series.</CardContent></Card>
  </div>
  <Card><CardHeader><CardTitle>Record a historical market indicator</CardTitle><CardDescription>Each observation must be tied to accepted source evidence on a verified, published record. Use the same metric name, geography and unit for observations in one time series.</CardDescription></CardHeader><CardContent>
   <form onSubmit={event=>void addObservation(event)} className="grid gap-3 md:grid-cols-2">
    <label className="text-sm md:col-span-2">Verified published record<select className="mt-1 h-10 w-full rounded-md border bg-background px-3 text-sm" value={form.record_id} onChange={event=>chooseRecord(event.target.value)} required><option value="">Select an approved record…</option>{records.map(record=><option key={record.id} value={record.id}>{record.title} · {sectorName(record.sector_id)}</option>)}</select></label>
    <label className="text-sm md:col-span-2">Accepted source evidence<select className="mt-1 h-10 w-full rounded-md border bg-background px-3 text-sm" value={form.evidence_id} onChange={event=>setForm({...form,evidence_id:event.target.value})} required><option value="">Select accepted evidence…</option>{recordEvidence.map(item=><option key={item.id} value={item.id}>{item.claim_text.slice(0,150)}</option>)}</select></label>
    <label className="text-sm">Metric name<input className="mt-1 h-10 w-full rounded-md border bg-background px-3 text-sm" placeholder="e.g. Average wholesale price" value={form.metric_label} onChange={event=>setForm({...form,metric_label:event.target.value})} required/></label>
    <label className="text-sm">Observation month<input type="month" className="mt-1 h-10 w-full rounded-md border bg-background px-3 text-sm" value={form.period_start.slice(0,7)} onChange={event=>setForm({...form,period_start:event.target.value+"-01"})} required/></label>
    <label className="text-sm">Observed value<input type="number" step="any" className="mt-1 h-10 w-full rounded-md border bg-background px-3 text-sm" value={form.value} onChange={event=>setForm({...form,value:event.target.value})} required/></label>
    <label className="text-sm">Unit / currency<input className="mt-1 h-10 w-full rounded-md border bg-background px-3 text-sm" placeholder="e.g. GHS per tonne" value={form.unit} onChange={event=>setForm({...form,unit:event.target.value})} required/></label>
    <label className="text-sm">Geography<input className="mt-1 h-10 w-full rounded-md border bg-background px-3 text-sm" value={form.geography} onChange={event=>setForm({...form,geography:event.target.value})} placeholder="City, region or national market"/></label>
    <label className="text-sm">Country<input className="mt-1 h-10 w-full rounded-md border bg-background px-3 text-sm" value={form.country} onChange={event=>setForm({...form,country:event.target.value})} placeholder="Country"/></label>
    <div className="flex flex-wrap items-center justify-between gap-3 md:col-span-2"><p className="text-xs text-muted-foreground">The database rechecks evidence and publication status when this observation is saved.</p><Button type="submit" disabled={saving||loading}><Database className="mr-2 h-4 w-4"/>{saving?"Saving…":"Save observation"}</Button></div>
   </form>
  </CardContent></Card>
  <Card><CardHeader><CardTitle>Generate and review forecasts</CardTitle><CardDescription>The model groups matching metric, sector, geography, country and unit. It calculates a monthly linear trend and 95% prediction range. Outputs remain private until published below.</CardDescription></CardHeader><CardContent className="flex flex-wrap items-center justify-between gap-3"><div className="text-xs text-muted-foreground"><p>Only accepted-evidence observations linked to currently verified and published records are eligible.</p><p className="mt-1">This is a trend baseline; it does not infer seasonality or guarantee future market conditions.</p></div><Button onClick={()=>void generateForecasts()} disabled={running||loading}><TrendingUp className="mr-2 h-4 w-4"/>{running?"Calculating…":"Generate 3-month forecasts"}</Button></CardContent></Card>
  <Card><CardHeader><CardTitle>Forecast review queue</CardTitle><CardDescription>Check the history, model fit and prediction ranges before approving publication.</CardDescription></CardHeader><CardContent className="space-y-3">
   {runs.map(run=>{const runPoints=pointsByRun.get(run.id)||[];return <div key={run.id} className="rounded-xl border p-4">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-sm font-semibold">{run.metric_label} · {run.geography}{run.country?", "+run.country:""}</p><p className="mt-1 text-xs text-muted-foreground">{sectorName(run.sector_id)} · {run.history_start} to {run.history_end} · {run.month_count} months / {run.observation_count} observations</p><p className="mt-1 text-xs text-muted-foreground">Model {run.model_version} · R² {Number(run.r_squared).toFixed(3)} · MAE {money(Number(run.mae),run.unit)}</p></div><span className="rounded-full bg-muted px-2.5 py-1 text-[10px] font-semibold">{run.publication_status.replaceAll("_"," ")}</span></div>
    <div className="mt-3 grid gap-2 sm:grid-cols-3">{runPoints.map(point=><div key={point.id} className="rounded-lg bg-muted/40 p-3 text-xs"><b>{point.period_start}</b><p className="mt-1">{money(Number(point.predicted_value),run.unit)}</p><p className="text-muted-foreground">95% range: {money(Number(point.lower_bound),run.unit)} – {money(Number(point.upper_bound),run.unit)}</p></div>)}</div>
    {run.publication_status==="pending_review"&&<div className="mt-3 flex flex-wrap justify-end gap-2"><Button size="sm" variant="outline" disabled={saving} onClick={()=>void reviewRun(run,"withdrawn")}>Withdraw</Button><Button size="sm" disabled={saving} onClick={()=>void reviewRun(run,"published")}><CheckCircle2 className="mr-2 h-4 w-4"/>Approve & publish</Button></div>}
    {run.publication_status==="published"&&<div className="mt-3 flex justify-end"><Button size="sm" variant="outline" disabled={saving} onClick={()=>void reviewRun(run,"withdrawn")}>Withdraw from public outlook</Button></div>}
   </div>})}
   {!runs.length&&!loading&&<div className="py-8 text-center text-sm text-muted-foreground"><ShieldCheck className="mx-auto mb-2 h-6 w-6"/>No forecast runs yet. Record a consistent monthly series before generating a forecast.</div>}
  </CardContent></Card>
  <Card><CardHeader><CardTitle>Recent metric observations</CardTitle><CardDescription>Source evidence is retained on every individual observation.</CardDescription></CardHeader><CardContent><div className="max-h-72 space-y-2 overflow-auto">{observations.slice(0,100).map(item=><div key={item.id} className="flex flex-wrap justify-between gap-2 border-b py-2 text-xs"><span>{item.metric_label} · {item.geography} · {item.period_start}</span><b>{money(Number(item.value),item.unit)}</b></div>)}{!observations.length&&<p className="py-5 text-center text-xs text-muted-foreground">No historical metrics have been recorded.</p>}</div></CardContent></Card>
 </div>;
}
