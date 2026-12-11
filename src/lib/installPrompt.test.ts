import { describe, expect, test } from "bun:test";
import { isInstalledEnvironment } from "./installPrompt";

describe("install prompt visibility", () => {
  const browser = { standalone: false, windowControlsOverlay: false, iosStandalone: false };

  test("an uninstalled browser may receive the install prompt", () => {
    expect(isInstalledEnvironment(browser)).toBe(false);
  });

  test("an app launched in standalone mode is already installed", () => {
    expect(isInstalledEnvironment({ ...browser, standalone: true })).toBe(true);
  });

  test("an installed iOS app is already installed", () => {
    expect(isInstalledEnvironment({ ...browser, iosStandalone: true })).toBe(true);
  });

  test("an installed desktop app with window controls is already installed", () => {
    expect(isInstalledEnvironment({ ...browser, windowControlsOverlay: true })).toBe(true);
  });
});
