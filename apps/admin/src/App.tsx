import { useState } from "react";
import AuthPanel, { type AuthSession } from "./components/AuthPanel";
import TeamProvisioning from "./components/TeamProvisioning";
import ProductManager from "./components/ProductManager";
import AnalyticsDashboard from "./components/AnalyticsDashboard";
import AuditHistory from "./components/AuditHistory";

const managementRoles = ["admin", "manager"];

export default function App() {
  const [session, setSession] = useState<AuthSession | null>(null);

  if (!session) return <main className="auth-gate">
    <section className="auth-gate-card">
      <a className="brand" href="/">VOX<span>ONE</span></a>
      <p className="eyebrow">MANAGEMENT CONSOLE</p>
      <h1>See the whole<br/>business clearly.</h1>
      <p className="auth-gate-copy">Sign in with an approved manager or administrator account to access live business insights.</p>
      <AuthPanel appName="Management" allowedRoles={managementRoles} initialOpen onAuthenticated={setSession} />
      <p className="auth-gate-foot">Management access is restricted to approved roles.</p>
    </section>
  </main>;

  return <main className="shell internal">
    <aside className="sidebar">
      <a className="brand" href="/">VOX<span>ONE</span></a>
      <p className="side-label">MANAGEMENT</p>
      <a className="active" href="#overview">▦ Overview</a>
      <a href="#sales">↗ Sales performance</a>
      <a href="#catalogue-management">◇ Products</a>
      <a href="#team">◎ Team accounts</a>
      <a href="#audit-history">◷ Audit history</a>
      <div className="profile"><div className="avatar">{session.user.name.slice(0, 2).toUpperCase()}</div><div><b>{session.user.name}</b><small>{session.user.role}</small></div></div>
    </aside>
    <section className="content">
      <header className="topbar">
        <div><p className="eyebrow">BUSINESS INTELLIGENCE</p><h1>Management overview</h1><p className="muted">A clear view of activity across your business.</p></div>
        <div className="top-actions"><AuthPanel appName="Management" allowedRoles={managementRoles} session={session} onSignedOut={() => setSession(null)} /></div>
      </header>
      <div id="overview"><AnalyticsDashboard accessToken={session.token} /></div>
      {session.user.role === "admin" && <div id="team"><TeamProvisioning accessToken={session.token} /></div>}
      {(session.user.role === "admin" || session.user.role === "manager") && <ProductManager accessToken={session.token} />}
      {(session.user.role === "admin" || session.user.role === "manager") && <AuditHistory accessToken={session.token} />}
      <p className="disclaimer">This is an independent VOX One product concept. Analytics reflect only data stored in this demo platform.</p>
    </section>
  </main>;
}
