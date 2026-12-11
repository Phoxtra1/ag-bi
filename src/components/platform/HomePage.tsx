import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  Building2,
  Compass,
  Database,
  Download,
  Factory,
  FileText,
  Globe2,
  Handshake,
  Landmark,
  LineChart,
  Search,
  ShieldCheck,
  Sprout,
  Truck,
} from "lucide-react";
import { isInstalledEnvironment } from "@/lib/installPrompt";

export function Brand({ to = "/" }: { to?: string }) {
  return (
    <Link to={to} className="inline-flex items-center gap-2.5 shrink-0">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#241638] text-[#c9b8ff] shadow-sm">
        <Compass size={17} />
      </span>
      <span className="leading-tight">
        <b className="block text-[13px] font-bold tracking-tight text-[#241638]">Info Solutions</b>
        <small className="block text-[9px] uppercase tracking-[0.12em] text-[#6d5b86]">by Amineva Global</small>
      </span>
    </Link>
  );
}

export function HomeHeader({ user }: { user: any }) {
  return (
    <header className="sticky top-0 z-40 border-b border-[#e7e0f0] bg-[#faf9fd]/95 px-4 backdrop-blur sm:px-7">
      <div className="mx-auto flex h-[68px] max-w-7xl items-center justify-between gap-5">
        <Brand to="/" />
        <nav className="hidden items-center gap-7 text-[12px] font-semibold text-[#665a78] lg:flex" aria-label="Main navigation">
          <a href="#platform" className="transition hover:text-[#5935a8]">Platform</a>
          <a href="#sectors" className="transition hover:text-[#5935a8]">Industries</a>
          <a href="#innovation" className="transition hover:text-[#5935a8]">Innovation</a>
          <a href="#institutional" className="transition hover:text-[#5935a8]">Institutional Access</a>
        </nav>
        <div className="flex shrink-0 items-center gap-2">
          <Link
            className="hidden rounded-lg px-3 py-2 text-xs font-semibold text-[#49335f] transition hover:bg-[#f0ebfa] sm:inline-flex"
            to={user ? "/dashboard" : "/login"}
          >
            Customer sign in
          </Link>
          <Link
            className="inline-flex items-center gap-2 rounded-lg bg-[#7650c8] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#5935a8]"
            to={user ? "/directory" : "/signup"}
          >
            Get Started <ArrowRight size={14} />
          </Link>
        </div>
      </div>
    </header>
  );
}

export function PlatformFooter() {
  return (
    <footer className="border-t border-[#3d2c52] bg-[#241638] px-4 py-5 text-[#e7dff0] sm:px-7">
      <div className="mx-auto flex max-w-7xl flex-col justify-between gap-3 text-[11px] sm:flex-row sm:items-center">
        <span>© {new Date().getFullYear()} Info Solutions · Powered by Amineva Global</span>
        <span className="inline-flex items-center gap-2 text-[10px] text-[#c9b8ff]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#42d392]" />
          Evidence-led intelligence · Responsible data governance
        </span>
      </div>
    </footer>
  );
}

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

function appIsInstalled() {
  const matches = (query: string) => typeof window.matchMedia === "function" && window.matchMedia(query).matches;
  return isInstalledEnvironment({
    standalone: matches("(display-mode: standalone)"),
    windowControlsOverlay: matches("(display-mode: window-controls-overlay)"),
    iosStandalone: (window.navigator as Navigator & { standalone?: boolean }).standalone === true,
  });
}

const platformCapabilities = [
  {
    icon: Search,
    title: "Searchable company and supplier intelligence",
    body: "Find published business profiles, suppliers, manufacturers and verified commercial records through a structured directory.",
  },
  {
    icon: Building2,
    title: "Buyer and seller intelligence",
    body: "Understand evidence-backed buyer, seller and supplier relationships across defined industries and markets.",
  },
  {
    icon: Database,
    title: "Datasets and industry reports",
    body: "Access packaged market datasets, verified directories, sector briefs and reports with stated scope and methodology.",
  },
  {
    icon: Bell,
    title: "Customer-specific intelligence alerts",
    body: "Follow selected sectors, record types and keywords and receive relevant updates in the customer workspace.",
  },
];

const innovationPrinciples = [
  {
    icon: ShieldCheck,
    title: "Evidence before publication",
    body: "Source provenance, review status and verification controls help distinguish supported intelligence from unreviewed information.",
  },
  {
    icon: LineChart,
    title: "Predictive analysis with data safeguards",
    body: "Forecasts are only released where historical depth, coverage, source quality and back-testing support a defensible result. Otherwise, the platform presents descriptive trends.",
  },
  {
    icon: Globe2,
    title: "A modular multi-market architecture",
    body: "Industry taxonomies, country coverage, entity profiles and market datasets can be extended without treating every market as the same.",
  },
];

const currentSectors = [
  { icon: Sprout, name: "Agriculture and agribusiness", detail: "Inputs, agro-processing, aggregation and commodity trade." },
  { icon: Truck, name: "Cold chain and refrigeration", detail: "Cold storage, equipment, transport and temperature-controlled supply chains." },
  { icon: Factory, name: "Construction and building materials", detail: "Materials, suppliers, equipment and commercial distribution." },
];

const expansionSectors = [
  "Manufacturing and industrial supply",
  "Wholesale and distribution",
  "Transport and logistics",
  "Energy and infrastructure supply chains",
];

const institutionalUsers = [
  "Government and public agencies",
  "Financial institutions and investors",
  "Development programmes and NGOs",
  "Research institutions and universities",
  "Trade associations and industry bodies",
  "Large enterprises and procurement teams",
];

export function HomePage({ user }: { user: any }) {
  const startTo = user ? "/directory" : "/signup";
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(appIsInstalled);

  useEffect(() => {
    if (appIsInstalled()) {
      setInstalled(true);
      return;
    }

    const displayMode = window.matchMedia?.("(display-mode: standalone)");
    const handleDisplayModeChange = () => {
      if (appIsInstalled()) {
        setInstalled(true);
        setInstallPrompt(null);
      }
    };
    const handleInstallPrompt = (event: Event) => {
      if (appIsInstalled()) return;
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
    };
    const handleInstalled = () => {
      setInstalled(true);
      setInstallPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", handleInstallPrompt);
    window.addEventListener("appinstalled", handleInstalled);
    displayMode?.addEventListener?.("change", handleDisplayModeChange);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleInstallPrompt);
      window.removeEventListener("appinstalled", handleInstalled);
      displayMode?.removeEventListener?.("change", handleDisplayModeChange);
    };
  }, []);

  async function installApp() {
    if (!installPrompt || installed) return;
    const promptEvent = installPrompt;
    setInstallPrompt(null);
    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      if (choice.outcome === "accepted") setInstalled(true);
    } catch {
      // The browser can withdraw its install prompt; the homepage remains usable.
    }
  }

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#faf9fd] text-[#241638]">
      <HomeHeader user={user} />

      <main>
        <section className="relative isolate overflow-hidden bg-[#0b1022] px-4 text-white sm:px-7">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-90"
            style={{
              background:
                "radial-gradient(circle at 78% 28%, rgba(151,117,220,0.25), transparent 28%), radial-gradient(circle at 12% 72%, rgba(54,104,155,0.20), transparent 33%), linear-gradient(120deg, #090e20 0%, #17142f 58%, #261a38 100%)",
            }}
          />
          <div aria-hidden="true" className="pointer-events-none absolute -right-28 -top-36 h-[430px] w-[430px] rounded-full border border-white/10" />
          <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-20 h-[300px] w-[300px] rounded-full border border-white/10" />

          <div className="relative mx-auto grid min-h-[610px] max-w-7xl items-center gap-14 py-20 lg:grid-cols-[1.08fr_.92fr] lg:py-24">
            <div className="max-w-3xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#c9b8ff]/25 bg-white/[0.06] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.17em] text-[#d6c8fa]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#a98ce7]" />
                A business intelligence technology platform
              </div>
              <h1 className="mt-6 max-w-3xl text-4xl font-bold leading-[1.08] tracking-[-0.045em] text-white sm:text-5xl lg:text-[62px]">
                Turn fragmented market information into <span className="text-[#c9b8ff]">commercial intelligence.</span>
              </h1>
              <p className="mt-6 max-w-2xl text-sm leading-7 text-[#d0ccdf] sm:text-base">
                Info Solutions, developed by Amineva Global, structures evidence-backed company, supplier, buyer, trade and industry information into searchable intelligence, market datasets, reports and decision-support services.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  className="inline-flex items-center gap-2 rounded-lg bg-[#8a68d0] px-5 py-3 text-xs font-bold text-white shadow-[0_12px_30px_rgba(118,80,200,0.25)] transition hover:-translate-y-0.5 hover:bg-[#7650c8]"
                  to={startTo}
                >
                  Explore the platform <ArrowRight size={15} />
                </Link>
                <a
                  className="inline-flex items-center gap-2 rounded-lg border border-white/20 bg-white/[0.06] px-5 py-3 text-xs font-semibold text-white transition hover:bg-white/10"
                  href="#institutional"
                >
                  Institutional and enterprise access <ArrowUpRight size={14} />
                </a>
                {!installed && installPrompt && (
                  <button
                    type="button"
                    onClick={() => void installApp()}
                    className="inline-flex items-center gap-2 rounded-lg border border-white/20 px-4 py-3 text-xs font-semibold text-white transition hover:bg-white/10"
                  >
                    <Download size={14} /> Install App
                  </button>
                )}
              </div>
              <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-[10px] font-medium text-[#c9c0d8]">
                <span className="inline-flex items-center gap-2"><ShieldCheck size={14} className="text-[#c9b8ff]" /> Source-aware verification</span>
                <span className="inline-flex items-center gap-2"><Globe2 size={14} className="text-[#c9b8ff]" /> Ghana-first, multi-market design</span>
                <span className="inline-flex items-center gap-2"><Database size={14} className="text-[#c9b8ff]" /> Structured data assets</span>
              </div>
            </div>

            <div className="relative mx-auto w-full max-w-[490px]">
              <div className="rounded-2xl border border-white/15 bg-white/[0.08] p-5 shadow-[0_30px_80px_rgba(0,0,0,0.3)] backdrop-blur-md sm:p-7">
                <div className="flex items-center justify-between border-b border-white/10 pb-4">
                  <div>
                    <div className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#c9b8ff]">Intelligence architecture</div>
                    <div className="mt-1 text-lg font-semibold text-white">From source to decision</div>
                  </div>
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#c9b8ff]/15 text-[#d8cbff]"><Compass size={19} /></span>
                </div>
                <div className="mt-5 grid gap-3">
                  {[
                    ["01", "Source-backed information", "Traceable inputs and evidence review"],
                    ["02", "Structured market intelligence", "Companies, suppliers, buyers and sectors"],
                    ["03", "Commercial intelligence products", "Datasets, reports and recurring access"],
                    ["04", "Decision support and alerts", "Relevant changes, trends and opportunities"],
                  ].map(([number, title, detail]) => (
                    <div key={number} className="flex items-start gap-3 rounded-xl border border-white/10 bg-[#0c1024]/55 p-3.5">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#c9b8ff]/15 text-[10px] font-bold text-[#d9cbff]">{number}</span>
                      <div>
                        <div className="text-xs font-semibold text-white">{title}</div>
                        <div className="mt-1 text-[10px] leading-5 text-[#c4bed2]">{detail}</div>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-4 text-[9px] text-[#c4bed2]">
                  <span>Evidence-led · Modular · Scalable</span>
                  <span className="inline-flex items-center gap-1.5 text-[#c9b8ff]"><span className="h-1.5 w-1.5 rounded-full bg-[#a98ce7]" /> Human-reviewed publication</span>
                </div>
              </div>
              <div className="absolute -bottom-5 -left-4 hidden rounded-xl border border-[#e8ddff]/30 bg-[#faf9fd] px-4 py-3 text-[#382052] shadow-xl sm:block">
                <div className="text-[9px] font-bold uppercase tracking-[0.15em] text-[#8264b2]">Starting point</div>
                <div className="mt-1 text-sm font-bold">Ghana · Multi-sector</div>
              </div>
            </div>
          </div>
        </section>

        <section id="platform" className="scroll-mt-24 px-4 py-20 sm:px-7 lg:py-24">
          <div className="mx-auto max-w-7xl">
            <div className="max-w-2xl">
              <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#7650c8]">The platform</div>
              <h2 className="mt-3 text-3xl font-bold leading-tight tracking-tight text-[#241638] sm:text-4xl">A product platform, not just an information website.</h2>
              <p className="mt-4 text-sm leading-7 text-[#72677f]">
                The value is created by converting reviewed information into reusable commercial assets and recurring customer intelligence—not simply by publishing pages of information.
              </p>
            </div>
            <div className="mt-10 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {platformCapabilities.map(({ icon: Icon, title, body }) => (
                <article key={title} className="rounded-2xl border border-[#e7e0f0] bg-white p-6 shadow-[0_10px_30px_rgba(36,22,56,0.035)]">
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-[#f0ebfa] text-[#6846b5]"><Icon size={19} /></span>
                  <h3 className="mt-5 text-base font-bold leading-snug text-[#241638]">{title}</h3>
                  <p className="mt-2 text-xs leading-6 text-[#756b80]">{body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="sectors" className="scroll-mt-24 border-y border-[#e7e0f0] bg-[#f4f1f9] px-4 py-20 sm:px-7 lg:py-24">
          <div className="mx-auto max-w-7xl">
            <div className="grid gap-12 lg:grid-cols-[.82fr_1.18fr]">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#7650c8]">Sector and geographic scale</div>
                <h2 className="mt-3 text-3xl font-bold leading-tight text-[#241638] sm:text-4xl">Start with real market coverage. Expand with evidence and partners.</h2>
                <p className="mt-4 text-sm leading-7 text-[#72677f]">
                  The current sector foundation covers agriculture and agribusiness, cold chain and refrigeration, and construction and building materials. New sectors and countries are added in stages as reliable sources, local context and verification capacity are established.
                </p>
                <div className="mt-7 rounded-xl border border-[#ded4ee] bg-white p-5">
                  <div className="text-[9px] font-bold uppercase tracking-[0.15em] text-[#7650c8]">Geographic pathway</div>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs font-bold text-[#382052]">
                    <span className="rounded-full bg-[#eee8fb] px-3 py-1.5">Ghana foundation</span>
                    <ArrowRight size={14} className="text-[#8b79a5]" />
                    <span className="rounded-full bg-[#f4f1f9] px-3 py-1.5">West African markets</span>
                    <ArrowRight size={14} className="text-[#8b79a5]" />
                    <span className="rounded-full bg-[#f4f1f9] px-3 py-1.5">Wider African coverage</span>
                  </div>
                  <p className="mt-3 text-[10px] leading-5 text-[#81758e]">Expansion pathway, not a claim that every market is already covered.</p>
                </div>
              </div>
              <div>
                <div className="grid gap-3 sm:grid-cols-3">
                  {currentSectors.map(({ icon: Icon, name, detail }) => (
                    <article key={name} className="rounded-xl border border-[#e7e0f0] bg-white p-5">
                      <Icon size={20} className="text-[#7650c8]" />
                      <h3 className="mt-4 text-sm font-bold leading-snug text-[#241638]">{name}</h3>
                      <p className="mt-2 text-[11px] leading-5 text-[#756b80]">{detail}</p>
                      <span className="mt-4 inline-flex rounded-full bg-[#eee8fb] px-2.5 py-1 text-[9px] font-bold text-[#6846b5]">Current sector foundation</span>
                    </article>
                  ))}
                </div>
                <div className="mt-6 rounded-xl border border-dashed border-[#cbbde1] bg-white/70 p-5">
                  <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#7650c8]">Expansion candidates</div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {expansionSectors.map((sector) => <span key={sector} className="rounded-full border border-[#e7e0f0] bg-white px-3 py-2 text-[10px] font-semibold text-[#5f536e]">{sector}</span>)}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="innovation" className="scroll-mt-24 px-4 py-20 sm:px-7 lg:py-24">
          <div className="mx-auto max-w-7xl">
            <div className="mx-auto max-w-2xl text-center">
              <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#7650c8]">Technology and innovation</div>
              <h2 className="mt-3 text-3xl font-bold leading-tight text-[#241638] sm:text-4xl">Intelligence that is traceable, useful and responsibly analytical.</h2>
              <p className="mt-4 text-sm leading-7 text-[#72677f]">The platform is designed to turn fragmented inputs into governed data assets and decision support, with clear limits on what the evidence can support.</p>
            </div>
            <div className="mt-10 grid gap-4 lg:grid-cols-3">
              {innovationPrinciples.map(({ icon: Icon, title, body }) => (
                <article key={title} className="rounded-2xl border border-[#e7e0f0] bg-white p-7">
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-[#f0ebfa] text-[#6846b5]"><Icon size={19} /></span>
                  <h3 className="mt-5 text-base font-bold text-[#241638]">{title}</h3>
                  <p className="mt-2 text-xs leading-6 text-[#756b80]">{body}</p>
                </article>
              ))}
            </div>
            <div className="mt-5 rounded-xl border border-[#e1d9ec] bg-[#f7f4fc] px-5 py-4 text-[11px] leading-6 text-[#675b76]">
              <strong className="text-[#382052]">Forecasting standard:</strong> A forecast is not generated merely because a dataset exists. Historical depth, regularity, geographic and sector coverage, source quality and out-of-sample validation must meet model-specific thresholds. When they do not, the platform reports observed patterns and data limitations instead of presenting a speculative prediction.
            </div>
          </div>
        </section>

        <section id="institutional" className="scroll-mt-24 bg-[#241638] px-4 py-20 text-white sm:px-7 lg:py-24">
          <div className="mx-auto grid max-w-7xl gap-12 lg:grid-cols-[1fr_.9fr] lg:items-center">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#c9b8ff]">Institutional and enterprise access</div>
              <h2 className="mt-3 text-3xl font-bold leading-tight text-white sm:text-4xl">Intelligence programmes built around organisational decisions.</h2>
              <p className="mt-4 max-w-2xl text-sm leading-7 text-[#d0c7df]">
                Institutions and enterprises can engage around defined sectors, geographies, procurement needs and reporting cycles. Access can be scoped through recurring intelligence products, tailored datasets, commissioned analysis and implementation partnerships.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link to={user ? "/directory?tab=service-request" : "/signup?next=%2Fdirectory%3Ftab%3Dservice-request"} className="inline-flex items-center gap-2 rounded-lg bg-[#8a68d0] px-5 py-3 text-xs font-bold text-white transition hover:bg-[#7650c8]">
                  Discuss institutional access <ArrowRight size={14} />
                </Link>
                <Link to="/login" className="inline-flex items-center gap-2 rounded-lg border border-white/20 px-5 py-3 text-xs font-semibold text-white transition hover:bg-white/10">
                  Existing customer sign in
                </Link>
              </div>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/[0.06] p-6">
              <div className="flex items-center gap-3 border-b border-white/10 pb-4">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#c9b8ff]/15 text-[#d8cbff]"><Landmark size={19} /></span>
                <div>
                  <div className="text-sm font-bold text-white">Potential institutional users</div>
                  <div className="mt-1 text-[10px] text-[#c8bfd7]">Scoped access and partnership conversations</div>
                </div>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {institutionalUsers.map((item) => (
                  <div key={item} className="flex items-start gap-2 text-[11px] leading-5 text-[#e2dceb]">
                    <span className="mt-1 text-[#c9b8ff]">✓</span>{item}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section id="impact" className="px-4 py-20 sm:px-7 lg:py-24">
          <div className="mx-auto max-w-7xl">
            <div className="grid gap-10 lg:grid-cols-[.8fr_1.2fr]">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#7650c8]">Measurable impact</div>
                <h2 className="mt-3 text-3xl font-bold leading-tight text-[#241638] sm:text-4xl">Measure whether intelligence improves real decisions.</h2>
                <p className="mt-4 text-sm leading-7 text-[#72677f]">
                  Impact reporting will use auditable platform and programme indicators. No user counts, market coverage figures or economic outcomes are claimed here without verified measurement.
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {[
                  ["Data quality", "Verified records, source diversity, evidence acceptance and refresh timeliness."],
                  ["Market coverage", "Active sectors, countries, regions and the completeness of each dataset."],
                  ["Commercial use", "Dataset purchases, subscription renewal, report use and institutional engagement."],
                  ["Market connections", "Confirmed buyer-seller relationships, qualified leads and documented outcomes."],
                  ["Customer value", "Alert relevance, response time, repeat usage and customer-reported usefulness."],
                  ["Economic and programme outcomes", "Where partners collect evidence: sourcing time, procurement efficiency and market access outcomes."],
                ].map(([title, body]) => (
                  <article key={title} className="rounded-xl border border-[#e7e0f0] bg-white p-5">
                    <div className="text-xs font-bold text-[#382052]">{title}</div>
                    <p className="mt-2 text-[11px] leading-5 text-[#756b80]">{body}</p>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="border-t border-[#e7e0f0] bg-[#f4f1f9] px-4 py-16 sm:px-7">
          <div className="mx-auto flex max-w-7xl flex-col justify-between gap-7 lg:flex-row lg:items-center">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#7650c8]">Build with us</div>
              <h2 className="mt-2 text-2xl font-bold text-[#241638] sm:text-3xl">A platform for data, research and commercial partnerships.</h2>
              <p className="mt-2 max-w-2xl text-xs leading-6 text-[#756b80]">We welcome discussions with data owners, research organisations, industry associations, market institutions and enterprise partners.</p>
            </div>
            <Link to={user ? "/directory?tab=service-request" : "/signup?next=%2Fdirectory%3Ftab%3Dservice-request"} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-[#7650c8] px-5 py-3 text-xs font-bold text-white transition hover:bg-[#5935a8]">
              Start a partnership conversation <ArrowRight size={14} />
            </Link>
          </div>
        </section>
      </main>

      <PlatformFooter />
    </div>
  );
}
