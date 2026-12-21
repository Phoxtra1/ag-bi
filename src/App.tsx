import React, { useCallback, useEffect, useState } from "react";
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Compass, X } from "lucide-react";
import { backend } from "@/lib/backend";
import AdminDashboard from "@/pages/AdminDashboard";
import { HomePage, PlatformFooter } from "@/components/platform/HomePage";
import {
  AuthPage,
  EmailVerificationPage,
  ForgotPasswordPage,
  RequireCustomer,
  ResetPasswordPage,
} from "@/components/platform/AuthPages";
import { InformationDirectory } from "@/components/platform/InformationDirectory";
import { CustomerDashboard } from "@/components/platform/CustomerDashboard";
import { ErrorBoundary } from "@/components/platform/ErrorBoundary";
import type { Notice } from "@/components/platform/types";

function NoticeBar({ notice, clear }: { notice: Notice | null; clear: () => void }) {
  if (!notice) return null;
  return (
    <div className={`notice notice-${notice.kind}`} role="status">
      {notice.text}
      <button onClick={clear} aria-label="Dismiss">
        <X size={15} />
      </button>
    </div>
  );
}

function AppShell() {
  const location = useLocation();
  const path = location.pathname;
  const [user, setUser] = useState<any>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [boot, setBoot] = useState(true);

  useEffect(() => {
    const receiveSuiteMessage = (event: MessageEvent) => {
      if (event.source !== window.parent || event.data?.type !== "AMINEVA_SUITE_SESSION") return;
      backend.acceptSuiteSessionToken(event.data.token);
    };
    window.addEventListener("message", receiveSuiteMessage);
    return () => window.removeEventListener("message", receiveSuiteMessage);
  }, []);

  useEffect(() => {
    let active = true;
    const bootstrapLimit = window.setTimeout(() => {
      if (active) setBoot(false);
    }, 4500);

    backend
      .user()
      .then((nextUser) => { if (active) setUser(nextUser); })
      .catch(() => { if (active) setUser(null); })
      .finally(() => {
        window.clearTimeout(bootstrapLimit);
        if (active) setBoot(false);
      });

    return () => {
      active = false;
      window.clearTimeout(bootstrapLimit);
    };
  }, []);

  const showNotice = useCallback((n: Notice) => {
    setNotice(n);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const requiresSessionBootstrap = [
    "/directory", "/platform", "/dashboard", "/workspace", "/reports", "/admin",
  ].includes(path);

  // Public routes must render without waiting for a possibly stalled session refresh or SSO lookup.
  if (boot && requiresSessionBootstrap) {
    return (
      <div className="boot-screen" role="status" aria-live="polite">
        <div className="brand-mark">
          <Compass />
        </div>
        <span>Amineva Info Solution</span>
      </div>
    );
  }

  const usesOwnLayout = [
    "/",
    "/login",
    "/signup",
    "/verify-email",
    "/forgot-password",
    "/reset-password",
    "/directory",
    "/platform",
    "/dashboard",
    "/workspace",
    "/reports",
    "/admin",
  ].includes(path);

  return (
    <ErrorBoundary resetKey={path}>
      <NoticeBar notice={notice} clear={() => setNotice(null)} />

      <Routes>
        <Route path="/" element={<HomePage user={user} />} />
        <Route path="/market-outlook" element={<Navigate to="/" replace />} />

        {/* Public authentication and account recovery pages */}
        <Route path="/login" element={<AuthPage mode="login" user={user} setUser={setUser} setNotice={showNotice} />} />
        <Route path="/signup" element={<AuthPage mode="signup" user={user} setUser={setUser} setNotice={showNotice} />} />
        <Route
          path="/verify-email"
          element={<EmailVerificationPage user={user} setUser={setUser} setNotice={showNotice} />}
        />
        <Route path="/forgot-password" element={<ForgotPasswordPage setNotice={showNotice} />} />
        <Route
          path="/reset-password"
          element={<ResetPasswordPage user={user} setUser={setUser} setNotice={showNotice} />}
        />

        {/* Customer areas remain protected behind account sign-in */}
        <Route
          path="/directory"
          element={
            <RequireCustomer user={user}>
              <InformationDirectory user={user} setUser={setUser} setNotice={showNotice} />
            </RequireCustomer>
          }
        />
        <Route
          path="/platform"
          element={
            <RequireCustomer user={user}>
              <InformationDirectory user={user} setUser={setUser} setNotice={showNotice} />
            </RequireCustomer>
          }
        />

        <Route
          path="/dashboard"
          element={
            <RequireCustomer user={user}>
              <CustomerDashboard user={user} setUser={setUser} setNotice={showNotice} />
            </RequireCustomer>
          }
        />
        {/* Backward-compatible redirects (never expose "workspace" branding) */}
        <Route path="/workspace" element={<Navigate to={"/dashboard" + location.search} replace />} />
        <Route path="/reports" element={<Navigate to="/dashboard?tab=my-reports" replace />} />
        <Route path="/infoservice" element={<Navigate to="/directory?tab=service-request" replace />} />
        <Route path="/booking" element={<Navigate to="/directory?tab=service-request&mode=appointment" replace />} />
        <Route path="/discover" element={<Navigate to="/directory" replace />} />

        {/* Environment C: System Manager */}
        <Route path="/admin" element={<AdminDashboard setNotice={showNotice} />} />

        <Route
          path="*"
          element={
            <div className="page-wrap">
              <div className="container">
                <div className="empty-state large">
                  <h2>Page not found</h2>
                  <Link to="/" className="btn btn-primary">
                    Return home
                  </Link>
                </div>
              </div>
            </div>
          }
        />
      </Routes>

      {!usesOwnLayout && <PlatformFooter />}
    </ErrorBoundary>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AppShell />
      </BrowserRouter>
    </ErrorBoundary>
  );
}
