import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";

export type AuthUser = { id: string; name: string; email: string; role: string };
export type AuthSession = { token: string; user: AuthUser };
type AuthResult = { data?: { accessToken: string; user: AuthUser }; error?: { message?: string } };
type Props = {
  appName: string;
  allowedRoles: string[];
  allowRegistration?: boolean;
  initialOpen?: boolean;
  session?: AuthSession | null;
  onAuthenticated?: (session: AuthSession) => void;
  onSignedOut?: () => void;
};
type AuthMode = "login" | "register" | "forgot" | "reset";

const API_URL = (import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? "http://localhost:4000" : "")).replace(/\/$/, "");
const refreshLock = "vox-one-auth-refresh";

async function withRefreshLock<T>(task: () => Promise<T>): Promise<T> {
  const lockManager = (navigator as Navigator & { locks?: { request: <R>(name: string, callback: () => Promise<R>) => Promise<R> } }).locks;
  return lockManager ? lockManager.request(refreshLock, task) : task();
}

export default function AuthPanel({ appName, allowedRoles, allowRegistration = false, initialOpen = false, session = null, onAuthenticated, onSignedOut }: Props) {
  const [open, setOpen] = useState(initialOpen);
  const [mode, setMode] = useState<AuthMode>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const allowedRoleKey = allowedRoles.join("|");
  const clientId = appName.toLowerCase().includes("management") ? "management" : appName.toLowerCase().includes("employee") ? "workspace" : "customer";
  const activeUser = session?.user ?? user;
  const activeToken = session?.token ?? token;
  const onAuthRef = useRef(onAuthenticated);
  const onSignOutRef = useRef(onSignedOut);
  const restoredOnceRef = useRef(false);
  const lastRefreshAtRef = useRef(Date.now());
  onAuthRef.current = onAuthenticated;
  onSignOutRef.current = onSignedOut;

  const restoreSession = useCallback(async () => {
    try {
      const response = await withRefreshLock(() => fetch(`${API_URL}/api/v1/auth/refresh`, { method: "POST", credentials: "include", headers: { "X-VOX-Client": clientId } }));
      if (!response.ok) {
        if (response.status === 401) { setToken(null); setUser(null); onSignOutRef.current?.(); }
        return;
      }
      const result = (await response.json()) as AuthResult;
      if (!result.data || !allowedRoleKey.split("|").includes(result.data.user.role)) {
        setToken(null); setUser(null); onSignOutRef.current?.();
        await fetch(`${API_URL}/api/v1/auth/logout`, { method: "POST", credentials: "include", headers: { "X-VOX-Client": clientId } });
        return;
      }
      lastRefreshAtRef.current = Date.now();
      const next = { token: result.data.accessToken, user: result.data.user };
      setToken(next.token); setUser(next.user); onAuthRef.current?.(next);
    } catch {
      // A network failure should not erase an otherwise active in-memory session.
    }
  }, [allowedRoleKey, clientId]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const incomingToken = params.get("resetToken");
    if (incomingToken) {
      setResetToken(incomingToken); setMode("reset"); setOpen(true);
    }
    if (!session && !restoredOnceRef.current) {
      restoredOnceRef.current = true;
      void restoreSession();
    }
  }, [session, restoreSession]);

  useEffect(() => {
    const openAuth = () => setOpen(true);
    window.addEventListener("vox:open-auth", openAuth);
    return () => window.removeEventListener("vox:open-auth", openAuth);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  useEffect(() => {
    if (!activeToken) return;
    lastRefreshAtRef.current = Date.now();
    const timer = window.setInterval(() => { void restoreSession(); }, 8 * 60 * 1000);
    const onVisible = () => {
      if (document.visibilityState === "visible" && Date.now() - lastRefreshAtRef.current > 5 * 60 * 1000) {
        void restoreSession();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [activeToken, restoreSession]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage(""); setErrorMsg("");
    try {
      if (mode === "forgot") {
        const response = await fetch(`${API_URL}/api/v1/auth/password-reset/request`, {
          method: "POST", credentials: "include", headers: { "Content-Type": "application/json", "X-VOX-Client": clientId },
          body: JSON.stringify({ email }),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error?.message || "Could not request a password reset.");
        setMessage(result.data?.message || "If an account exists for that email, a reset link will be sent.");
        return;
      }
      if (mode === "reset") {
        const response = await fetch(`${API_URL}/api/v1/auth/password-reset/confirm`, {
          method: "POST", credentials: "include", headers: { "Content-Type": "application/json", "X-VOX-Client": clientId },
          body: JSON.stringify({ token: resetToken, password }),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error?.message || "Could not reset your password.");
        setPassword(""); setMessage(result.data?.message || "Password changed. Please sign in.");
        setMode("login"); setResetToken(""); setToken(null); setUser(null); onSignedOut?.();
        const params = new URLSearchParams(window.location.search); params.delete("resetToken");
        const query = params.toString();
        window.history.replaceState({}, "", window.location.pathname + (query ? `?${query}` : "") + window.location.hash);
        return;
      }

      const response = await fetch(`${API_URL}/api/v1/auth/${mode}`, {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json", "X-VOX-Client": clientId },
        body: JSON.stringify(mode === "register" ? { name, email, password } : { email, password }),
      });
      const result = (await response.json()) as AuthResult;
      if (!response.ok || !result.data) throw new Error(result.error?.message || "Unable to sign in. Please try again.");
      if (!allowedRoleKey.split("|").includes(result.data.user.role)) {
        await fetch(`${API_URL}/api/v1/auth/logout`, { method: "POST", credentials: "include", headers: { "X-VOX-Client": clientId } });
        throw new Error("This account does not have access to this workspace.");
      }
      const meResponse = await fetch(`${API_URL}/api/v1/auth/me`, { headers: { Authorization: `Bearer ${result.data.accessToken}` } });
      const meResult = (await meResponse.json()) as { data?: { user: AuthUser }; error?: { message?: string } };
      if (!meResponse.ok || !meResult.data?.user) throw new Error(meResult.error?.message || "Could not verify your account.");
      const next = { token: result.data.accessToken, user: meResult.data.user };
      setToken(next.token); setUser(next.user); setPassword(""); setMessage("Your account is verified.");
      onAuthenticated?.(next); setOpen(false);
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : "Something went wrong.");
    } finally { setBusy(false); }
  }

  async function signOut(allDevices = false) {
    setBusy(true);
    try {
      await fetch(`${API_URL}/api/v1/auth/${allDevices ? "logout-all" : "logout"}`, {
        method: "POST", credentials: "include",
        headers: { "X-VOX-Client": clientId, ...(allDevices && activeToken ? { Authorization: `Bearer ${activeToken}` } : {}) },
      });
    } finally {
      setToken(null); setUser(null); setMessage(allDevices ? "All active sessions have been signed out." : "You have signed out.");
      onSignedOut?.(); setBusy(false);
    }
  }

  const isSignedInCard = Boolean(activeUser && mode !== "reset");

  return (
    <>
      <button className="auth-trigger" type="button" onClick={() => setOpen(!open)}>
        {activeUser ? (
          <>
            <span className="auth-trigger-avatar" aria-hidden="true">{activeUser.name.slice(0, 2).toUpperCase()}</span>
            {activeUser.name}
          </>
        ) : (
          "Sign in"
        )}
      </button>

      {open && createPortal(
        <div
          className="auth-modal-overlay"
          role="presentation"
          onMouseDown={event => { if (event.target === event.currentTarget) setOpen(false); }}
        >
          <section
            className={`auth-panel ${isSignedInCard ? "auth-panel--compact" : "auth-panel--split"}`}
            role="dialog"
            aria-modal="true"
            aria-label={appName + " account"}
          >
            {!isSignedInCard && (
              <div className="auth-panel-aside">
                <div>
                  <div className="brand" style={{ color: "#fff" }}>
                    <span className="brand-mark" aria-hidden="true" style={{ background: "#a6653b" }}>V</span>
                    VOX<span style={{ color: "#e4b592" }}>ONE</span>
                  </div>
                  <h4>Plan surfaces &amp; false ceilings with confidence.</h4>
                  <p>Sign in or create a free customer account to save estimates and manage quotations.</p>
                </div>
                <ul className="auth-panel-perks">
                  <li>Save room &amp; ceiling area estimates</li>
                  <li>Request expert product consultations</li>
                  <li>Review &amp; accept dealer quotations online</li>
                </ul>
              </div>
            )}

            <div className="auth-panel-main">
              <div className="auth-panel-head">
                <div>
                  <small>VOX ONE · {appName.toUpperCase()}</small>
                  <h3>
                    {activeUser && mode !== "reset"
                      ? "Your account"
                      : mode === "register"
                        ? "Create an account"
                        : mode === "forgot"
                          ? "Reset your password"
                          : mode === "reset"
                            ? "Choose a new password"
                            : "Welcome back"}
                  </h3>
                </div>
                <button className="auth-close" type="button" onClick={() => setOpen(false)} aria-label="Close">×</button>
              </div>

              {allowRegistration && !activeUser && (mode === "login" || mode === "register") && (
                <div className="auth-mode-tabs" role="tablist" aria-label="Authentication mode">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === "login"}
                    className={mode === "login" ? "active" : ""}
                    onClick={() => { setMode("login"); setMessage(""); setErrorMsg(""); }}
                  >
                    Sign in
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === "register"}
                    className={mode === "register" ? "active" : ""}
                    onClick={() => { setMode("register"); setMessage(""); setErrorMsg(""); }}
                  >
                    Create account
                  </button>
                </div>
              )}

              {activeUser && mode !== "reset" ? (
                <>
                  <div className="auth-profile-card">
                    <div className="auth-profile-avatar">{activeUser.name.slice(0, 2).toUpperCase()}</div>
                    <div>
                      <p className="auth-user-name">{activeUser.name}</p>
                      <p className="auth-user-meta">{activeUser.email} · {activeUser.role}</p>
                    </div>
                  </div>
                  <p className="auth-note">Your session is protected by a secure, HttpOnly refresh cookie.</p>
                  <button type="button" className="auth-submit" disabled={busy} onClick={() => void signOut(false)}>Sign out</button>
                  <button type="button" className="auth-switch" disabled={busy} onClick={() => void signOut(true)}>Sign out on all devices</button>
                </>
              ) : (
                <form onSubmit={submit}>
                  {mode === "register" && (
                    <label>
                      Full name
                      <input value={name} onChange={e => setName(e.target.value)} minLength={2} maxLength={80} required autoComplete="name" placeholder="e.g. Aarav Sharma" />
                    </label>
                  )}
                  {mode !== "reset" && (
                    <label>
                      Email address
                      <input type="email" value={email} onChange={e => setEmail(e.target.value)} required autoComplete="email" placeholder="you@example.com" />
                    </label>
                  )}
                  {(mode === "login" || mode === "register" || mode === "reset") && (
                    <label>
                      {mode === "reset" ? "New password" : "Password"}
                      <input
                        type="password"
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                        minLength={mode === "login" ? 1 : 12}
                        maxLength={128}
                        required
                        autoComplete={mode === "login" ? "current-password" : "new-password"}
                        placeholder={mode === "register" || mode === "reset" ? "Minimum 12 characters" : "Enter your password"}
                      />
                    </label>
                  )}
                  <button className="auth-submit" type="submit" disabled={busy}>
                    {busy ? "Please wait…" : mode === "login" ? "Sign in" : mode === "register" ? "Create account" : mode === "forgot" ? "Send reset link" : "Change password"}
                  </button>
                  {mode === "login" && (
                    <button className="auth-switch" type="button" onClick={() => { setMode("forgot"); setMessage(""); setErrorMsg(""); }}>
                      Forgot password?
                    </button>
                  )}
                  {mode !== "login" && mode !== "reset" && mode !== "register" && (
                    <button className="auth-switch" type="button" onClick={() => { setMode("login"); setMessage(""); setErrorMsg(""); }}>
                      Back to sign in
                    </button>
                  )}
                  {mode === "reset" && <p className="auth-note">This one-time link expires after 30 minutes.</p>}
                </form>
              )}

              {errorMsg && <p className="auth-message auth-message--error" role="alert">{errorMsg}</p>}
              {message && <p className="auth-message" role="status">{message}</p>}
            </div>
          </section>
        </div>,
        document.body,
      )}
      {activeToken && <span className="auth-live" aria-live="polite">Signed in</span>}
    </>
  );
}
