import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Compass, Database, FileCheck2, LockKeyhole, SearchCheck, ShieldCheck } from "lucide-react";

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
        <span>© {new Date().getFullYear()} Amineva Info Solution · Powered by Amineva Global</span>
        <span className="security-signal">
          <i /> Evidence-led · Confidentiality protected
        </span>
      </div>
    </footer>
  );
}

export function HomePage({ user }: { user: any }) {
  const startTo = user ? "/directory" : "/login";

  return (
    <main className="simple-directory-home">
      <section className="simple-directory-hero">
        <div className="container simple-directory-inner">
          <div className="eyebrow eyebrow-light">AMINEVA INFO SOLUTION · BUSINESS INTELLIGENCE PLATFORM</div>
          <h1>
            Verified business intelligence.
            <br />
            <em>Built for commercial decisions.</em>
          </h1>
          <p>
            Search verified supplier, manufacturer, exporter and industry datasets across target markets — or
            commission bespoke verification and field research delivered directly to your private dashboard.
          </p>
          <div className="simple-directory-actions">
            <Link className="btn btn-accent" to={startTo}>
              Get Started <ArrowRight size={16} />
            </Link>
          </div>
          <div className="mt-7 flex flex-wrap gap-6 text-xs text-[#d6cde8]">
            <span className="inline-flex items-center gap-2">
              <ShieldCheck size={15} className="text-[#c9b8ff]" /> Source-provenance &amp; verification tracked
            </span>
            <span className="inline-flex items-center gap-2">
              <LockKeyhole size={15} className="text-[#c9b8ff]" /> Customer-entitled delivery
            </span>
          </div>
        </div>
      </section>

      <section className="simple-directory-content">
        <div className="container">
          <div className="simple-directory-heading">
            <span className="eyebrow">HOW THE PRODUCT WORKS</span>
            <h2>One connected intelligence ecosystem.</h2>
          </div>

          <div className="simple-directory-grid">
            <article>
              <span>01 · SELF-SERVICE DIRECTORY</span>
              <h3>Discover &amp; Purchase Intelligence</h3>
              <p>
                Sign in to explore the Information Directory across Cold Chain &amp; Refrigeration, Construction &amp;
                Building Materials, Agriculture &amp; Agribusiness Supply Chains, and expanding markets.
              </p>
            </article>
            <article>
              <span>02 · SERVICE REQUESTS</span>
              <h3>Commission Tailored Research</h3>
              <p>
                Need an overseas manufacturer identified, a company verified, or a bespoke feasibility study? Submit a
                Service Request directly from the directory for quotation and fulfilment.
              </p>
            </article>
            <article>
              <span>03 · CUSTOMER DASHBOARD</span>
              <h3>Secure Entitlement Delivery</h3>
              <p>
                Once your purchase or commissioned service payment is confirmed, your Customer Dashboard unlocks access
                to your datasets, verified reports, transactions and deliverables.
              </p>
            </article>
          </div>

          <div className="mt-8 grid gap-4 md:grid-cols-3">
            <div className="flex items-start gap-3 rounded-xl border border-[#e9e5eb] bg-white p-5">
              <Database size={20} className="mt-0.5 shrink-0 text-[#5935a8]" />
              <div>
                <h4 className="text-sm font-semibold text-[#252b3a]">Central Intelligence Database</h4>
                <p className="mt-1 text-xs leading-relaxed text-[#777482]">
                  Structured business, trade, supplier and industry records governed by source checking and review dates.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-xl border border-[#e9e5eb] bg-white p-5">
              <SearchCheck size={20} className="mt-0.5 shrink-0 text-[#5935a8]" />
              <div>
                <h4 className="text-sm font-semibold text-[#252b3a]">Verified vs Unverified Clarity</h4>
                <p className="mt-1 text-xs leading-relaxed text-[#777482]">
                  Every commercial product reflects underlying verification status and source provenance without fabricated listings.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-xl border border-[#e9e5eb] bg-white p-5">
              <FileCheck2 size={20} className="mt-0.5 shrink-0 text-[#5935a8]" />
              <div>
                <h4 className="text-sm font-semibold text-[#252b3a]">Private Account Delivery</h4>
                <p className="mt-1 text-xs leading-relaxed text-[#777482]">
                  Each customer receives access strictly to their own paid information products, subscriptions and commissioned reports.
                </p>
              </div>
            </div>
          </div>

          <div className="simple-directory-bottom">
            <span>Ready to search verified industry records or commission research?</span>
            <Link to={startTo}>
              Get Started <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
