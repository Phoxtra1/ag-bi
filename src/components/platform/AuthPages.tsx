import React, { useEffect, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { ArrowRight, Check, KeyRound, LoaderCircle, LockKeyhole, MailCheck, RefreshCw, ShieldCheck } from "lucide-react";
import { backend, getSession } from "@/lib/backend";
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
            text: "Account created. Verify your email address to unlock the Information Directory.",
          });
          nav(`/verify-email?email=${encodeURIComponent(email.trim())}`, { replace: true });
          return;
        }
        if (organization.trim() && res.user?.id) {
          await backend.update("profiles", `id=eq.${res.user.id}`, { organization: organization.trim() }).catch(() => undefined);
        }
        setUser(res.user);
        setNotice({ kind: "success", text: "Account created. Welcome to Info Solution." });
        nav(nextPath.startsWith("/") ? nextPath : "/directory", { replace: true });
      } else {
        const res = await backend.signIn(email.trim(), password);
        setUser(res.user);
        setNotice({ kind: "success", text: "Signed in to Info Solution." });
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
          <h1>{mode === "login" ? "Sign in to Information Directory." : "Create your Info Solution account."}</h1>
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
          {mode === "login" ? "New to Info Solution?" : "Already have an account?"}{" "}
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

export function EmailVerificationPage({
  user,
  setUser,
  setNotice,
}: {
  user: any;
  setUser: (u: any) => void;
  setNotice: (n: Notice) => void;
}) {
  const loc = useLocation();
  const params = new URLSearchParams(loc.search);
  const initialEmail = params.get("email") || user?.email || "";
  const errorDesc = params.get("error_description") || new URLSearchParams(loc.hash.replace(/^#/, "")).get("error_description");

  const [email, setEmail] = useState(initialEmail);
  const [resending, setResending] = useState(false);
  const [resent, setResent] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [verified, setVerified] = useState(Boolean(user));

  useEffect(() => {
    if (user) {
      setVerified(true);
      return;
    }
    const session = getSession();
    if (session?.access_token) {
      setVerifying(true);
      backend
        .user()
        .then((u) => {
          if (u) {
            setUser(u);
            setVerified(true);
          }
        })
        .catch(() => undefined)
        .finally(() => setVerifying(false));
    }
  }, [user, setUser]);

  async function resend(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) {
      setNotice({ kind: "error", text: "Enter the email address you registered with." });
      return;
    }
    setResending(true);
    try {
      await backend.resendVerification(email.trim());
      setResent(true);
      setNotice({ kind: "success", text: "Verification email sent. Check your inbox and spam folder." });
    } catch (err: any) {
      setNotice({ kind: "error", text: err.message || "Could not resend verification email." });
    } finally {
      setResending(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <Brand to="/" />

        {verifying ? (
          <div className="success-state">
            <span>
              <LoaderCircle size={26} className="spin" />
            </span>
            <h2>Verifying your email…</h2>
            <p>Confirming your Info Solution registration token.</p>
          </div>
        ) : verified ? (
          <div className="success-state">
            <span>
              <Check size={28} />
            </span>
            <div className="eyebrow justify-center">AMINEVA INFO SOLUTION · VERIFIED</div>
            <h2>Email verified</h2>
            <p>
              Your Info Solution account{user?.email ? ` (${user.email})` : ""} is confirmed and ready for the
              Information Directory.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <Link to="/directory" className="btn btn-primary">
                Enter Information Directory <ArrowRight size={15} />
              </Link>
              <Link to="/dashboard" className="btn btn-secondary">
                Customer Dashboard
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div className="auth-heading">
              <div className="eyebrow">EMAIL VERIFICATION</div>
              <h1>Confirm your email address.</h1>
              <p>
                {errorDesc
                  ? `Verification link error: ${errorDesc}. Request a fresh link below.`
                  : email
                    ? `We sent a branded Info Solution verification link to ${email}. Open the link in your inbox to activate your account.`
                    : "Open the verification link sent to your email address, or request a new link below."}
              </p>
            </div>

            <div className="mb-5 flex items-start gap-3 rounded-xl border border-[#e7e0f0] bg-[#f6f3fc] p-4 text-xs text-[#4b3a5a]">
              <MailCheck size={20} className="mt-0.5 shrink-0 text-[#5935a8]" />
              <div>
                <b>Didn’t receive the email?</b>
                <p className="mt-1 leading-relaxed text-[#6e6478]">
                  Check your spam or promotions folder, or resend a fresh verification link below.
                </p>
              </div>
            </div>

            {resent ? (
              <div className="rounded-xl border border-[#d8c8ee] bg-[#f5f1fc] p-4 text-center text-xs text-[#4b2d7f]">
                <b>Verification link dispatched!</b> Check your inbox for an email from Info Solution.
              </div>
            ) : (
              <form className="auth-form" onSubmit={resend}>
                <AuthField label="Registered email address" required>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    placeholder="you@company.com"
                  />
                </AuthField>
                <button type="submit" className="btn btn-primary" disabled={resending}>
                  {resending ? <LoaderCircle size={15} className="spin" /> : <RefreshCw size={15} />}
                  {resending ? "Sending link…" : "Resend verification email"}
                </button>
              </form>
            )}

            <p className="auth-switch">
              Already verified? <Link to="/login">Sign in to continue</Link>
            </p>
          </>
        )}

        <p className="auth-privacy">
          <ShieldCheck size={13} /> Powered by Amineva Global · Account verification protects your data.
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
          <p>Enter the email address associated with your Info Solution account to receive a secure reset link.</p>
        </div>
        {sent ? (
          <div className="success-state">
            <span>
              <Check size={26} />
            </span>
            <h2>Check your email</h2>
            <p>Follow the secure Info Solution recovery link sent to {email} to choose a new password.</p>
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

export function ResetPasswordPage({
  user,
  setUser,
  setNotice,
}: {
  user: any;
  setUser: (u: any) => void;
  setNotice: (n: Notice) => void;
}) {
  const nav = useNavigate();
  const loc = useLocation();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [hasSession, setHasSession] = useState(Boolean(user || getSession()?.access_token));

  const linkError =
    new URLSearchParams(loc.search).get("error_description") ||
    new URLSearchParams(loc.hash.replace(/^#/, "")).get("error_description");

  useEffect(() => {
    if (user || getSession()?.access_token) {
      setHasSession(true);
      return;
    }
    backend
      .user()
      .then((u) => {
        if (u) {
          setUser(u);
          setHasSession(true);
        }
      })
      .catch(() => setHasSession(false));
  }, [user, setUser]);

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
      setDone(true);
      setNotice({ kind: "success", text: "Password updated. You can now continue with your new password." });
    } catch (err: any) {
      setNotice({ kind: "error", text: err.message || "Could not update password. Your recovery link may have expired." });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <Brand to="/" />
        {done ? (
          <div className="success-state">
            <span>
              <Check size={28} />
            </span>
            <div className="eyebrow justify-center">SECURITY UPDATED</div>
            <h2>Password changed</h2>
            <p>Your Info Solution password has been updated securely.</p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => nav(user ? "/directory" : "/login", { replace: true })}
              >
                {user ? "Open Information Directory" : "Sign in"} <ArrowRight size={15} />
              </button>
            </div>
          </div>
        ) : !hasSession || linkError ? (
          <>
            <div className="auth-heading">
              <div className="eyebrow">PASSWORD RESET</div>
              <h1>Recovery link expired or missing.</h1>
              <p>
                {linkError ||
                  "Open this page using the password reset link sent to your email, or request a new reset email."}
              </p>
            </div>
            <Link to="/forgot-password" className="btn btn-primary w-full">
              Request New Reset Link
            </Link>
            <p className="auth-switch">
              <Link to="/login">Return to sign in</Link>
            </p>
          </>
        ) : (
          <>
            <div className="auth-heading">
              <div className="eyebrow">SECURE PASSWORD RESET</div>
              <h1>Choose a new password.</h1>
              <p>Set a strong new password (at least 8 characters) for your Info Solution account.</p>
            </div>
            <form className="auth-form" onSubmit={submit}>
              <AuthField label="New password" required>
                <div className="password-wrap">
                  <input
                    type={showPass ? "text" : "password"}
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    autoComplete="new-password"
                    placeholder="At least 8 characters"
                  />
                  <button type="button" onClick={() => setShowPass(!showPass)}>
                    {showPass ? "Hide" : "Show"}
                  </button>
                </div>
              </AuthField>
              <AuthField label="Confirm new password" required>
                <div className="password-wrap">
                  <input
                    type={showConfirm ? "text" : "password"}
                    minLength={8}
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    required
                    autoComplete="new-password"
                    placeholder="Re-enter password"
                  />
                  <button type="button" onClick={() => setShowConfirm(!showConfirm)}>
                    {showConfirm ? "Hide" : "Show"}
                  </button>
                </div>
              </AuthField>
              <button type="submit" className="btn btn-primary" disabled={loading}>
                {loading ? <LoaderCircle size={16} className="spin" /> : <KeyRound size={15} />}
                {loading ? "Updating password…" : "Save new password"}
              </button>
            </form>
          </>
        )}
        <p className="auth-privacy">
          <LockKeyhole size={13} /> Info Solution · Protected account recovery
        </p>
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
