import React, { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { Check, LoaderCircle, LockKeyhole } from "lucide-react";
import { backend } from "@/lib/backend";
import { Brand } from "./HomePage";
import type { Notice } from "./types";

function AuthField({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <label className="field">
      <span>
        {label}
        {required && <b> *</b>}
      </span>
      {children}
    </label>
  );
}

export function AuthPage({
  mode,
  user,
  setUser,
  setNotice,
}: {
  mode: "login" | "signup";
  user: any;
  setUser: (u: any) => void;
  setNotice: (n: Notice) => void;
}) {
  const nav = useNavigate();
  const loc = useLocation();
  const nextPath = new URLSearchParams(loc.search).get("next") || "/directory";

  const [name, setName] = useState("");
  const [organization, setOrganization] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);

  if (user) {
    return <Navigate to={nextPath.startsWith("/") ? nextPath : "/directory"} replace />;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "signup") {
        const res = await backend.signUp(email.trim(), password, name.trim());
        if (!res?.access_token) {
          setNotice({
            kind: "success",
            text: "Account created. Check your email to confirm your address, then sign in to enter the Information Directory.",
          });
          nav("/login", { replace: true });
          return;
        }
        if (organization.trim() && res.user?.id) {
          await backend.update("profiles", `id=eq.${res.user.id}`, { organization: organization.trim() }).catch(() => undefined);
        }
        setUser(res.user);
        setNotice({ kind: "success", text: "Account created. Welcome to Amineva Info Solution." });
        nav(nextPath.startsWith("/") ? nextPath : "/directory", { replace: true });
      } else {
        const res = await backend.signIn(email.trim(), password);
        setUser(res.user);
        setNotice({ kind: "success", text: "Signed in to Amineva Info Solution." });
        nav(nextPath.startsWith("/") ? nextPath : "/directory", { replace: true });
      }
    } catch (err: any) {
      setNotice({ kind: "error", text: err.message || "Authentication failed. Check your credentials and try again." });
    } finally {
      setBusy(false);
    }
  }

  async function signInGoogle() {
    setGoogleBusy(true);
    try {
      await backend.oauth("google");
      const current = await backend.user();
      if (current) {
        setUser(current);
        nav(nextPath.startsWith("/") ? nextPath : "/directory", { replace: true });
      }
    } catch (err: any) {
      setNotice({ kind: "error", text: err.message || "Google sign-in could not be completed." });
    } finally {
      setGoogleBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <Brand to="/" />
        <div className="auth-heading">
          <div className="eyebrow">{mode === "login" ? "CUSTOMER ACCESS" : "REGISTER ACCOUNT"}</div>
          <h1>{mode === "login" ? "Sign in to Information Directory." : "Create your Info Solutions account."}</h1>
          <p>
            {mode === "login"
              ? "Sign in to search verified business intelligence, purchase information products, and track commissioned services."
              : "Register an account to access the Information Directory and receive purchased datasets or reports."}
          </p>
        </div>

        <form onSubmit={submit} className="auth-form">
          {mode === "signup" && (
            <>
              <AuthField label="Full name" required>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  autoComplete="name"
                  placeholder="Your full name"
                />
              </AuthField>
              <AuthField label="Company or organisation (optional)">
                <input
                  value={organization}
                  onChange={(e) => setOrganization(e.target.value)}
                  autoComplete="organization"
                  placeholder="Organisation name"
                />
              </AuthField>
            </>
          )}
          <AuthField label="Email address" required>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              placeholder="you@company.com"
            />
          </AuthField>
          <AuthField label="Password" required>
            <div className="password-wrap">
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={8}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                placeholder="At least 8 characters"
              />
              <button type="button" onClick={() => setShowPassword(!showPassword)}>
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
          </AuthField>

          <button type="submit" className="btn btn-primary" disabled={busy || googleBusy}>
            {busy ? <LoaderCircle size={16} className="spin" /> : null}
            {busy ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}
          </button>
        </form>

        <div className="mt-4">
          <button
            type="button"
            onClick={signInGoogle}
            disabled={busy || googleBusy}
            className="btn btn-secondary w-full"
          >
            {googleBusy ? <LoaderCircle size={15} className="spin" /> : null}
            Continue with Google
          </button>
        </div>

        {mode === "login" && (
          <p className="auth-switch">
            <Link to="/forgot-password">Forgot your password?</Link>
          </p>
        )}
        <p className="auth-switch">
          {mode === "login" ? "New to Amineva Info Solution?" : "Already have an account?"}{" "}
          <Link to={mode === "login" ? "/signup" : "/login"}>
            {mode === "login" ? "Create account" : "Sign in"}
          </Link>
        </p>
        <p className="auth-privacy">
          <LockKeyhole size={13} /> Registration is required to protect commercial intelligence and customer entitlements.
        </p>
      </div>
    </div>
  );
}

export function ForgotPasswordPage({ setNotice }: { setNotice: (n: Notice) => void }) {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      await backend.resetPassword(email.trim());
      setSent(true);
      setNotice({ kind: "success", text: "Password reset instructions sent if an account exists for that email." });
    } catch (err: any) {
      setNotice({ kind: "error", text: err.message || "Could not send password reset email." });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <Brand to="/" />
        <div className="auth-heading">
          <div className="eyebrow">ACCOUNT RECOVERY</div>
          <h1>Reset your password.</h1>
          <p>Enter the email address associated with your Amineva Info Solution account.</p>
        </div>
        {sent ? (
          <div className="success-state">
            <span>
              <Check size={26} />
            </span>
            <h2>Check your email</h2>
            <p>Follow the secure recovery link to set a new password.</p>
            <Link to="/login" className="btn btn-primary">
              Back to sign in
            </Link>
          </div>
        ) : (
          <form className="auth-form" onSubmit={submit}>
            <AuthField label="Email address" required>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="you@company.com"
              />
            </AuthField>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? <LoaderCircle size={16} className="spin" /> : null}
              {loading ? "Sending…" : "Send reset link"}
            </button>
          </form>
        )}
        <p className="auth-switch">
          <Link to="/login">Return to sign in</Link>
        </p>
      </div>
    </div>
  );
}

export function ResetPasswordPage({ setNotice }: { setNotice: (n: Notice) => void }) {
  const nav = useNavigate();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) {
      setNotice({ kind: "error", text: "Password must be at least 8 characters." });
      return;
    }
    if (password !== confirm) {
      setNotice({ kind: "error", text: "Passwords do not match." });
      return;
    }
    setLoading(true);
    try {
      await backend.updatePassword(password);
      setNotice({ kind: "success", text: "Password updated. You can now sign in with your new password." });
      nav("/login", { replace: true });
    } catch (err: any) {
      setNotice({ kind: "error", text: err.message || "Could not update password." });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <Brand to="/" />
        <div className="auth-heading">
          <div className="eyebrow">SECURE ACCOUNT UPDATE</div>
          <h1>Choose a new password.</h1>
          <p>Set a new password for your Info Solutions account.</p>
        </div>
        <form className="auth-form" onSubmit={submit}>
          <AuthField label="New password" required>
            <input type="password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} required />
          </AuthField>
          <AuthField label="Confirm new password" required>
            <input type="password" minLength={8} value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
          </AuthField>
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? <LoaderCircle size={16} className="spin" /> : null}
            {loading ? "Updating…" : "Update password"}
          </button>
        </form>
      </div>
    </div>
  );
}

export function RequireCustomer({ user, children }: { user: any; children: React.ReactNode }) {
  const loc = useLocation();
  if (!user) {
    return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  }
  return <>{children}</>;
}
