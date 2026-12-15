import { useCallback, useEffect, useState, type FormEvent } from "react";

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
  const [devices, setDevices] = useState<Array<{id:string;userAgent:string|null;ipAddress:string|null;createdAt:string;lastUsedAt:string|null;expiresAt:string;current:boolean}>>([]);
  const [devicesLoading, setDevicesLoading] = useState(false);
  const [revokingId, setRevokingId] = useState("");
  const allowedRoleKey = allowedRoles.join("|");
  const clientId = appName.toLowerCase().includes("management") ? "management" : appName.toLowerCase().includes("employee") ? "workspace" : "customer";
  const activeUser = session?.user ?? user;
  const activeToken = session?.token ?? token;

  const restoreSession = useCallback(async () => {
    try {
      const response = await withRefreshLock(() => fetch(`${API_URL}/api/v1/auth/refresh`, { method: "POST", credentials: "include", headers: { "X-VOX-Client": clientId } }));
      if (!response.ok) {
        if (response.status === 401) { setToken(null); setUser(null); onSignedOut?.(); }
        return;
      }
      const result = (await response.json()) as AuthResult;
      if (!result.data || !allowedRoleKey.split("|").includes(result.data.user.role)) {
        setToken(null); setUser(null); onSignedOut?.();
        await fetch(`${API_URL}/api/v1/auth/logout`, { method: "POST", credentials: "include", headers: { "X-VOX-Client": clientId } });
        return;
      }
      const next = { token: result.data.accessToken, user: result.data.user };
      setToken(next.token); setUser(next.user); onAuthenticated?.(next);
    } catch {
      // A network failure should not erase an otherwise active in-memory session.
    }
  }, [allowedRoleKey, clientId, onAuthenticated, onSignedOut]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const incomingToken = params.get("resetToken");
    if (incomingToken) {
      setResetToken(incomingToken); setMode("reset"); setOpen(true);
    }
    if (!session) void restoreSession();
  }, [!session, restoreSession]);

  useEffect(() => {
    if (!activeToken) return;
    const timer = window.setInterval(() => { void restoreSession(); }, 8 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [activeToken, restoreSession]);

  useEffect(() => {
    if (!open || !activeToken) return;
    let cancelled = false;
    setDevicesLoading(true);
    fetch(`${API_URL}/api/v1/auth/sessions`, { headers: { Authorization: `Bearer ${activeToken}` } })
      .then(async response => { const result = await response.json(); if (!response.ok) throw new Error(result.error?.message || "Could not load active devices."); return result.data.sessions; })
      .then(items => { if (!cancelled) setDevices(items); })
      .catch(error => { if (!cancelled) setMessage(error instanceof Error ? error.message : "Could not load active devices."); })
      .finally(() => { if (!cancelled) setDevicesLoading(false); });
    return () => { cancelled = true; };
  }, [open, activeToken]);

  async function revokeDevice(id: string) {
    setRevokingId(id);
    try {
      const response = await fetch(`${API_URL}/api/v1/auth/sessions/${encodeURIComponent(id)}`, { method: "DELETE", headers: { Authorization: `Bearer ${activeToken}` } });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message || "Could not revoke this device.");
      if (result.data.current) { setToken(null); setUser(null); onSignedOut?.(); return; }
      setDevices(items => items.filter(item => item.id !== id)); setMessage("Device signed out successfully.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not revoke this device."); }
    finally { setRevokingId(""); }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage("");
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
      setMessage(error instanceof Error ? error.message : "Something went wrong.");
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

  return <>
    <button className="auth-trigger" type="button" onClick={() => setOpen(!open)}>{activeUser ? activeUser.name : "Sign in"}</button>
    {open && <section className="auth-panel" aria-label={appName + " account"}>
      <div className="auth-panel-head"><div><small>VOX ONE · {appName.toUpperCase()}</small><h3>{activeUser ? "Your account" : mode === "register" ? "Create an account" : mode === "forgot" ? "Reset your password" : mode === "reset" ? "Choose a new password" : "Welcome back"}</h3></div>
        <button className="auth-close" type="button" onClick={() => setOpen(false)} aria-label="Close">×</button></div>
      {activeUser && mode !== "reset" ? <>
        <p className="auth-user-name">{activeUser.name}</p><p className="auth-user-meta">{activeUser.email} · {activeUser.role}</p>
        <p className="auth-note">Your session is protected by a secure, HttpOnly refresh cookie.</p>
        <section aria-label="Active device sessions" style={{ marginTop: 16, borderTop: "1px solid #e5e9e5", paddingTop: 12 }}>
          <strong>Active devices</strong>
          {devicesLoading ? <p className="auth-note">Loading devices…</p> : devices.length === 0 ? <p className="auth-note">No active devices found.</p> : devices.map(device => <article key={device.id} style={{ border: "1px solid #e5e9e5", borderRadius: 8, padding: 10, marginTop: 8 }}>
            <b>{device.userAgent?.includes("Android") ? "Android device" : device.userAgent?.includes("iPhone") ? "iPhone / iPad" : device.userAgent?.includes("Windows") ? "Windows device" : device.userAgent?.includes("Mac") ? "Mac device" : "Browser / device"}</b> {device.current && <small>(This device)</small>}
            <p className="auth-note">IP: {device.ipAddress || "Not available"}</p><p className="auth-note">Last active: {new Date(device.lastUsedAt || device.createdAt).toLocaleString()}</p>
            <button type="button" className="auth-switch" disabled={!!revokingId} onClick={() => void revokeDevice(device.id)}>{revokingId === device.id ? "Revoking…" : device.current ? "Sign out this device" : "Revoke device"}</button>
          </article>)}
        </section>
        <button type="button" className="auth-submit" disabled={busy} onClick={() => void signOut(false)}>Sign out</button>
        <button type="button" className="auth-switch" disabled={busy} onClick={() => void signOut(true)}>Sign out on all devices</button>
      </> : <form onSubmit={submit}>
        {mode === "register" && <label>Full name<input value={name} onChange={e => setName(e.target.value)} minLength={2} maxLength={80} required autoComplete="name"/></label>}
        {mode !== "reset" && <label>Email address<input type="email" value={email} onChange={e => setEmail(e.target.value)} required autoComplete="email"/></label>}
        {(mode === "login" || mode === "register" || mode === "reset") && <label>{mode === "reset" ? "New password" : "Password"}<input type="password" value={password} onChange={e => setPassword(e.target.value)} minLength={mode === "login" ? 1 : 12} maxLength={128} required autoComplete={mode === "login" ? "current-password" : "new-password"}/></label>}
        <button className="auth-submit" type="submit" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Sign in" : mode === "register" ? "Create account" : mode === "forgot" ? "Send reset link" : "Change password"}</button>
        {mode === "login" && <button className="auth-switch" type="button" onClick={() => { setMode("forgot"); setMessage(""); }}>Forgot password?</button>}
        {allowRegistration && mode === "login" && <button className="auth-switch" type="button" onClick={() => { setMode("register"); setMessage(""); }}>New to VOX One? Create an account</button>}
        {mode !== "login" && mode !== "reset" && <button className="auth-switch" type="button" onClick={() => { setMode("login"); setMessage(""); }}>Back to sign in</button>}
        {mode === "reset" && <p className="auth-note">This one-time link expires after 30 minutes.</p>}
      </form>}
      {message && <p className="auth-message" role="status">{message}</p>}
    </section>}
    {open && <button className="auth-backdrop" type="button" aria-label="Close account panel" onClick={() => setOpen(false)}/>}
    {activeToken && <span className="auth-live" aria-live="polite">Signed in</span>}
  </>;
}
