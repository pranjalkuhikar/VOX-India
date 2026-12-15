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
  inlineGate?: boolean;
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

export default function AuthPanel({ appName, allowedRoles, allowRegistration = false, initialOpen = false, inlineGate = false, session = null, onAuthenticated, onSignedOut }: Props) {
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

  const panelContent = (
    <>
      <section className="auth-panel" aria-label={appName + " account"}>
        <div className="auth-panel-head"><div><small>VOX ONE · {appName.toUpperCase()}</small><h3>{activeUser ? "Your account" : mode === "register" ? "Create an account" : mode === "forgot" ? "Reset your password" : mode === "reset" ? "Choose a new password" : "Welcome back"}</h3></div>
          {!inlineGate && <button className="auth-close" type="button" onClick={() => setOpen(false)} aria-label="Close">×</button>}</div>
        {activeUser && mode !== "reset" ? <>
          <p className="auth-user-name">{activeUser.name}</p><p className="auth-user-meta">{activeUser.email} · {activeUser.role}</p>
          <p className="auth-note">Your session is protected by a secure, HttpOnly refresh cookie.</p>
          <button type="button" className="auth-submit" disabled={busy} onClick={() => void signOut(false)}>Sign out</button>
          <button type="button" className="auth-switch" disabled={busy} onClick={() => void signOut(true)}>Sign out on all devices</button>
        </> : <form onSubmit={submit}>
          {mode === "register" && <label>Full name<input value={name} onChange={e => setName(e.target.value)} minLength={2} maxLength={80} required autoComplete="name"/></label>}
          {mode !== "reset" && <label>Email address<input type="email" value={email} onChange={e => setEmail(e.target.value)} required autoComplete="email"/></label>}
          {(mode === "login" || mode === "register" || mode === "reset") && <label>{mode === "reset" ? "New password" : "Password"}<input type="password" value={password} onChange={e => setPassword(e.target.value)} minLength={mode === "login" ? 1 : 12} maxLength={128} required autoComplete={mode === "login" ? "current-password" : "new-password"}/></label>}
          <button className="auth-submit" type="submit" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Sign in" : mode === "register" ? "Create account" : mode === "forgot" ? "Send reset link" : "Change password"}</button>
          {mode === "login" && <button className="auth-switch" type="button" onClick={() => { setMode("forgot"); setMessage(""); setErrorMsg(""); }}>Forgot password?</button>}
          {allowRegistration && mode === "login" && <button className="auth-switch" type="button" onClick={() => { setMode("register"); setMessage(""); setErrorMsg(""); }}>New to VOX One? Create an account</button>}
          {mode !== "login" && mode !== "reset" && <button className="auth-switch" type="button" onClick={() => { setMode("login"); setMessage(""); setErrorMsg(""); }}>Back to sign in</button>}
          {mode === "reset" && <p className="auth-note">This one-time link expires after 30 minutes.</p>}
        </form>}
        {errorMsg && <p className="auth-message auth-message--error" role="alert">{errorMsg}</p>}
        {message && <p className="auth-message" role="status">{message}</p>}
      </section>
      {!inlineGate && <div className="auth-backdrop" aria-hidden="true" onClick={() => setOpen(false)}/>}
    </>
  );

  return <>
    {!inlineGate && <button className="auth-trigger" type="button" onClick={() => setOpen(!open)}>{activeUser ? activeUser.name : "Sign in"}</button>}
    {inlineGate ? panelContent : open ? createPortal(panelContent, document.body) : null}
    {activeToken && <span className="auth-live" aria-live="polite">Signed in</span>}
  </>;
}
