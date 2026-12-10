import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Compass, Download, ShieldCheck } from "lucide-react";

export function Brand({ to = "/" }: { to?: string }) {
  return (
    <Link to={to} className="inline-flex items-center gap-2.5 shrink-0">
      <span className="grid h-8 w-8 place-items-center rounded-lg bg-[#382052] text-[#c9b8ff]">
        <Compass size={16} />
      </span>
      <span className="leading-tight">
        <b className="block text-[13px] font-bold tracking-tight text-white">Info Solutions</b>
        <small className="block text-[9px] uppercase tracking-[0.12em] text-[#c9b8ff]/80">by Amineva Global</small>
      </span>
    </Link>
  );
}

export function HomeHeader({ user }: { user: any }) {
  return (
    <header className="flex h-12 shrink-0 items-center justify-between border-b border-white/10 bg-[#1d112d] px-4 sm:px-6">
      <Brand to="/" />
      <Link
        className="inline-flex items-center gap-1.5 rounded-lg bg-[#7650c8] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#5935a8]"
        to={user ? "/directory" : "/login"}
      >
        Get Started
      </Link>
    </header>
  );
}

export function PlatformFooter() {
  return (
    <footer className="flex h-8 shrink-0 items-center justify-between border-t border-white/10 bg-[#1a0f2a] px-4 text-[11px] text-[#e7dff0] sm:px-6">
      <span className="truncate">© {new Date().getFullYear()} Info Solution · Powered by Amineva Global</span>
      <span className="hidden sm:inline-flex items-center gap-1.5 text-[10px] text-[#c9b8ff]">
        <span className="h-1.5 w-1.5 rounded-full bg-[#42d392]" /> Evidence-led · Confidentiality protected
      </span>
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
    <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-[#241638] text-white">
      <HomeHeader user={user} />

      <main className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden px-4">
        <div className="dir-stars" />
        <div className="relative z-10 mx-auto max-w-2xl text-center">
          <div className="mx-auto mb-4 grid h-11 w-11 place-items-center rounded-xl border border-white/15 bg-white/10 text-[#c9b8ff]">
            <Compass size={22} />
          </div>

          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#c9b8ff]">
            AMINEVA INFO SOLUTION
          </p>

          <h1 className="mt-2.5 text-3xl font-bold tracking-tight text-white sm:text-5xl">
            Verified business intelligence for commercial decisions.
          </h1>

          <p className="mx-auto mt-3 max-w-md text-xs leading-relaxed text-[#d9d0ea] sm:text-sm">
            Sign in to explore approved datasets and industry reports, or commission a tailored Service Request.
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link className="btn btn-accent" to={startTo}>
              Get Started <ArrowRight size={15} />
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

          <div className="mt-6 inline-flex items-center gap-2 text-[11px] text-[#c9b8ff]/85">
            <ShieldCheck size={14} /> Registered access · Private Customer Dashboard delivery
          </div>
        </div>
      </main>

      <PlatformFooter />
    </div>
  );
}
