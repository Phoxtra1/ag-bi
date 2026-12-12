import { expect, test } from "bun:test";
import { deskAccessAllowed } from "./admin-access-rules";

test("the admin desk can update bookings", () => expect(deskAccessAllowed("PATCH", "appointments")).toBe(true));
test("the admin desk cannot change admin roles", () => expect(deskAccessAllowed("POST", "user_roles")).toBe(false));
test("the admin desk cannot delete bookings", () => expect(deskAccessAllowed("DELETE", "appointments")).toBe(false));
test("the admin desk can manage intelligence records", () => expect(deskAccessAllowed("POST", "intelligence_records") && deskAccessAllowed("PATCH", "intelligence_records") && deskAccessAllowed("GET", "intelligence_records")).toBe(true));
test("the admin desk cannot delete intelligence records", () => expect(deskAccessAllowed("DELETE", "intelligence_records")).toBe(false));
test("the admin desk can manage sectors and sources", () => expect(deskAccessAllowed("POST", "intelligence_sectors") && deskAccessAllowed("PATCH", "intelligence_sources")).toBe(true));
test("the admin desk can read acquisition job monitoring", () => expect(deskAccessAllowed("GET", "intelligence_acquisition_jobs")).toBe(true));
test("the admin desk cannot directly write acquisition jobs", () => expect(deskAccessAllowed("POST", "intelligence_acquisition_jobs") || deskAccessAllowed("PATCH", "intelligence_acquisition_jobs")).toBe(false));

test("the admin desk can read and manage entity-record publication links", () => expect(
  deskAccessAllowed("GET", "intelligence_entity_records") &&
  deskAccessAllowed("POST", "intelligence_entity_records") &&
  deskAccessAllowed("PATCH", "intelligence_entity_records")
).toBe(true));
test("the admin desk does not allow public users to manage entity-record publication links", () => expect(
  deskAccessAllowed("DELETE", "intelligence_entity_records")
).toBe(false));

test("the admin desk can record market observations and review forecast runs", () => expect(
  deskAccessAllowed("GET", "market_metric_observations") &&
  deskAccessAllowed("POST", "market_metric_observations") &&
  deskAccessAllowed("GET", "market_metric_forecast_runs") &&
  deskAccessAllowed("PATCH", "market_metric_forecast_runs") &&
  deskAccessAllowed("GET", "market_metric_forecast_points")
).toBe(true));
test("the admin desk cannot directly write forecast points or delete forecast runs", () => expect(
  deskAccessAllowed("POST", "market_metric_forecast_points") ||
  deskAccessAllowed("DELETE", "market_metric_forecast_runs")
).toBe(false));
test("the System Manager can review Market Signals without creating them through the admin desk", () => expect(
  deskAccessAllowed("GET", "market_signal_contributions") &&
  deskAccessAllowed("PATCH", "market_signal_contributions") &&
  !deskAccessAllowed("POST", "market_signal_contributions") &&
  !deskAccessAllowed("DELETE", "market_signal_contributions")
).toBe(true));

test("the System Manager can inspect Dipa jobs and findings but cannot delete research history", () => expect(
  deskAccessAllowed("GET", "research_analysis_jobs") &&
  deskAccessAllowed("GET", "research_findings") &&
  deskAccessAllowed("PATCH", "research_findings") &&
  !deskAccessAllowed("DELETE", "research_analysis_jobs") &&
  deskAccessAllowed("GET", "research_source_health_checks") &&
  deskAccessAllowed("GET", "research_report_versions")
).toBe(true));
