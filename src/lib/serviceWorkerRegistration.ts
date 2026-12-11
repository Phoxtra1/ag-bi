const PREVIEW_HOST = "id-preview--106f3a40-dd0c-4531-a0aa-61e79b146e79.lovable.app";
const PREVIEW_LABEL = /^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/;

function isPreviewHostname(hostname: string) {
  const host = hostname.toLowerCase();
  const firstLabel = host.split(".")[0];
  const previewDomain = [".lovable.app", ".gpt-eng.com", ".gptengineer.run"].some((domain) => host.endsWith(domain));
  return (
    host === PREVIEW_HOST ||
    (previewDomain && PREVIEW_LABEL.test(firstLabel)) ||
    firstLabel === "project--106f3a40-dd0c-4531-a0aa-61e79b146e79-dev" ||
    host === "lovableproject.com" || host.endsWith(".lovableproject.com") ||
    host === "lovableproject-dev.com" || host.endsWith(".lovableproject-dev.com") ||
    host === "beta.lovable.dev" || host.endsWith(".beta.lovable.dev")
  );
}

function registrationAllowed() {
  if (!import.meta.env.PROD || window.self !== window.top) return false;
  if (new URLSearchParams(window.location.search).get("sw") === "off") return false;
  return !isPreviewHostname(window.location.hostname);
}

async function unregisterAppWorkers() {
  const registrations = await navigator.serviceWorker.getRegistrations();
  await Promise.allSettled(
    registrations
      .filter((registration) => {
        const script = registration.active?.scriptURL || registration.waiting?.scriptURL || registration.installing?.scriptURL;
        return script ? new URL(script).pathname === "/sw.js" : registration.scope === new URL("/", location.origin).href;
      })
      .map((registration) => registration.unregister()),
  );
}

/** Keep installed-app behavior on the published app without caching the Lovable preview. */
export async function registerAppServiceWorker() {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  if (!registrationAllowed()) {
    await unregisterAppWorkers().catch(() => undefined);
    return;
  }
  await navigator.serviceWorker.register("/sw.js").catch(() => undefined);
}
