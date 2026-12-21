import { expect, test } from "bun:test";
import { alertIsDue, recordMatchesAlert } from "./marketplace-alerts";

test("new customer alerts are immediately eligible for their first check", () => {
  expect(alertIsDue("daily", null, Date.parse("2026-12-11T12:00:00Z"))).toBe(true);
});

test("daily alerts are not re-run repeatedly during the same day", () => {
  const now = Date.parse("2026-12-11T12:00:00Z");
  expect(alertIsDue("daily", "2026-12-11T00:00:00Z", now)).toBe(false);
  expect(alertIsDue("daily", "2026-12-10T12:00:00Z", now)).toBe(true);
});

test("weekly alerts wait approximately one week between checks", () => {
  const now = Date.parse("2026-12-11T12:00:00Z");
  expect(alertIsDue("weekly", "2026-12-08T12:00:00Z", now)).toBe(false);
  expect(alertIsDue("weekly", "2026-12-04T12:00:00Z", now)).toBe(true);
});

test("alert keywords match published record fields without case sensitivity", () => {
  expect(recordMatchesAlert(
    { title: "New Tema Cold Storage Facility", country: "Ghana" },
    ["cold storage"],
  )).toBe(true);
  expect(recordMatchesAlert(
    { title: "New Tema Cold Storage Facility", country: "Ghana" },
    ["refrigeration", "COLD STORAGE"],
  )).toBe(true);
});

test("an empty keyword list matches only when a separate sector/type filter is used by the caller", () => {
  expect(recordMatchesAlert({ title: "Anything" }, [])).toBe(true);
  expect(recordMatchesAlert({ title: "Anything" }, ["steel supplier"])).toBe(false);
});
