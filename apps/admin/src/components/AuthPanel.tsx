import { useState, type FormEvent } from "react";

type User = { id: string; name: string; email: string; role: string };
type AuthResult = { data?: { accessToken: string; user: User }; error?: { message?: string } };

type Props = {
  appName: string;
  allowedRoles: string[];
  allowRegistration?: boolean;
};

const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:4000").replace(/\/$/, "");

export default function AuthPanel({ appName, allowedRoles, allowRegistration = false }: Props) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(`${API_URL}/api/v1/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(mode === "register" ? { name, email, password } : { email, password }),
      });
      const result = (await response.json()) as AuthResult;
      if (!response.ok || !result.data) {
        throw new Error(result.error?.message || "Unable to sign in. Please try again.");
      }
      if (!allowedRoles.includes(result.data.user.role)) {
        throw new Error("This account does not have access to this workspace.");
      }
      setToken(result.data.accessToken);
      setUser(result.data.user);
      setPassword("");
      setMessage("You are signed in.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  function signOut() {
    setToken(null);
    setUser(null);
    setMessage("You have signed out.");
  }

  return <>
    <button className="auth-trigger" type="button" onClick={() => setOpen(!open)}>
      {user ? user.name : "Sign in"}
    </button>
    {open && <section className="auth-panel" aria-label={appName + " account"}>
      <div className="auth-panel-head">
        <div><small>VOX ONE · {appName.toUpperCase()}</small><h3>{user ? "Your account" : mode === "login" ? "Welcome back" : "Create an account"}</h3></div>
        <button className="auth-close" type="button" onClick={() => setOpen(false)} aria-label="Close">×</button>
      </div>
      {user ? <>
        <p className="auth-user-name">{user.name}</p><p className="auth-user-meta">{user.email} · {user.role}</p>
        <p className="auth-note">Your access token is held in memory for this browser session.</p>
        <button type="button" className="auth-submit" onClick={signOut}>Sign out</button>
      </> : <form onSubmit={submit}>
        {mode === "register" && <label>Full name<input value={name} onChange={(e) => setName(e.target.value)} minLength={2} maxLength={80} required autoComplete="name" /></label>}
        <label>Email address<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" /></label>
        <label>Password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={mode === "register" ? 12 : 1} maxLength={128} required autoComplete={mode === "register" ? "new-password" : "current-password"} /></label>
        <button className="auth-submit" type="submit" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}</button>
        {allowRegistration && <button className="auth-switch" type="button" onClick={() => { setMode(mode === "login" ? "register" : "login"); setMessage(""); }}>
          {mode === "login" ? "New to VOX One? Create an account" : "Already registered? Sign in"}
        </button>}
      </form>}
      {message && <p className="auth-message" role="status">{message}</p>}
    </section>}
    {open && <button className="auth-backdrop" type="button" aria-label="Close account panel" onClick={() => setOpen(false)} />}
    {token && <span className="auth-live" aria-live="polite">Signed in</span>}
  </>;
}
