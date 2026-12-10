import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Compass, Download, ShieldCheck } from "lucide-react";

export function Brand({ to = "/" }: { to?: string }) {
  return (
    <Link to={to} className="brand">
      <span className="brand-mark">
        <Compass size={22} />
      </span>
      <span>
        <b>Info Solutions</b>
        <small>by Amineva Global</small>
      </span>
    </Link>
  );
}

export function HomeHeader({ user }: { user: any }) {
  return (
    <header className="site-header simple-site-header">
      <div className="container header-inner">
        <Brand to="/" />
        <div className="header-actions">
          <Link className="btn btn-primary btn-small" to={user ? "/directory" : "/login"}>
            Get Started
          </Link>
        </div>
      </div>
    </header>
  );
}

export function PlatformFooter() {
  return (
    <footer className="simple-footer">
      <div className="container">
        <span>© {new Date().getFullYear()} Info Solution · Powered by Amineva Global</span>
        <span className="security-signal">
          <i /> Evidence-led · Confidentiality protected
        </span>
      </div>
    </footer>
  );
}

export function HomePage({ user }: { user: any }) {
  const startTo = user ? "/directory" : "/login";
  const [installPrompt, setInstallPrompt] = useState<any>(null);

  useEffect(() => {
    const handler = (e: any) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  async function installApp() {
    if (!installPrompt) return;
    await installPrompt.prompt();
    setInstallPrompt(null);
  }

  return (
    <main className="relative flex min-h-[calc(100dvh-124px)] items-center justify-center overflow-hidden bg-[#241638] px-4 py-12 text-white">
      <div className="dir-stars" />
      <div className="relative z-10 mx-auto max-w-2xl text-center">
        <div className="mx-auto mb-5 grid h-12 w-12 place-items-center rounded-2xl border border-white/15 bg-white/10 text-[#c9b8ff]">
          <Compass size={24} />
        </div>

        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#c9b8ff]">
          AMINEVA INFO SOLUTION
        </p>

        <h1 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-5xl">
          Verified business intelligence for commercial decisions.
        </h1>

        <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-[#d9d0ea]">
          Sign in to search verified datasets and industry reports, or submit a tailored Service Request.
        </p>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <Link className="btn btn-accent" to={startTo}>
            Get Started <ArrowRight size={16} />
          </Link>
          {installPrompt && (
            <button
              type="button"
              onClick={() => void installApp()}
              className="btn btn-outline-light btn-small"
            >
              <Download size={14} /> Install App
            </button>
          )}
        </div>

        <div className="mt-8 inline-flex items-center gap-2 text-xs text-[#c9b8ff]/90">
          <ShieldCheck size={14} /> Registered access · Private Customer Dashboard delivery
        </div>
      </div>
    </main>
  );
}
