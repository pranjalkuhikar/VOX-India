import { useCallback, useEffect, useState } from "react";
import AuthPanel, { type AuthSession } from "./components/AuthPanel";
import QuotationManager from "./components/QuotationManager";
import NotificationCenter from "./components/NotificationCenter";
import OperationsConsole from "./components/OperationsConsole";

type Lead = {
  _id: string;
  customerName: string;
  email?: string;
  phone?: string;
  company?: string;
  source?: string;
  interest?: string;
  status: "new" | "contacted" | "qualified" | "quotation" | "won" | "lost";
  priority: string;
  nextFollowUpAt?: string | null;
  notes?: string;
  assignedTo?: { name?: string; email?: string };
  activities?: { note: string; createdAt: string }[];
};
const API_URL = (import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? "http://localhost:4000" : "")).replace(/\/$/, "");
const statuses = ["new", "contacted", "qualified", "quotation", "won", "lost"] as const;

export default function App() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [activeSection, setActiveSection] = useState("overview");
  const [leads, setLeads] = useState<Lead[]>([]);
  const [total, setTotal] = useState(0);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [interest, setInterest] = useState("");
  const [priority, setPriority] = useState("normal");
  const [followUp, setFollowUp] = useState("");

  const request = useCallback(async (path: string, init: RequestInit = {}) => {
    if (!session) throw new Error("Please sign in again.");
    const response = await fetch(`${API_URL}/api/v1${path}`, {
      ...init,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.token}`, ...init.headers },
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error?.message || "Request failed");
    return result.data;
  }, [session]);

  const loadLeads = useCallback(async () => {
    if (!session) return;
    setBusy(true); setMessage(""); setErrorMsg("");
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set("q", query.trim());
      if (status) params.set("status", status);
      const data = await request(`/leads?${params.toString()}`);
      setLeads(data.items); setTotal(data.total);
    } catch (error) { setErrorMsg(error instanceof Error ? error.message : "Could not load leads"); }
    finally { setBusy(false); }
  }, [session, query, status, request]);

  useEffect(() => { void loadLeads(); }, [loadLeads]);

  async function createLead(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage(""); setErrorMsg("");
    try {
      await request("/leads", {
        method: "POST",
        body: JSON.stringify({
          customerName,
          email,
          phone,
          interest,
          priority,
          nextFollowUpAt: followUp ? new Date(followUp).toISOString() : null,
        }),
      });
      setCustomerName(""); setEmail(""); setPhone(""); setInterest(""); setPriority("normal"); setFollowUp("");
      setShowForm(false); await loadLeads(); setMessage("Lead created successfully.");
    } catch (error) { setErrorMsg(error instanceof Error ? error.message : "Could not create lead"); }
    finally { setBusy(false); }
  }

  async function updateStatus(id: string, nextStatus: string) {
    setErrorMsg("");
    try {
      await request(`/leads/${id}`, { method: "PATCH", body: JSON.stringify({ status: nextStatus }) });
      await loadLeads();
    } catch (error) { setErrorMsg(error instanceof Error ? error.message : "Could not update lead"); }
  }

  async function addActivity(lead: Lead) {
    const note = window.prompt("Add a follow-up note");
    if (!note?.trim()) return;
    setErrorMsg("");
    try {
      await request(`/leads/${lead._id}/activities`, { method: "POST", body: JSON.stringify({ note }) });
      await loadLeads();
      setMessage("Follow-up note added.");
    } catch (error) { setErrorMsg(error instanceof Error ? error.message : "Could not add note"); }
  }

  const openCount = leads.filter(lead => !["won", "lost"].includes(lead.status)).length;
  const dueCount = leads.filter(lead => lead.nextFollowUpAt && new Date(lead.nextFollowUpAt).getTime() <= Date.now()).length;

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
              <p className="eyebrow" style={{ marginTop: 38, color: "#d1946a" }}>Employee workspace</p>
              <h1>Good work starts with a <em>clear view.</em></h1>
              <p className="auth-gate-copy">
                Manage customer enquiries, prepare instant price proposals, and coordinate dealers, orders, and stock in one unified operations hub.
              </p>
            </div>
            <div className="auth-gate-points">
              <span>• Role-scoped lead inbox & follow-up reminders</span>
              <span>• Server-priced quotation builder & PDF export</span>
              <span>• Live dealer orders & atomic stock reservation</span>
            </div>
          </section>

          <section className="auth-gate-card">
            <div className="auth-gate-card-head">
              <span className="eyebrow">Staff sign-in</span>
            </div>
            <AuthPanel appName="Employee workspace" allowedRoles={["sales", "operations", "manager", "admin"]} initialOpen inlineGate onAuthenticated={setSession} />
            <p className="auth-gate-foot">Access is managed by your VOX One administrator.</p>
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
        <p className="side-label">Workspace</p>
        <a className={activeSection === "overview" ? "active" : ""} href="#overview" onClick={() => setActiveSection("overview")}>
          <svg className="sidebar-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></svg>
          Overview
        </a>
        <a className={activeSection === "leads" ? "active" : ""} href="#leads" onClick={() => setActiveSection("leads")}>
          <svg className="sidebar-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg>
          Leads & follow-ups
        </a>
        <a className={activeSection === "quotations" ? "active" : ""} href="#quotations" onClick={() => setActiveSection("quotations")}>
          <svg className="sidebar-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" /></svg>
          Quotations
        </a>
        <a className={activeSection === "operations" ? "active" : ""} href="#operations" onClick={() => setActiveSection("operations")}>
          <svg className="sidebar-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" /></svg>
          Operations
        </a>
        <div className="profile">
          <div className="avatar">{session.user.name.slice(0, 2).toUpperCase()}</div>
          <div>
            <b>{session.user.name}</b>
            <small>{session.user.role} workspace</small>
          </div>
        </div>
      </aside>

      <section className="content" id="overview">
        <header className="topbar">
          <div>
            <p className="eyebrow">Your workday</p>
            <h1>Welcome, {session.user.name.split(" ")[0]}</h1>
            <p className="muted">Your live customer pipeline, proposals, and dealer operations.</p>
          </div>
          <div className="top-actions">
            <NotificationCenter session={session} />
            <AuthPanel appName="Employee workspace" allowedRoles={["sales", "operations", "manager", "admin"]} session={session} onSignedOut={() => setSession(null)} />
            {["sales", "manager", "admin"].includes(session.user.role) && (
              <button onClick={() => setShowForm(!showForm)}>{showForm ? "Close form" : "+ New lead"}</button>
            )}
          </div>
        </header>

        <div className="metric-grid">
          <article className="metric">
            <small>Leads in this view</small>
            <strong>{total}</strong>
            <span>Records from MongoDB</span>
          </article>
          <article className="metric">
            <small>Open leads loaded</small>
            <strong>{openCount}</strong>
            <span>Not won or lost</span>
          </article>
          <article className="metric">
            <small>Follow-ups due</small>
            <strong>{dueCount}</strong>
            <span>Among loaded leads</span>
          </article>
          <article className="metric">
            <small>Won leads loaded</small>
            <strong>{leads.filter(lead => lead.status === "won").length}</strong>
            <span>Current page results</span>
          </article>
        </div>

        {showForm && (
          <section className="panel">
            <div className="panel-head">
              <div>
                <p className="eyebrow">New customer</p>
                <h2>Create a lead</h2>
              </div>
            </div>
            <form className="lead-form" onSubmit={createLead}>
              <label>Customer name<input value={customerName} onChange={e => setCustomerName(e.target.value)} minLength={2} required /></label>
              <label>Email<input type="email" value={email} onChange={e => setEmail(e.target.value)} /></label>
              <label>Phone<input value={phone} onChange={e => setPhone(e.target.value)} /></label>
              <label>Product interest<input value={interest} onChange={e => setInterest(e.target.value)} placeholder="e.g. Exterior cladding" /></label>
              <label>
                Priority
                <select value={priority} onChange={e => setPriority(e.target.value)}>
                  <option value="low">Low</option>
                  <option value="normal">Normal</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </label>
              <label>Next follow-up<input type="datetime-local" value={followUp} onChange={e => setFollowUp(e.target.value)} /></label>
              <button disabled={busy} type="submit">{busy ? "Saving…" : "Save lead"}</button>
            </form>
          </section>
        )}

        <section className="panel" id="leads">
          <div className="panel-head">
            <div>
              <p className="eyebrow">Your pipeline</p>
              <h2>Customer leads</h2>
            </div>
            <span className="muted">{total} total</span>
          </div>
          <div className="lead-filters">
            <input
              aria-label="Search leads"
              placeholder="Search customer, company or interest…"
              value={query}
              onChange={e => setQuery(e.target.value)}
            />
            <select aria-label="Filter by status" value={status} onChange={e => setStatus(e.target.value)}>
              <option value="">All statuses</option>
              {statuses.map(item => <option key={item} value={item}>{item}</option>)}
            </select>
            <button onClick={() => void loadLeads()} disabled={busy}>Refresh</button>
          </div>

          {errorMsg && <p className="workspace-error" role="alert">{errorMsg}</p>}
          {message && <p className="workspace-message" role="status">{message}</p>}

          {busy ? (
            <p className="muted">Loading leads…</p>
          ) : leads.length === 0 ? (
            <div className="empty-state">
              <b>No leads found</b>
              <p>Create your first lead or adjust your search filters.</p>
            </div>
          ) : (
            <div className="lead-list">
              {leads.map(lead => {
                const isDue = Boolean(lead.nextFollowUpAt && new Date(lead.nextFollowUpAt).getTime() <= Date.now());
                return (
                  <article className="lead-row" key={lead._id}>
                    <div className="lead-primary">
                      <div className="lead-avatar" aria-hidden="true">
                        {lead.customerName.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="lead-info">
                        <b>
                          {lead.customerName}
                          <span className={`priority-chip ${lead.priority}`}>{lead.priority}</span>
                          {lead.source && <span className="source-chip">{lead.source}</span>}
                        </b>
                        <small>
                          {[lead.company, lead.email, lead.phone].filter(Boolean).join(" · ") || "No contact details"}
                        </small>
                        <small>{lead.interest || "No product interest"}</small>
                        <p className="lead-message-box">
                          <small>Enquiry message / Reason for contact</small>
                          {lead.notes ? lead.notes : "No message text was included with this lead."}
                        </p>
                        {lead.activities && lead.activities.length > 0 && (
                          <div className="lead-activities-list">
                            {lead.activities.map((activity, idx) => (
                              <p className="lead-latest-activity" key={idx}>
                                • {activity.note}
                              </p>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="lead-actions">
                      <select
                        aria-label={`Status for ${lead.customerName}`}
                        value={lead.status}
                        disabled={session.user.role === "operations"}
                        onChange={e => void updateStatus(lead._id, e.target.value)}
                      >
                        {statuses.map(item => <option key={item} value={item}>{item}</option>)}
                      </select>
                      {session.user.role !== "operations" && (
                        <button className="text-button" onClick={() => void addActivity(lead)}>+ Note</button>
                      )}
                    </div>

                    <small className={isDue ? "lead-followup-due" : ""}>
                      {lead.nextFollowUpAt ? `Follow-up: ${new Date(lead.nextFollowUpAt).toLocaleString()}` : "No follow-up set"}
                    </small>
                    <small>{lead.activities?.length || 0} activity notes</small>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <QuotationManager session={session} />
        <OperationsConsole session={session} />
        <p className="disclaimer">Live lead data is loaded from the protected VOX One API. Sales users only see leads assigned to them.</p>
      </section>
    </main>
  );
}
