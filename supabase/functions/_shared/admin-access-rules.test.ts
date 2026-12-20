import { expect, test } from "bun:test";
import { adminCodeMatches, deskAccessAllowed } from "./admin-access-rules";
const code = "Amineva-Desk-2026";
test("the correct admin code opens /admin", () => expect(adminCodeMatches(code, code)).toBe(true));
test("a wrong admin code is refused", () => expect(adminCodeMatches("Amineva-Desk-2025", code)).toBe(false));
test("no code is accepted while the admin code is not set", () => expect(adminCodeMatches("", undefined)).toBe(false));
test("a short admin code is never accepted", () => expect(adminCodeMatches("short", "short")).toBe(false));
test("the admin desk can update bookings", () => expect(deskAccessAllowed("PATCH", "appointments")).toBe(true));
test("the admin desk cannot change admin roles", () => expect(deskAccessAllowed("POST", "user_roles")).toBe(false));
test("the admin desk cannot delete bookings", () => expect(deskAccessAllowed("DELETE", "appointments")).toBe(false));

test("the admin desk can manage intelligence records", () => expect(deskAccessAllowed("POST", "intelligence_records") && deskAccessAllowed("PATCH", "intelligence_records") && deskAccessAllowed("GET", "intelligence_records")).toBe(true));
test("the admin desk cannot delete intelligence records", () => expect(deskAccessAllowed("DELETE", "intelligence_records")).toBe(false));
test("the admin desk can manage sectors and sources", () => expect(deskAccessAllowed("POST", "intelligence_sectors") && deskAccessAllowed("PATCH", "intelligence_sources")).toBe(true));
test("the admin desk can manage industry analysis reports, trade records, and business profiles", () =>
  expect(
    deskAccessAllowed("POST", "industry_analysis_reports") &&
      deskAccessAllowed("PATCH", "industry_analysis_reports") &&
      deskAccessAllowed("GET", "market_signals") &&
      deskAccessAllowed("PATCH", "business_investment_profiles"),
  ).toBe(true));
test("the admin desk does not expose removed research engine tables", () =>
  expect(
    deskAccessAllowed("GET", "research_projects") ||
      deskAccessAllowed("POST", "research_findings") ||
      deskAccessAllowed("DELETE", "platform_audit_logs"),
  ).toBe(false));
