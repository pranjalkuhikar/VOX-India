import { useCallback, useEffect, useState } from "react";
import AuthPanel, { type AuthSession } from "./components/AuthPanel";
import QuotationManager from "./components/QuotationManager";
import NotificationCenter from "./components/NotificationCenter";
import OperationsConsole from "./components/OperationsConsole";

type Lead = {
  _id: string; customerName: string; email?: string; phone?: string; company?: string;
  interest?: string; status: "new" | "contacted" | "qualified" | "quotation" | "won" | "lost";
  priority: string; nextFollowUpAt?: string | null; notes?: string;
  assignedTo?: { name?: string; email?: string }; activities?: { note: string; createdAt: string }[];
};
const API_URL = (import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? "http://localhost:4000" : "")).replace(/\/$/, "");
const statuses = ["new", "contacted", "qualified", "quotation", "won", "lost"] as const;

export default function App() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [total, setTotal] = useState(0);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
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
      ...init, headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.token}`, ...init.headers },
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error?.message || "Request failed");
    return result.data;
  }, [session]);

  const loadLeads = useCallback(async () => {
    if (!session) return;
    setBusy(true); setMessage("");
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set("q", query.trim());
      if (status) params.set("status", status);
      const data = await request(`/leads?${params.toString()}`);
      setLeads(data.items); setTotal(data.total);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not load leads"); }
    finally { setBusy(false); }
  }, [session, query, status, request]);

  useEffect(() => { void loadLeads(); }, [loadLeads]);

  async function createLead(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage("");
    try {
      await request("/leads", { method: "POST", body: JSON.stringify({
        customerName, email, phone, interest, priority,
        nextFollowUpAt: followUp ? new Date(followUp).toISOString() : null,
      }) });
      setCustomerName(""); setEmail(""); setPhone(""); setInterest(""); setPriority("normal"); setFollowUp("");
      setShowForm(false); await loadLeads(); setMessage("Lead created successfully.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not create lead"); }
    finally { setBusy(false); }
  }

  async function updateStatus(id: string, nextStatus: string) {
    try { await request(`/leads/${id}`, { method: "PATCH", body: JSON.stringify({ status: nextStatus }) }); await loadLeads(); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Could not update lead"); }
  }

  async function addActivity(lead: Lead) {
    const note = window.prompt("Add a follow-up note");
    if (!note?.trim()) return;
    try { await request(`/leads/${lead._id}/activities`, { method: "POST", body: JSON.stringify({ note }) }); await loadLeads(); setMessage("Follow-up note added."); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Could not add note"); }
  }

  const openCount = leads.filter(lead => !["won", "lost"].includes(lead.status)).length;
  const dueCount = leads.filter(lead => lead.nextFollowUpAt && new Date(lead.nextFollowUpAt).getTime() <= Date.now()).length;

  if (!session) return <main className="auth-gate"><section className="auth-gate-card">
    <a className="brand" href="/">VOX<span>ONE</span></a><p className="eyebrow">EMPLOYEE WORKSPACE</p>
    <h1>Good work starts<br/>with a clear view.</h1>
    <p className="auth-gate-copy">Sign in with your approved team account to manage customer leads and follow-ups.</p>
    <AuthPanel appName="Employee workspace" allowedRoles={["sales", "operations", "manager", "admin"]} initialOpen onAuthenticated={setSession}/>
    <p className="auth-gate-foot">Access is managed by your VOX One administrator.</p>
  </section></main>;

  return <main className="shell internal">
    <aside className="sidebar"><a className="brand" href="/">VOX<span>ONE</span></a><p className="side-label">WORKSPACE</p>
      <a className="active" href="#overview">◫ Overview</a><a href="#leads">◎ Leads</a><a href="#leads">▤ Follow-ups</a><a href="#quotations">▧ Quotations</a><a href="#operations">▣ Operations</a>
      <div className="profile"><div className="avatar">{session.user.name.slice(0,2).toUpperCase()}</div><div><b>{session.user.name}</b><small>{session.user.role} workspace</small></div></div>
    </aside>
    <section className="content" id="overview">
      <header className="topbar"><div><p className="eyebrow">YOUR WORKDAY</p><h1>Welcome, {session.user.name.split(" ")[0]}</h1><p className="muted">Your live customer pipeline.</p></div>
        <div className="top-actions"><NotificationCenter session={session}/><AuthPanel appName="Employee workspace" allowedRoles={["sales","operations","manager","admin"]} session={session} onSignedOut={() => setSession(null)}/>{["sales","manager","admin"].includes(session.user.role) && <button onClick={() => setShowForm(!showForm)}>＋ New lead</button>}</div>
      </header>
      <div className="metric-grid">
        <article className="metric"><small>Leads in this view</small><strong>{total}</strong><span>Records from MongoDB</span></article>
        <article className="metric"><small>Open leads loaded</small><strong>{openCount}</strong><span>Not won or lost</span></article>
        <article className="metric"><small>Follow-ups due</small><strong>{dueCount}</strong><span>Among loaded leads</span></article>
        <article className="metric"><small>Won leads loaded</small><strong>{leads.filter(lead => lead.status === "won").length}</strong><span>Current page results</span></article>
      </div>
      {showForm && <section className="panel"><div className="panel-head"><div><p className="eyebrow">NEW CUSTOMER</p><h2>Create a lead</h2></div></div>
        <form className="lead-form" onSubmit={createLead}>
          <label>Customer name<input value={customerName} onChange={e=>setCustomerName(e.target.value)} minLength={2} required/></label>
          <label>Email<input type="email" value={email} onChange={e=>setEmail(e.target.value)}/></label>
          <label>Phone<input value={phone} onChange={e=>setPhone(e.target.value)}/></label>
          <label>Product interest<input value={interest} onChange={e=>setInterest(e.target.value)} placeholder="e.g. Exterior cladding"/></label>
          <label>Priority<select value={priority} onChange={e=>setPriority(e.target.value)}><option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option><option value="urgent">Urgent</option></select></label>
          <label>Next follow-up<input type="datetime-local" value={followUp} onChange={e=>setFollowUp(e.target.value)}/></label>
          <button disabled={busy} type="submit">{busy ? "Saving…" : "Save lead"}</button>
        </form>
      </section>}
      <section className="panel" id="leads"><div className="panel-head"><div><p className="eyebrow">YOUR PIPELINE</p><h2>Customer leads</h2></div><span className="muted">{total} total</span></div>
        <div className="lead-filters"><input aria-label="Search leads" placeholder="Search customer, company or interest" value={query} onChange={e=>setQuery(e.target.value)}/><select aria-label="Filter by status" value={status} onChange={e=>setStatus(e.target.value)}><option value="">All statuses</option>{statuses.map(item=><option key={item} value={item}>{item}</option>)}</select><button onClick={()=>void loadLeads()} disabled={busy}>Refresh</button></div>
        {message && <p className="workspace-message" role="status">{message}</p>}
        {busy ? <p className="muted">Loading leads…</p> : leads.length === 0 ? <div className="empty-state"><b>No leads found</b><p>Create your first lead or change the filters.</p></div> :
          <div className="lead-list">{leads.map(lead=><article className="lead-row" key={lead._id}>
            <div><b>{lead.customerName}</b><small>{[lead.company,lead.email,lead.phone].filter(Boolean).join(" · ") || "No contact details"}</small><small>{lead.interest || "No product interest"} · {lead.priority} priority</small></div>
            <div className="lead-actions"><select aria-label={`Status for ${lead.customerName}`} value={lead.status} disabled={session.user.role === "operations"} onChange={e=>void updateStatus(lead._id,e.target.value)}>{statuses.map(item=><option key={item} value={item}>{item}</option>)}</select>{session.user.role !== "operations" && <button className="text-button" onClick={()=>void addActivity(lead)}>＋ Note</button>}</div>
            <small>{lead.nextFollowUpAt ? `Follow-up: ${new Date(lead.nextFollowUpAt).toLocaleString()}` : "No follow-up set"}</small>
            <small>{lead.activities?.length || 0} activity notes</small>
          </article>)}</div>}
      </section>
      <QuotationManager session={session}/>
      <OperationsConsole session={session}/>
      <p className="disclaimer">Live lead data is loaded from the protected VOX One API. Sales users only see leads assigned to them.</p>
    </section>
  </main>;
}
