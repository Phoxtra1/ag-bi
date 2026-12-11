import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Compass, Download, ShieldCheck } from "lucide-react";
import { isInstalledEnvironment } from "@/lib/installPrompt";

export function Brand({ to = "/" }: { to?: string }) {
  return (
    <Link to={to} className="inline-flex items-center gap-2.5 shrink-0">
      <span className="grid h-8 w-8 place-items-center rounded-lg bg-[#241638] text-[#c9b8ff] shadow-sm">
        <Compass size={16} />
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
    <header className="flex h-12 shrink-0 items-center justify-between border-b border-[#e7e0f0] bg-[#faf9fd] px-4 sm:px-6">
      <Brand to="/" />
      <Link
        className="inline-flex items-center gap-1.5 rounded-lg bg-[#7650c8] px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#5935a8]"
        to={user ? "/directory" : "/login"}
      >
        Get Started
      </Link>
    </header>
  );
}

export function PlatformFooter() {
  return (
    <footer className="flex h-8 shrink-0 items-center justify-between border-t border-[#e7e0f0] bg-[#faf9fd] px-4 text-[11px] text-[#4c3d63] sm:px-6">
      <span className="truncate">© {new Date().getFullYear()} Info Solution · Powered by Amineva Global</span>
      <span className="hidden sm:inline-flex items-center gap-1.5 text-[10px] font-medium text-[#5935a8]">
        <span className="h-1.5 w-1.5 rounded-full bg-[#24a16e]" /> Evidence-led · Confidentiality protected
      </span>
    </footer>
  );
}

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

function appIsInstalled() {
  return isInstalledEnvironment({
    standalone: window.matchMedia("(display-mode: standalone)").matches,
    windowControlsOverlay: window.matchMedia("(display-mode: window-controls-overlay)").matches,
    iosStandalone: (window.navigator as Navigator & { standalone?: boolean }).standalone === true,
  });
}

export function HomePage({ user }: { user: any }) {
  const startTo = user ? "/directory" : "/login";
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(appIsInstalled);

  useEffect(() => {
    if (appIsInstalled()) {
      setInstalled(true);
      return;
    }

    const displayMode = window.matchMedia("(display-mode: standalone)");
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
    displayMode.addEventListener("change", handleDisplayModeChange);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleInstallPrompt);
      window.removeEventListener("appinstalled", handleInstalled);
      displayMode.removeEventListener("change", handleDisplayModeChange);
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
      // The browser can withdraw its install prompt; keep the homepage usable.
    }
  }

  return (
    <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-[#faf9fd]">
      <HomeHeader user={user} />

      {/* Deep starlit night sky hero with glowing crescent moon and mountain silhouette */}
      <main
        className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden px-4 text-white"
        style={{
          background:
            "radial-gradient(circle at 80% 22%, rgba(201,184,255,0.16), transparent 36%), radial-gradient(circle at 18% 68%, rgba(58,95,168,0.2), transparent 44%), linear-gradient(180deg, #050917 0%, #0b1229 52%, #131836 100%)",
        }}
      >
        {/* Twinkling animated stars */}
        <div className="dir-stars" />

        {/* Luminous Moon & Halo */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-[10%] top-[12%] h-20 w-20 sm:h-24 sm:w-24 rounded-full"
          style={{
            background: "radial-gradient(circle at 35% 35%, #ffffff 0%, #ede8ff 48%, #bda8f5 100%)",
            boxShadow:
              "0 0 38px 10px rgba(215, 200, 255, 0.28), 0 0 95px 28px rgba(130, 110, 220, 0.16)",
          }}
        >
          <span
            className="absolute right-2 top-1.5 h-16 w-16 sm:h-20 sm:w-20 rounded-full opacity-90"
            style={{ background: "radial-gradient(circle at 60% 40%, #090f24 30%, transparent 78%)" }}
          />
        </div>

        {/* Distant night mountain horizon */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1440 160"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-20 w-full sm:h-28"
        >
          <path
            d="M0,160 L0,115 L140,70 L290,118 L455,52 L630,108 L800,64 L980,115 L1160,48 L1315,96 L1440,68 L1440,160 Z"
            fill="#070b1a"
            fillOpacity="0.88"
          />
          <path
            d="M0,160 L0,132 L180,96 L360,136 L550,88 L740,130 L930,92 L1130,134 L1295,98 L1440,124 L1440,160 Z"
            fill="#040712"
          />
        </svg>

        <div className="relative z-10 mx-auto max-w-2xl text-center">
          <div className="mx-auto mb-4 grid h-11 w-11 place-items-center rounded-xl border border-white/15 bg-white/10 text-[#d8cbff] backdrop-blur-sm">
            <Compass size={22} />
          </div>

          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#cbb8ff]">
            AMINEVA INFO SOLUTION
          </p>

          <h1 className="mt-2.5 text-3xl font-bold tracking-tight text-white sm:text-5xl">
            Verified business intelligence for commercial decisions.
          </h1>

          <p className="mx-auto mt-3 max-w-md text-xs leading-relaxed text-[#cfd7ea] sm:text-sm">
            Sign in to explore approved datasets and industry reports, or commission a tailored Service Request.
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              className="inline-flex items-center gap-2 rounded-lg bg-[#7650c8] px-6 py-3 text-xs font-bold text-white shadow-[0_10px_28px_rgba(118,80,200,0.45)] transition hover:-translate-y-0.5 hover:bg-[#5935a8]"
              to={startTo}
            >
              Get Started <ArrowRight size={15} />
            </Link>
            {!installed && installPrompt && (
              <button
                type="button"
                onClick={() => void installApp()}
                className="inline-flex items-center gap-2 rounded-lg border border-white/25 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white backdrop-blur-sm transition hover:bg-white/20"
              >
                <Download size={14} /> Install App
              </button>
            )}
          </div>

          <div className="mt-6 inline-flex items-center gap-2 text-[11px] text-[#cfd7ea]/85">
            <ShieldCheck size={14} className="text-[#c9b8ff]" /> Registered access · Private Customer Dashboard delivery
          </div>
        </div>
      </main>

      <PlatformFooter />
    </div>
  );
}
