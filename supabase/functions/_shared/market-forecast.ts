export type HistoricalObservation = { period_start: string; value: number | string };
export type ForecastPoint = { period_start: string; predicted_value: number; lower_bound: number; upper_bound: number };
export type ForecastResult =
  | { eligible: true; reason: null; history_start: string; history_end: string; observation_count: number; month_count: number; slope_per_month: number; intercept: number; r_squared: number; mae: number; model_version: string; points: ForecastPoint[] }
  | { eligible: false; reason: string; history_start: string | null; history_end: string | null; observation_count: number; month_count: number };
const MODEL_VERSION="monthly-linear-trend-v1";
function monthOrdinal(value:string):number|null{
  if(!/^\d{4}-\d{2}(-\d{2})?$/.test(value))return null;
  const [year,month]=value.slice(0,7).split("-").map(Number);
  if(!Number.isInteger(year)||!Number.isInteger(month)||month<1||month>12)return null;
  return year*12+month-1;
}
function monthDate(ordinal:number):string{return new Date(Date.UTC(Math.floor(ordinal/12),ordinal%12,1)).toISOString().slice(0,10);}
function round(value:number,precision=6):number{const factor=10**precision;return Math.round(value*factor)/factor;}

/** Computes monthly means and an auditable linear trend; duplicate observations per month are averaged. */
export function calculateMonthlyForecast(observations:HistoricalObservation[],horizonMonths=3,minimumMonths=12):ForecastResult{
  const grouped=new Map<number,number[]>();let observationCount=0;
  for(const observation of observations){
    const ordinal=monthOrdinal(String(observation.period_start||""));const value=Number(observation.value);
    if(ordinal===null||!Number.isFinite(value))continue;
    const values=grouped.get(ordinal)||[];values.push(value);grouped.set(ordinal,values);observationCount++;
  }
  const series=[...grouped.entries()].map(([x,values])=>({x,y:values.reduce((sum,value)=>sum+value,0)/values.length})).sort((a,b)=>a.x-b.x);
  const first=series[0]?.x??null,last=series[series.length-1]?.x??null;
  const historyStart=first===null?null:monthDate(first),historyEnd=last===null?null:monthDate(last);
  const monthCount=series.length,requiredMonths=Math.max(12,Math.floor(minimumMonths));
  const spanMonths=first===null||last===null?0:last-first+1;
  if(monthCount<requiredMonths||spanMonths<requiredMonths)return{
    eligible:false,reason:"Insufficient monthly history. At least "+requiredMonths+" distinct monthly periods spanning "+requiredMonths+" calendar months are required.",
    history_start:historyStart,history_end:historyEnd,observation_count:observationCount,month_count:monthCount,
  };
  const horizon=Math.max(1,Math.min(12,Math.floor(horizonMonths))),n=series.length;
  const meanX=series.reduce((sum,p)=>sum+p.x,0)/n,meanY=series.reduce((sum,p)=>sum+p.y,0)/n;
  const sxx=series.reduce((sum,p)=>sum+(p.x-meanX)**2,0);
  if(sxx===0)return{eligible:false,reason:"The historical series has no usable time variation.",history_start:historyStart,history_end:historyEnd,observation_count:observationCount,month_count:monthCount};
  const slope=series.reduce((sum,p)=>sum+(p.x-meanX)*(p.y-meanY),0)/sxx,intercept=meanY-slope*meanX;
  const residuals=series.map(p=>p.y-(intercept+slope*p.x)),sse=residuals.reduce((sum,r)=>sum+r**2,0);
  const sst=series.reduce((sum,p)=>sum+(p.y-meanY)**2,0);
  const rSquared=sst<=Number.EPSILON?(sse<=Number.EPSILON?1:0):Math.max(0,1-sse/sst);
  const mae=residuals.reduce((sum,r)=>sum+Math.abs(r),0)/n,sigma=Math.sqrt(sse/Math.max(1,n-2));
  const points:ForecastPoint[]=[];
  for(let step=1;step<=horizon;step++){
    const x=last!+step,predicted=intercept+slope*x,leverage=Math.sqrt(1+1/n+((x-meanX)**2/sxx)),margin=1.96*sigma*leverage;
    points.push({period_start:monthDate(x),predicted_value:round(predicted),lower_bound:round(predicted-margin),upper_bound:round(predicted+margin)});
  }
  return{eligible:true,reason:null,history_start:historyStart!,history_end:historyEnd!,observation_count:observationCount,month_count:monthCount,
    slope_per_month:round(slope),intercept:round(intercept),r_squared:round(rSquared,4),mae:round(mae),model_version:MODEL_VERSION,points};
}
