import { useState } from "react";
import AuthPanel, { type AuthSession } from "./components/AuthPanel";
import TeamProvisioning from "./components/TeamProvisioning";
import ProductManager from "./components/ProductManager";
import AnalyticsDashboard from "./components/AnalyticsDashboard";
import EnquiryInbox from "./components/EnquiryInbox";
import AuditHistory from "./components/AuditHistory";
import { ThemeToggle } from "./components/ThemeToggle";

const API_URL = (import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? "http://localhost:4000" : "")).replace(/\/$/, "");
const managementRoles = ["admin", "manager"];

export default function App() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [activeSection, setActiveSection] = useState("overview");

  async function signOutFromSidebar() {
    try {
      await fetch(`${API_URL}/api/v1/auth/logout`, {
        method: "POST",
        credentials: "include",
        headers: { "X-VOX-Client": "management" },
      });
    } finally {
      setSession(null);
    }
  }

  if (!session) {
    return (
      <main className="auth-gate">
        <div className="auth-gate-shell">
          <section className="auth-gate-showcase">
            <div>
              <a className="brand" href="/">
                <span className="brand-mark" aria-hidden="true">V</span>
                VOX<span>ONE</span>
              </a>
              <p className="eyebrow" style={{ marginTop: 38, color: "#d1946a" }}>Management console</p>
              <h1>See the whole <em>business clearly.</em></h1>
              <p className="auth-gate-copy">
                Sign in with an approved manager or administrator account to review live funnel conversion, catalogue performance, team provisioning, and audit logs.
              </p>
            </div>
            <div className="auth-gate-points">
              <span>• Real-time enquiry funnel & quotation acceptance</span>
              <span>• Product & dealer order value reporting</span>
              <span>• Audited staff provisioning & catalogue publishing</span>
            </div>
          </section>

          <section className="auth-gate-card">
            <div className="auth-gate-card-head">
              <span className="eyebrow">Executive sign-in</span>
              <ThemeToggle />
            </div>
            <AuthPanel appName="Management" allowedRoles={managementRoles} initialOpen inlineGate onAuthenticated={setSession} />
            <p className="auth-gate-foot">Management access is restricted to approved roles.</p>
          </section>
        </div>
      </main>
    );
  }

  return (
    <main className="shell internal">
      <aside className="sidebar">
        <a className="brand" href="/">
          <span className="brand-mark" aria-hidden="true">V</span>
          VOX<span>ONE</span>
        </a>
        <p className="side-label">Management</p>
        <a className={activeSection === "overview" ? "active" : ""} href="#overview" onClick={() => setActiveSection("overview")}>
          <svg className="sidebar-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></svg>
          Overview
        </a>
        <a className={activeSection === "sales" ? "active" : ""} href="#sales" onClick={() => setActiveSection("sales")}>
          <svg className="sidebar-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18" /><polyline points="17 6 23 6 23 12" /></svg>
          Sales performance
        </a>
        <a className={activeSection === "enquiries" ? "active" : ""} href="#enquiries" onClick={() => setActiveSection("enquiries")}>
          <svg className="sidebar-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></svg>
          Customer enquiries
        </a>
        <a className={activeSection === "catalogue" ? "active" : ""} href="#catalogue-management" onClick={() => setActiveSection("catalogue")}>
          <svg className="sidebar-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" /><line x1="3" y1="6" x2="21" y2="6" /><path d="M16 10a4 4 0 0 1-8 0" /></svg>
          Products
        </a>
        {session.user.role === "admin" && (
          <a className={activeSection === "team" ? "active" : ""} href="#team" onClick={() => setActiveSection("team")}>
            <svg className="sidebar-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg>
            Team accounts
          </a>
        )}
        <a className={activeSection === "audit" ? "active" : ""} href="#audit-history" onClick={() => setActiveSection("audit")}>
          <svg className="sidebar-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg>
          Audit history
        </a>
        <div className="sidebar-footer">
          <div className="profile">
            <div className="avatar">{session.user.name.slice(0, 2).toUpperCase()}</div>
            <div>
              <b>{session.user.name}</b>
              <small>{session.user.role}</small>
            </div>
          </div>
          <button type="button" className="sidebar-logout" onClick={() => void signOutFromSidebar()}>
            <svg className="sidebar-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
            Sign out
          </button>
        </div>
      </aside>

      <section className="content">
        <header className="topbar">
          <div>
            <p className="eyebrow">Business intelligence</p>
            <h1>Management overview</h1>
            <p className="muted">A clear view of pipeline conversion, quotations, and team activity.</p>
          </div>
          <div className="top-actions">
            <ThemeToggle />
            <AuthPanel appName="Management" allowedRoles={managementRoles} session={session} onSignedOut={() => setSession(null)} />
          </div>
        </header>

        <div id="overview"><AnalyticsDashboard accessToken={session.token} onSessionRefreshed={setSession} onSessionExpired={() => setSession(null)} /></div>
        {(session.user.role === "admin" || session.user.role === "manager") && <EnquiryInbox accessToken={session.token} onSessionRefreshed={setSession} onSessionExpired={() => setSession(null)} />}
        {session.user.role === "admin" && <div id="team"><TeamProvisioning accessToken={session.token} onSessionRefreshed={setSession} onSessionExpired={() => setSession(null)} /></div>}
        {(session.user.role === "admin" || session.user.role === "manager") && <ProductManager accessToken={session.token} onSessionRefreshed={setSession} onSessionExpired={() => setSession(null)} />}
        {(session.user.role === "admin" || session.user.role === "manager") && <AuditHistory accessToken={session.token} onSessionRefreshed={setSession} onSessionExpired={() => setSession(null)} />}
        <p className="disclaimer">This is an independent VOX One product concept. Analytics reflect only data stored in this demo platform.</p>
      </section>
    </main>
  );
}
