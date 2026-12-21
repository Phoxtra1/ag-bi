import { describe, expect, it } from "bun:test";
import { calculateMonthlyForecast } from "./market-forecast.ts";
function monthlySeries(count:number){return Array.from({length:count},(_,index)=>({period_start:new Date(Date.UTC(2024,index,1)).toISOString().slice(0,10),value:100+index*4}));}
describe("monthly trend forecasts",()=>{
  it("produces a trend and prediction range with at least 12 monthly periods",()=>{
    const result=calculateMonthlyForecast(monthlySeries(18),3);expect(result.eligible).toBe(true);
    if(!result.eligible)return;expect(result.month_count).toBe(18);expect(result.points).toHaveLength(3);expect(result.r_squared).toBe(1);
    expect(result.points[0].lower_bound).toBeLessThanOrEqual(result.points[0].predicted_value);expect(result.points[0].upper_bound).toBeGreaterThanOrEqual(result.points[0].predicted_value);
  });
  it("blocks fewer than 12 distinct monthly periods",()=>{const result=calculateMonthlyForecast(monthlySeries(11),3);expect(result.eligible).toBe(false);if(!result.eligible)expect(result.reason).toContain("At least 12");});
  it("blocks 12 observations that all belong to one month",()=>{const result=calculateMonthlyForecast(Array.from({length:12},(_,i)=>({period_start:"2025-01-01",value:i+1})));expect(result.eligible).toBe(false);});
  it("averages duplicate observations in one month",()=>{const series=monthlySeries(12);series.push({period_start:"2024-01-20",value:120});const result=calculateMonthlyForecast(series,1);expect(result.eligible).toBe(true);if(result.eligible){expect(result.observation_count).toBe(13);expect(result.month_count).toBe(12);}});
  it("ignores invalid dates and non-numeric observations",()=>{const result=calculateMonthlyForecast([...monthlySeries(11),{period_start:"2024-12-01",value:"not-a-number"},{period_start:"2025/01/01",value:20}]);expect(result.eligible).toBe(false);if(!result.eligible)expect(result.month_count).toBe(11);});
});
