import React, { useEffect, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { ArrowRight, Check, Compass, KeyRound, LoaderCircle, MailCheck, RefreshCw } from "lucide-react";
import { backend, getSession } from "@/lib/backend";
import type { Notice } from "./types";

function AuthFrame({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="flex min-h-[100dvh] w-full flex-col items-center justify-center px-4 py-6 text-[#241638]"
      style={{
        background:
          "radial-gradient(circle at 15% 15%, rgba(118,80,200,0.08), transparent 36%), radial-gradient(circle at 85% 85%, rgba(56,32,82,0.07), transparent 40%), #faf9fd",
      }}
    >
      {/* Centered minimal brand mark above deep-mauve card on airy off-white backdrop */}
      <Link to="/" className="mb-6 flex items-center gap-3 text-left">
        <span className="grid h-9 w-9 place-items-center rounded-full bg-[#241638] text-[#c9b8ff] shadow-sm">
          <Compass size={19} />
        </span>
        <span className="leading-tight">
          <b className="block text-sm font-bold tracking-[0.14em] text-[#241638]">INFO SOLUTION</b>
          <small className="block text-[10px] font-semibold tracking-[0.18em] text-[#5935a8]">
            BY AMINEVA GLOBAL
          </small>
        </span>
      </Link>

      {/* Deep mauve focused auth card */}
      <div
        className="relative w-full max-w-[420px] overflow-hidden rounded-2xl border border-[#4a2e72]/70 p-7 text-white shadow-[0_24px_60px_rgba(36,22,56,0.22)]"
        style={{ background: "linear-gradient(160deg, #2b1945 0%, #241638 62%, #1d1130 100%)" }}
      >
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-[2px]"
          style={{ background: "linear-gradient(90deg, transparent 5%, #c9b8ff 50%, transparent 95%)" }}
        />
        {children}
      </div>
    </div>
  );
}

const inputCls =
  "mt-1.5 h-10 w-full rounded-lg border border-[#4a2e72]/75 bg-[#140a22] px-3 text-sm text-white placeholder:text-[#7e6f9d] outline-none transition focus:border-[#9b7be0] focus:ring-1 focus:ring-[#9b7be0]/40";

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
    <AuthFrame>
      <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#c9b8ff]">
        {mode === "login" ? "SECURE INTELLIGENCE ACCESS" : "REGISTER CUSTOMER ACCOUNT"}
      </div>
      <h1 className="mt-1.5 text-[22px] font-bold tracking-tight text-white">
        {mode === "login" ? "Sign in to Info Solution" : "Create your Info Solution account"}
      </h1>
      <p className="mt-1 text-xs text-[#b9add0]">
        {mode === "login"
          ? "Continue to your business intelligence directory."
          : "Access verified business datasets, reports and service requests."}
      </p>

      <form onSubmit={submit} className="mt-5 space-y-3.5">
        {mode === "signup" && (
          <>
            <label className="block text-xs font-semibold text-[#e5dcfa]">
              Full name
              <input
                className={inputCls}
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                autoComplete="name"
                placeholder="Your full name"
              />
            </label>
            <label className="block text-xs font-semibold text-[#e5dcfa]">
              Organisation (optional)
              <input
                className={inputCls}
                value={organization}
                onChange={(e) => setOrganization(e.target.value)}
                autoComplete="organization"
                placeholder="Organisation name"
              />
            </label>
          </>
        )}

        <label className="block text-xs font-semibold text-[#e5dcfa]">
          Email address
          <input
            type="email"
            className={inputCls}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
            placeholder="you@company.com"
          />
        </label>

        <label className="block text-xs font-semibold text-[#e5dcfa]">
          Password
          <div className="relative">
            <input
              type={showPassword ? "text" : "password"}
              className={`${inputCls} pr-14`}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={8}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              placeholder="At least 8 characters"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-[60%] -translate-y-1/2 text-[11px] font-semibold text-[#c9b8ff] hover:text-white"
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
        </label>

        <button
          type="submit"
          disabled={busy || googleBusy}
          className="mt-1 flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#7650c8] text-xs font-bold text-white transition hover:bg-[#8964d8] disabled:opacity-50"
        >
          {busy ? <LoaderCircle size={15} className="spin" /> : null}
          {busy ? "Please wait…" : mode === "login" ? "Sign in securely" : "Create account securely"}
        </button>
      </form>

      <button
        type="button"
        onClick={signInGoogle}
        disabled={busy || googleBusy}
        className="mt-2.5 flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-[#4a2e72]/70 bg-white/[0.04] text-xs font-medium text-[#e5dcfa] transition hover:bg-white/[0.09] disabled:opacity-50"
      >
        {googleBusy ? <LoaderCircle size={14} className="spin" /> : null}
        Continue with Google
      </button>

      <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-4 text-xs text-[#b9add0]">
        <Link
          to={mode === "login" ? `/signup${loc.search}` : `/login${loc.search}`}
          className="font-medium text-[#e5dcfa] hover:text-white"
        >
          {mode === "login" ? "Create account" : "Sign in"}
        </Link>
        <Link to="/forgot-password" className="hover:text-white">
          Forgot password?
        </Link>
      </div>

      <p className="mt-4 text-center text-[10px] uppercase tracking-[0.16em] text-[#8f80ad]">
        PROTECTED ACCESS · INFO SOLUTION
      </p>
    </AuthFrame>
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
    <AuthFrame>
      {verifying ? (
        <div className="py-6 text-center">
          <LoaderCircle size={28} className="spin mx-auto text-[#c9b8ff]" />
          <h1 className="mt-4 text-lg font-bold">Verifying your email…</h1>
          <p className="mt-1 text-xs text-[#b9add0]">Confirming your Info Solution registration token.</p>
        </div>
      ) : verified ? (
        <div className="py-3 text-center">
          <div className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-[#7650c8]/30 text-[#c9b8ff]">
            <Check size={22} />
          </div>
          <div className="mt-4 text-[10px] font-bold uppercase tracking-[0.18em] text-[#c9b8ff]">VERIFIED</div>
          <h1 className="mt-1.5 text-xl font-bold">Email verified</h1>
          <p className="mt-1 text-xs text-[#b9add0]">
            Your Info Solution account{user?.email ? ` (${user.email})` : ""} is confirmed.
          </p>
          <div className="mt-5 flex flex-col gap-2">
            <Link
              to="/directory"
              className="flex h-10 items-center justify-center gap-2 rounded-lg bg-[#7650c8] text-xs font-bold text-white hover:bg-[#8964d8]"
            >
              Enter Information Directory <ArrowRight size={14} />
            </Link>
            <Link
              to="/dashboard"
              className="flex h-9 items-center justify-center rounded-lg border border-[#4a2e72]/70 text-xs font-medium text-[#e5dcfa] hover:bg-white/[0.06]"
            >
              Customer Dashboard
            </Link>
          </div>
        </div>
      ) : (
        <>
          <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#c9b8ff]">EMAIL VERIFICATION</div>
          <h1 className="mt-1.5 text-[22px] font-bold">Confirm your email address</h1>
          <p className="mt-1 text-xs leading-relaxed text-[#b9add0]">
            {errorDesc
              ? `Verification link error: ${errorDesc}. Request a fresh link below.`
              : email
                ? `We sent a verification link to ${email}. Open it to activate your account.`
                : "Open the verification link sent to your email address, or request a new one."}
          </p>

          <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-[#4a2e72]/60 bg-[#150b24] p-3 text-xs text-[#cbbfe2]">
            <MailCheck size={16} className="mt-0.5 shrink-0 text-[#c9b8ff]" />
            <span>Check spam/promotions or resend a fresh Info Solution link below.</span>
          </div>

          {resent ? (
            <div className="mt-4 rounded-lg border border-[#7650c8]/50 bg-[#7650c8]/15 p-3 text-center text-xs text-[#e5dcfa]">
              Verification link dispatched! Check your inbox.
            </div>
          ) : (
            <form className="mt-4 space-y-3" onSubmit={resend}>
              <label className="block text-xs font-semibold text-[#e5dcfa]">
                Registered email address
                <input
                  type="email"
                  className={inputCls}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder="you@company.com"
                />
              </label>
              <button
                type="submit"
                disabled={resending}
                className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#7650c8] text-xs font-bold text-white hover:bg-[#8964d8]"
              >
                {resending ? <LoaderCircle size={14} className="spin" /> : <RefreshCw size={14} />}
                {resending ? "Sending link…" : "Resend verification email"}
              </button>
            </form>
          )}

          <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-4 text-xs text-[#b9add0]">
            <Link to="/login" className="font-medium text-[#e5dcfa] hover:text-white">
              Return to sign in
            </Link>
            <Link to="/signup" className="hover:text-white">
              Create account
            </Link>
          </div>
        </>
      )}
      <p className="mt-4 text-center text-[10px] uppercase tracking-[0.16em] text-[#8f80ad]">
        PROTECTED ACCESS · INFO SOLUTION
      </p>
    </AuthFrame>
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
    <AuthFrame>
      <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#c9b8ff]">ACCOUNT RECOVERY</div>
      <h1 className="mt-1.5 text-[22px] font-bold">Reset your password</h1>
      <p className="mt-1 text-xs text-[#b9add0]">
        Enter your email address to receive a secure recovery link.
      </p>

      {sent ? (
        <div className="mt-5 text-center">
          <div className="mx-auto grid h-10 w-10 place-items-center rounded-full bg-[#7650c8]/30 text-[#c9b8ff]">
            <Check size={20} />
          </div>
          <p className="mt-3 text-xs text-[#e5dcfa]">Follow the secure link sent to {email} to choose a new password.</p>
          <Link
            to="/login"
            className="mt-4 flex h-10 items-center justify-center rounded-lg bg-[#7650c8] text-xs font-bold text-white hover:bg-[#8964d8]"
          >
            Back to sign in
          </Link>
        </div>
      ) : (
        <form className="mt-5 space-y-3.5" onSubmit={submit}>
          <label className="block text-xs font-semibold text-[#e5dcfa]">
            Email address
            <input
              type="email"
              className={inputCls}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="you@company.com"
            />
          </label>
          <button
            type="submit"
            disabled={loading}
            className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#7650c8] text-xs font-bold text-white hover:bg-[#8964d8]"
          >
            {loading ? <LoaderCircle size={15} className="spin" /> : null}
            {loading ? "Sending…" : "Send reset link"}
          </button>
        </form>
      )}

      <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-4 text-xs text-[#b9add0]">
        <Link to="/login" className="font-medium text-[#e5dcfa] hover:text-white">
          Sign in
        </Link>
        <Link to="/signup" className="hover:text-white">
          Create account
        </Link>
      </div>
      <p className="mt-4 text-center text-[10px] uppercase tracking-[0.16em] text-[#8f80ad]">
        PROTECTED ACCESS · INFO SOLUTION
      </p>
    </AuthFrame>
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
    <AuthFrame>
      {done ? (
        <div className="py-3 text-center">
          <div className="mx-auto grid h-10 w-10 place-items-center rounded-full bg-[#7650c8]/30 text-[#c9b8ff]">
            <Check size={20} />
          </div>
          <div className="mt-4 text-[10px] font-bold uppercase tracking-[0.18em] text-[#c9b8ff]">SECURITY UPDATED</div>
          <h1 className="mt-1.5 text-xl font-bold">Password changed</h1>
          <p className="mt-1 text-xs text-[#b9add0]">Your Info Solution password has been updated securely.</p>
          <button
            type="button"
            className="mt-5 flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#7650c8] text-xs font-bold text-white hover:bg-[#8964d8]"
            onClick={() => nav(user ? "/directory" : "/login", { replace: true })}
          >
            {user ? "Open Information Directory" : "Sign in"} <ArrowRight size={14} />
          </button>
        </div>
      ) : !hasSession || linkError ? (
        <>
          <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#c9b8ff]">PASSWORD RESET</div>
          <h1 className="mt-1.5 text-xl font-bold">Recovery link expired or missing</h1>
          <p className="mt-1 text-xs text-[#b9add0]">
            {linkError || "Open this page from your recovery email, or request a new reset link."}
          </p>
          <Link
            to="/forgot-password"
            className="mt-5 flex h-10 w-full items-center justify-center rounded-lg bg-[#7650c8] text-xs font-bold text-white hover:bg-[#8964d8]"
          >
            Request New Reset Link
          </Link>
          <div className="mt-5 border-t border-white/10 pt-4 text-xs text-[#b9add0]">
            <Link to="/login" className="hover:text-white">
              Return to sign in
            </Link>
          </div>
        </>
      ) : (
        <>
          <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#c9b8ff]">SECURE PASSWORD RESET</div>
          <h1 className="mt-1.5 text-[22px] font-bold">Choose a new password</h1>
          <p className="mt-1 text-xs text-[#b9add0]">Set a strong password (at least 8 characters).</p>

          <form className="mt-5 space-y-3.5" onSubmit={submit}>
            <label className="block text-xs font-semibold text-[#e5dcfa]">
              New password
              <div className="relative">
                <input
                  type={showPass ? "text" : "password"}
                  minLength={8}
                  className={`${inputCls} pr-14`}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="new-password"
                  placeholder="At least 8 characters"
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  className="absolute right-3 top-[60%] -translate-y-1/2 text-[11px] font-semibold text-[#c9b8ff]"
                >
                  {showPass ? "Hide" : "Show"}
                </button>
              </div>
            </label>
            <label className="block text-xs font-semibold text-[#e5dcfa]">
              Confirm new password
              <div className="relative">
                <input
                  type={showConfirm ? "text" : "password"}
                  minLength={8}
                  className={`${inputCls} pr-14`}
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  required
                  autoComplete="new-password"
                  placeholder="Re-enter password"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm(!showConfirm)}
                  className="absolute right-3 top-[60%] -translate-y-1/2 text-[11px] font-semibold text-[#c9b8ff]"
                >
                  {showConfirm ? "Hide" : "Show"}
                </button>
              </div>
            </label>
            <button
              type="submit"
              disabled={loading}
              className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#7650c8] text-xs font-bold text-white hover:bg-[#8964d8]"
            >
              {loading ? <LoaderCircle size={15} className="spin" /> : <KeyRound size={14} />}
              {loading ? "Updating…" : "Save new password"}
            </button>
          </form>
        </>
      )}
      <p className="mt-4 text-center text-[10px] uppercase tracking-[0.16em] text-[#8f80ad]">
        PROTECTED ACCESS · INFO SOLUTION
      </p>
    </AuthFrame>
  );
}

export function RequireCustomer({ user, children }: { user: any; children: React.ReactNode }) {
  const loc = useLocation();
  if (!user) {
    return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  }
  return <>{children}</>;
}
