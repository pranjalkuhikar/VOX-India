import { useState, type FormEvent } from "react";
import { authorizedFetch, type AuthSession } from "../lib/authFetch";

type Props = {
  accessToken: string;
  onSessionRefreshed?: (session: AuthSession) => void;
  onSessionExpired?: () => void;
};
type CreatedUser = { id: string; name: string; email: string; role: string };
type Result = { data?: { user: CreatedUser }; error?: { message?: string } };
const API_URL = (import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? "http://localhost:4000" : "")).replace(/\/$/, "");

export default function TeamProvisioning({ accessToken, onSessionRefreshed, onSessionExpired }: Props) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("sales");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [created, setCreated] = useState<CreatedUser | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setErrorMsg("");
    setCreated(null);
    try {
      const response = await authorizedFetch(`${API_URL}/api/v1/auth/users`, {
        method: "POST",
        token: accessToken,
        clientId: "management",
        onSessionRefreshed,
        onSessionExpired,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, role }),
      });
      const result = (await response.json()) as Result;
      if (!response.ok || !result.data) throw new Error(result.error?.message || "Could not create the team account.");
      setCreated(result.data.user);
      setName("");
      setEmail("");
      setPassword("");
      setRole("sales");
      setMessage("Team account created. Share the sign-in details with the employee securely.");
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  return <section className="panel team-provisioning" id="team-access">
    <div className="panel-head"><div><p className="eyebrow">ACCESS CONTROL</p><h2>Create a team account</h2></div><span className="muted">Admin only</span></div>
    <p className="provisioning-copy">Create approved employee, dealer or manager accounts. New accounts never receive access until you assign a role here.</p>
    <form className="provisioning-form" onSubmit={submit}>
      <label>Full name<input value={name} onChange={(e) => setName(e.target.value)} minLength={2} maxLength={80} required /></label>
      <label>Work email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={254} required /></label>
      <label>Temporary password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={12} maxLength={128} required autoComplete="new-password" /></label>
      <label>Role<select value={role} onChange={(e) => setRole(e.target.value)}><option value="sales">Sales</option><option value="operations">Operations</option><option value="dealer">Dealer</option><option value="manager">Manager</option><option value="admin">Administrator</option></select></label>
      <button type="submit" disabled={busy}>{busy ? "Creating account…" : "Create team account"}</button>
    </form>
    {errorMsg && <p className="analytics-error" role="alert">{errorMsg}</p>}
    {message && <p className="provisioning-message" role="status">{message}</p>}
    {created && <div className="created-account"><b>{created.name}</b><span>{created.email} · {created.role}</span></div>}
  </section>;
}
