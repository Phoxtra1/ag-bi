import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Activity, ArrowRight, BellRing, Building2, CheckCircle2, Compass, Database, Download, Globe2, Handshake, Layers, LineChart, ShieldCheck, Sparkles, TrendingUp, type LucideIcon } from "lucide-react";
import { isInstalledEnvironment } from "@/lib/installPrompt";

export function Brand({ to = "/" }: { to?: string }) {
  return <Link to={to} className="inline-flex shrink-0 items-center gap-2.5">
    <span className="grid h-8 w-8 place-items-center rounded-lg bg-[#241638] text-[#c9b8ff] shadow-sm"><Compass size={16} /></span>
    <span className="leading-tight"><b className="block text-[13px] font-bold tracking-tight text-[#241638]">Info Solutions</b><small className="block text-[9px] uppercase tracking-[0.12em] text-[#6d5b86]">by Amineva Global</small></span>
  </Link>;
}

export function HomeHeader({ user }: { user: any }) {
  return <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between border-b border-[#e7e0f0] bg-[#faf9fd]/95 px-4 backdrop-blur sm:px-6 lg:px-10">
    <Brand to="/" />
    <nav className="hidden items-center gap-6 text-xs font-semibold text-[#514465] md:flex" aria-label="Main navigation">
      <a href="#platform" className="hover:text-[#7650c8]">Platform</a><a href="#intelligence" className="hover:text-[#7650c8]">Intelligence</a><Link to="/market-outlook" className="hover:text-[#7650c8]">Market Outlook</Link><a href="#enterprise" className="hover:text-[#7650c8]">Enterprise</a>
    </nav>
    <Link className="inline-flex items-center gap-1.5 rounded-lg bg-[#7650c8] px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#5935a8]" to={user ? "/directory" : "/login"}>Access Platform <ArrowRight size={14} /></Link>
  </header>;
}

export function PlatformFooter() {
  return <footer className="flex min-h-12 flex-wrap items-center justify-between gap-2 border-t border-[#e7e0f0] bg-[#faf9fd] px-4 py-3 text-[11px] text-[#4c3d63] sm:px-6 lg:px-10">
    <span>© {new Date().getFullYear()} Info Solutions · Powered by Amineva Global</span>
    <span className="inline-flex items-center gap-1.5 text-[10px] font-medium text-[#5935a8]"><span className="h-1.5 w-1.5 rounded-full bg-[#24a16e]" /> Evidence-led · Confidentiality protected</span>
  </footer>;
}

type BeforeInstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }> };
function appIsInstalled() {
  const canMatch = typeof window.matchMedia === "function";
  return isInstalledEnvironment({
    standalone: canMatch && window.matchMedia("(display-mode: standalone)").matches,
    windowControlsOverlay: canMatch && window.matchMedia("(display-mode: window-controls-overlay)").matches,
    iosStandalone: (window.navigator as Navigator & { standalone?: boolean }).standalone === true,
  });
}

const platformPillars: Array<{ icon: LucideIcon; title: string; copy: string }> = [
  { icon: Database, title: "Structured market intelligence", copy: "Organised company, supplier, buyer, seller, trade and industry information in a governed intelligence repository." },
  { icon: ShieldCheck, title: "Evidence and verification", copy: "Source provenance, evidence review, verification states and controlled publication distinguish usable intelligence from unverified inputs." },
  { icon: TrendingUp, title: "Analysis and market outlooks", copy: "Historical market indicators can support transparent trend analysis and predictive outlooks when the data passes minimum sufficiency checks." },
  { icon: BellRing, title: "Decision support and alerts", copy: "Searchable profiles, packaged datasets, industry reports and customer-specific alerts make intelligence actionable." },
];
const expansionTiles: Array<{ icon: LucideIcon; title: string; copy: string }> = [
  { icon: Building2, title: "Industry-specific data models", copy: "Sector fields, categories, metrics and workflows can be configured to each market." },
  { icon: Globe2, title: "Country-aware intelligence", copy: "Geography, currency, local source provenance and country-level market coverage." },
  { icon: Handshake, title: "Local implementation partners", copy: "Research bodies, chambers, industry associations and authorised information providers." },
  { icon: Layers, title: "Reusable technology core", copy: "Shared verification, entity resolution, access controls, analytics and product delivery." },
];

export function HomePage({ user }: { user: any }) {
  const startTo = user ? "/directory" : "/login";
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(appIsInstalled);

  useEffect(() => {
    if (appIsInstalled()) { setInstalled(true); return; }
    const displayMode = typeof window.matchMedia === "function" ? window.matchMedia("(display-mode: standalone)") : null;
    const handleDisplayModeChange = () => { if (appIsInstalled()) { setInstalled(true); setInstallPrompt(null); } };
    const handleInstallPrompt = (event: Event) => { if (appIsInstalled()) return; event.preventDefault(); setInstallPrompt(event as BeforeInstallPromptEvent); };
    const handleInstalled = () => { setInstalled(true); setInstallPrompt(null); };
    window.addEventListener("beforeinstallprompt", handleInstallPrompt);
    window.addEventListener("appinstalled", handleInstalled);
    displayMode?.addEventListener("change", handleDisplayModeChange);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleInstallPrompt);
      window.removeEventListener("appinstalled", handleInstalled);
      displayMode?.removeEventListener("change", handleDisplayModeChange);
    };
  }, []);

  async function installApp() {
    if (!installPrompt || installed) return;
    const promptEvent = installPrompt; setInstallPrompt(null);
    try { await promptEvent.prompt(); const choice = await promptEvent.userChoice; if (choice.outcome === "accepted") setInstalled(true); } catch { /* Keep the homepage usable if the browser withdraws its install prompt. */ }
  }

  return <div className="min-h-[100dvh] w-full bg-[#faf9fd] text-[#241638]">
    <HomeHeader user={user} />
    <main>
      <section id="platform" className="relative isolate overflow-hidden bg-[#100b20] px-5 py-20 text-white sm:py-28 lg:px-10" style={{ background: "radial-gradient(circle at 82% 18%, rgba(151,116,222,0.30), transparent 32%), radial-gradient(circle at 8% 90%, rgba(75,92,170,0.28), transparent 38%), linear-gradient(130deg, #100b20 0%, #1d1636 58%, #121c36 100%)" }}>
        <div className="pointer-events-none absolute -right-20 -top-24 h-80 w-80 rounded-full border border-white/10" /><div className="pointer-events-none absolute -right-5 -top-9 h-52 w-52 rounded-full border border-white/10" />
        <div className="mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-[1.12fr_0.88fr]">
          <div className="relative z-10 max-w-3xl">
            <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#c9b8ff]/30 bg-white/5 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-[#d8cbff]"><Sparkles size={13} /> Amineva Global · Intelligence Technology</p>
            <h1 className="text-4xl font-extrabold leading-[1.12] tracking-tight text-white sm:text-5xl lg:text-6xl">Market intelligence built for better commercial decisions.</h1>
            <p className="mt-6 max-w-2xl text-sm leading-7 text-[#d7d1e5] sm:text-base">Info Solutions is a business intelligence technology platform that structures, verifies and analyses market information across industries and geographies—connecting organisations to trusted data, commercial intelligence and decision support.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to={startTo} className="inline-flex items-center gap-2 rounded-lg bg-[#8a66d5] px-5 py-3 text-xs font-bold text-white shadow-lg transition hover:-translate-y-0.5 hover:bg-[#7048c2]">Explore the platform <ArrowRight size={15} /></Link>
              <Link to="/market-outlook" className="inline-flex items-center gap-2 rounded-lg border border-white/25 bg-white/5 px-5 py-3 text-xs font-semibold text-white transition hover:bg-white/10">View market outlook <LineChart size={15} /></Link>
              {!installed && installPrompt && <button type="button" onClick={() => void installApp()} className="inline-flex items-center gap-2 rounded-lg border border-white/20 px-4 py-3 text-xs font-semibold text-white/85 hover:bg-white/10"><Download size={14} /> Install App</button>}
            </div>
            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-[11px] text-[#d7d1e5]">
              <span className="inline-flex items-center gap-2"><ShieldCheck size={14} className="text-[#bda8f5]" /> Source-backed intelligence</span><span className="inline-flex items-center gap-2"><Layers size={14} className="text-[#bda8f5]" /> Structured market data</span><span className="inline-flex items-center gap-2"><Globe2 size={14} className="text-[#bda8f5]" /> Multi-industry, multi-country design</span>
            </div>
          </div>
          <div className="relative mx-auto w-full max-w-lg">
            <div className="rounded-2xl border border-white/15 bg-white/[0.06] p-5 shadow-2xl backdrop-blur sm:p-6">
              <div className="flex items-center justify-between border-b border-white/10 pb-4"><div><p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#c9b8ff]">Intelligence pipeline</p><h2 className="mt-1 text-lg font-bold text-white">From evidence to insight</h2></div><Activity size={22} className="text-[#c9b8ff]" /></div>
              <div className="mt-5 space-y-3">{[
                ["01", "Acquire", "Permitted sources and field intelligence"], ["02", "Verify", "Evidence review and quality controls"],
                ["03", "Structure", "Entities, relationships and datasets"], ["04", "Analyse", "Market indicators, trends and reports"],
                ["05", "Deliver", "Subscriptions, alerts and institutional access"],
              ].map(([number, title, copy]) => <div key={number} className="flex items-center gap-3 rounded-xl border border-white/10 bg-black/10 p-3">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#8a66d5]/20 text-[11px] font-bold text-[#d8cbff]">{number}</span><div className="min-w-0"><p className="text-xs font-bold text-white">{title}</p><p className="mt-0.5 text-[10px] leading-5 text-[#c7bfd8]">{copy}</p></div><CheckCircle2 size={15} className="ml-auto shrink-0 text-[#a99bd2]" />
              </div>)}</div>
              <p className="mt-4 text-[10px] leading-5 text-[#c7bfd8]">A controlled intelligence workflow—not an open, unreviewed directory.</p>
            </div>
          </div>
        </div>
      </section>

      <section id="intelligence" className="px-5 py-16 sm:py-20 lg:px-10"><div className="mx-auto max-w-7xl">
        <div className="max-w-2xl"><p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#7650c8]">The technology</p><h2 className="mt-3 text-3xl font-extrabold tracking-tight text-[#241638] sm:text-4xl">An intelligence system, not just an information website.</h2><p className="mt-4 text-sm leading-7 text-[#6c6278]">The platform combines data acquisition, evidence management, entity intelligence, commercial packaging and analytical delivery in one governed operating model.</p></div>
        <div className="mt-9 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{platformPillars.map(({ icon: Icon, title, copy }) => <article key={title} className="rounded-xl border border-[#e7e0f0] bg-white p-5 shadow-sm">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#f2edfb] text-[#7048c2]"><Icon size={19} /></span><h3 className="mt-4 text-sm font-bold text-[#241638]">{title}</h3><p className="mt-2 text-xs leading-6 text-[#70677c]">{copy}</p>
        </article>)}</div>
      </div></section>

      <section className="border-y border-[#e7e0f0] bg-white px-5 py-16 sm:py-20 lg:px-10"><div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[0.85fr_1.15fr]">
        <div><p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#7650c8]">Sector and geographic expansion</p><h2 className="mt-3 text-3xl font-extrabold tracking-tight text-[#241638]">A repeatable model for new industries and countries.</h2><p className="mt-4 text-sm leading-7 text-[#6c6278]">The intelligence model is designed to add industry-specific data structures, trusted sources, local verification workflows and commercial datasets without rebuilding the platform for every market.</p><p className="mt-3 text-xs leading-6 text-[#81768d]">Coverage expands only as source permissions, reliable contributors and verification capacity are established. Country and industry availability is shown from published data—not assumed.</p></div>
        <div className="grid gap-3 sm:grid-cols-2">{expansionTiles.map(({ icon: Icon, title, copy }) => <div key={title} className="rounded-xl border border-[#e7e0f0] bg-[#faf9fd] p-4"><Icon size={18} className="text-[#7048c2]" /><h3 className="mt-3 text-xs font-bold text-[#241638]">{title}</h3><p className="mt-1 text-[11px] leading-5 text-[#70677c]">{copy}</p></div>)}</div>
      </div></section>

      <section className="px-5 py-16 sm:py-20 lg:px-10"><div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-2">
        <article className="rounded-2xl bg-[#f1ecfa] p-6 sm:p-8"><span className="grid h-10 w-10 place-items-center rounded-xl bg-white text-[#7048c2]"><TrendingUp size={19} /></span><p className="mt-5 text-[10px] font-bold uppercase tracking-[0.18em] text-[#7650c8]">Predictive intelligence</p><h2 className="mt-2 text-2xl font-extrabold text-[#241638]">Forecast only when the evidence is ready.</h2><p className="mt-3 text-xs leading-6 text-[#665c75]">Market outlooks are calculated from approved historical observations. The initial trend model requires at least 12 distinct monthly periods spanning 12 or more months, shows its error measures and prediction range, and remains unpublished until a reviewer approves it.</p><Link to="/market-outlook" className="mt-5 inline-flex items-center gap-2 text-xs font-bold text-[#5935a8] hover:underline">Explore market outlooks <ArrowRight size={14} /></Link></article>
        <article id="enterprise" className="rounded-2xl bg-[#241638] p-6 text-white sm:p-8"><span className="grid h-10 w-10 place-items-center rounded-xl bg-white/10 text-[#c9b8ff]"><Building2 size={19} /></span><p className="mt-5 text-[10px] font-bold uppercase tracking-[0.18em] text-[#c9b8ff]">Institutional and enterprise access</p><h2 className="mt-2 text-2xl font-extrabold text-white">Intelligence built around organisational needs.</h2><p className="mt-3 text-xs leading-6 text-[#d7d1e5]">Institutional access can be scoped around defined sectors, country coverage, research programmes, team seats, recurring updates, tailored datasets and agreed service levels.</p><a href="mailto:rep@amineva.com?subject=Institutional%20and%20Enterprise%20Intelligence%20Access" className="mt-5 inline-flex items-center gap-2 text-xs font-bold text-[#d8cbff] hover:underline">Discuss enterprise access <ArrowRight size={14} /></a></article>
      </div></section>

      <section className="border-y border-[#e7e0f0] bg-white px-5 py-16 sm:py-20 lg:px-10"><div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-2">
        <div><p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#7650c8]">Partnerships and measurable impact</p><h2 className="mt-3 text-3xl font-extrabold tracking-tight text-[#241638]">Technology that institutions can implement and evaluate.</h2><p className="mt-4 text-sm leading-7 text-[#6c6278]">We are open to implementation, research, data provision and commercial distribution partnerships that improve the reach, quality and practical use of trusted market intelligence.</p><a href="mailto:rep@amineva.com?subject=Commercial%20Intelligence%20Partnership" className="mt-5 inline-flex items-center gap-2 text-xs font-bold text-[#5935a8] hover:underline">Discuss a partnership <ArrowRight size={14} /></a></div>
        <div className="grid gap-3 sm:grid-cols-2">{[
          ["Data quality", "Accepted evidence coverage, verification completion and record freshness."], ["Market reach", "Active industries, country coverage and verified profiles by market."],
          ["Commercial value", "Paid access, recurring customers, dataset use and enterprise contracts."], ["Decision impact", "Customer usage, response times, repeat use and documented decisions supported."],
        ].map(([title, copy]) => <div key={title} className="rounded-xl border border-[#e7e0f0] p-4"><h3 className="text-xs font-bold text-[#241638]">{title}</h3><p className="mt-2 text-[11px] leading-5 text-[#70677c]">{copy}</p></div>)}</div>
      </div></section>

      <section className="px-5 py-16 text-center sm:py-20 lg:px-10"><div className="mx-auto max-w-3xl"><p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#7650c8]">Amineva Global · Info Solutions</p><h2 className="mt-3 text-3xl font-extrabold tracking-tight text-[#241638] sm:text-4xl">Build commercial decisions on structured intelligence.</h2><p className="mt-4 text-sm leading-7 text-[#6c6278]">Explore published intelligence, request specialised research or discuss an institutional use case.</p><div className="mt-7 flex flex-wrap justify-center gap-3"><Link to={startTo} className="inline-flex items-center gap-2 rounded-lg bg-[#7650c8] px-5 py-3 text-xs font-bold text-white hover:bg-[#5935a8]">Access the platform <ArrowRight size={14} /></Link><a href="mailto:rep@amineva.com?subject=Info%20Solutions%20Enquiry" className="inline-flex items-center gap-2 rounded-lg border border-[#d9d0e7] bg-white px-5 py-3 text-xs font-bold text-[#4c3d63] hover:bg-[#f6f2fb]">Contact Amineva Global</a></div></div></section>
    </main>
    <PlatformFooter />
  </div>;
}
