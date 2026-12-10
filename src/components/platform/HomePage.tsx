import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Building2,
  CalendarDays,
  ClipboardList,
  Compass,
  LayoutDashboard,
  LockKeyhole,
  Search,
  ShieldCheck,
  Snowflake,
  Sprout,
} from "lucide-react";
import { AppShellFrame } from "./AppShellFrame";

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
  const navigate = useNavigate();
  const [prompt, setPrompt] = useState("");
  const startTo = user ? "/directory" : "/login";

  function goToDestination(targetPath: string) {
    if (user) {
      navigate(targetPath);
    } else {
      navigate(`/login?next=${encodeURIComponent(targetPath)}`);
    }
  }

  function handleLaunchSubmit(e: React.FormEvent) {
    e.preventDefault();
    const q = prompt.trim();
    const target = q ? `/directory?q=${encodeURIComponent(q)}` : "/directory";
    goToDestination(target);
  }

  return (
    <AppShellFrame
      homeTo="/"
      headerTitle="Amineva Info Solution"
      headerSubtitle="Business Intelligence Platform"
      headerActions={
        <Link className="btn btn-primary btn-small" to={startTo}>
          Get Started <ArrowRight size={14} />
        </Link>
      }
      topAction={
        <Link
          to={startTo}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#7650c8] px-3 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#5935a8]"
        >
          <Compass size={15} /> Get Started
        </Link>
      }
      sidebarBody={
        <div className="space-y-4">
          <div>
            <p className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-[#c9b8ff]/75">
              Environments
            </p>
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => goToDestination("/directory")}
                className="flex w-full items-center gap-2.5 rounded-lg bg-[#7650c8]/90 px-3 py-2 text-left text-xs font-semibold text-white"
              >
                <Search size={15} /> Information Directory
              </button>
              <button
                type="button"
                onClick={() => goToDestination("/directory?tab=service-request")}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-[#e5dcfa] transition hover:bg-white/10 hover:text-white"
              >
                <ClipboardList size={15} className="text-[#c9b8ff]" /> Service Request
              </button>
              <button
                type="button"
                onClick={() => goToDestination("/directory?tab=service-request&mode=appointment")}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-[#e5dcfa] transition hover:bg-white/10 hover:text-white"
              >
                <CalendarDays size={15} className="text-[#c9b8ff]" /> Appointment Booking
              </button>
              <button
                type="button"
                onClick={() => goToDestination("/dashboard")}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-[#e5dcfa] transition hover:bg-white/10 hover:text-white"
              >
                <LayoutDashboard size={15} className="text-[#c9b8ff]" /> Customer Dashboard
              </button>
            </div>
          </div>

          <div>
            <p className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-[#c9b8ff]/75">
              Core Sectors
            </p>
            <div className="space-y-1">
              {[
                { label: "Cold Chain & Refrigeration", icon: Snowflake },
                { label: "Construction & Materials", icon: Building2 },
                { label: "Agriculture & Supply Chains", icon: Sprout },
              ].map((s) => {
                const Icon = s.icon;
                return (
                  <button
                    key={s.label}
                    type="button"
                    onClick={() => goToDestination("/directory")}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs text-[#d6cde8] transition hover:bg-white/10 hover:text-white"
                  >
                    <Icon size={14} className="shrink-0 text-[#c9b8ff]" />
                    <span className="truncate">{s.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      }
      bottomAccount={{
        name: user ? user.user_metadata?.full_name || user.email || "Account Holder" : "Guest Access",
        subtitle: user ? "Signed in · Settings" : "Sign in or Register",
        settingsTo: user ? "/dashboard?tab=account" : "/login",
      }}
    >
      {/* Centered Antigravity / ChatGPT-style App Stage */}
      <div className="relative flex min-h-full flex-col items-center justify-center overflow-hidden bg-[#241638] px-4 py-10 text-white">
        <div className="dir-stars" />
        <div className="relative z-10 w-full max-w-3xl text-center">
          <div className="mx-auto mb-5 grid h-14 w-14 place-items-center rounded-2xl border border-white/15 bg-white/10 text-[#c9b8ff] shadow-lg">
            <Compass size={28} />
          </div>

          <div className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#c9b8ff]">
            AMINEVA INFO SOLUTION · BUSINESS INTELLIGENCE
          </div>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-5xl">
            What commercial intelligence do you need?
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-[#d9d0ea]">
            Search verified exporters, manufacturers, suppliers and industry intelligence across global markets — or
            commission tailored verification and field research.
          </p>

          {/* Command-style Discovery Composer */}
          <form
            onSubmit={handleLaunchSubmit}
            className="mx-auto mt-8 rounded-2xl border border-white/20 bg-white p-2 text-left shadow-2xl"
          >
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <label className="flex flex-1 items-center gap-3 px-3 py-2 text-[#5c5370]">
                <Search size={18} className="shrink-0 text-[#7650c8]" />
                <input
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="Search exporters, manufacturers, cold chain, construction materials…"
                  className="w-full border-0 bg-transparent text-sm text-[#241638] outline-none placeholder:text-[#8d82a3]"
                />
              </label>
              <button
                type="submit"
                className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#7650c8] px-6 text-xs font-bold text-white transition hover:bg-[#5935a8]"
              >
                {user ? "Open Directory" : "Get Started"} <ArrowRight size={15} />
              </button>
            </div>
          </form>

          {/* Quick Prompt Chips */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            {[
              { label: "Verified Exporters", to: "/directory?q=Exporters" },
              { label: "Cold Chain Intelligence", to: "/directory?q=Cold%20Chain" },
              { label: "Construction Materials", to: "/directory?q=Construction" },
              { label: "Commission Service Request", to: "/directory?tab=service-request" },
              { label: "Book Appointment", to: "/directory?tab=service-request&mode=appointment" },
            ].map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={() => goToDestination(chip.to)}
                className="rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs font-medium text-[#eee7fb] transition hover:bg-white/20"
              >
                {chip.label}
              </button>
            ))}
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-6 text-xs text-[#d6cde8]">
            <span className="inline-flex items-center gap-2">
              <ShieldCheck size={15} className="text-[#c9b8ff]" /> Self-Service Verified Products
            </span>
            <span className="inline-flex items-center gap-2">
              <ClipboardList size={15} className="text-[#c9b8ff]" /> Custom Service Requests
            </span>
            <span className="inline-flex items-center gap-2">
              <LockKeyhole size={15} className="text-[#c9b8ff]" /> Private Customer Dashboard Delivery
            </span>
          </div>
        </div>
      </div>
    </AppShellFrame>
  );
}
