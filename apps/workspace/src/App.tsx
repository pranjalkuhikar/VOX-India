import { useState } from "react";
import AuthPanel, { type AuthSession } from "./components/AuthPanel";

const employeeRoles = ["sales", "operations", "dealer", "manager", "admin"];
const tasks = [
  ["New enquiry", "Aarav Mehta · Exterior cladding", "New", "Today"],
  ["Quotation follow-up", "Studio North · Interior panels", "Follow-up", "Today"],
  ["Dealer coordination", "Urban Build Supplies · Bengaluru", "In progress", "Tomorrow"],
];

export default function App() {
  const [session, setSession] = useState<AuthSession | null>(null);

  if (!session) return <main className="auth-gate">
    <section className="auth-gate-card">
      <a className="brand" href="/">VOX<span>ONE</span></a>
      <p className="eyebrow">EMPLOYEE WORKSPACE</p>
      <h1>Good work starts<br/>with a clear view.</h1>
      <p className="auth-gate-copy">Sign in with your approved team account to access leads, quotations and operations.</p>
      <AuthPanel appName="Employee workspace" allowedRoles={employeeRoles} initialOpen onAuthenticated={setSession} />
      <p className="auth-gate-foot">Access is managed by your VOX One administrator.</p>
    </section>
  </main>;

  return <main className="shell internal">
    <aside className="sidebar">
      <a className="brand" href="/">VOX<span>ONE</span></a>
      <p className="side-label">WORKSPACE</p>
      <a className="active" href="/">◫ Overview</a><a href="#leads">◎ Leads</a><a href="#quotes">▤ Quotations</a><a href="#dealers">◇ Dealers</a><a href="#orders">▣ Orders</a>
      <div className="profile"><div className="avatar">{session.user.name.slice(0, 2).toUpperCase()}</div><div><b>{session.user.name}</b><small>{session.user.role} workspace</small></div></div>
    </aside>
    <section className="content">
      <header className="topbar">
        <div><p className="eyebrow">YOUR WORKDAY</p><h1>Welcome, {session.user.name.split(" ")[0]}</h1></div>
        <div className="top-actions">
          <AuthPanel appName="Employee workspace" allowedRoles={employeeRoles} session={session} onSignedOut={() => setSession(null)} />
          <button>＋ New lead</button>
        </div>
      </header>
      <div className="metric-grid">
        <article className="metric"><small>Open leads</small><strong>24</strong><span>Across all stages</span></article>
        <article className="metric"><small>Quotes to follow up</small><strong>08</strong><span>Needs your attention</span></article>
        <article className="metric"><small>Orders in progress</small><strong>12</strong><span>Current active orders</span></article>
        <article className="metric"><small>Tasks due today</small><strong>05</strong><span>Keep things moving</span></article>
      </div>
      <section className="panel" id="leads">
        <div className="panel-head"><div><p className="eyebrow">YOUR PIPELINE</p><h2>Priority activity</h2></div><a href="#leads">Open lead manager ↗</a></div>
        <div className="task-list">{tasks.map(([title, detail, status, due]) => <div className="task" key={title}><div><b>{title}</b><small>{detail}</small></div><span className="status">{status}</span><small>{due}</small><button className="text-button">Open →</button></div>)}</div>
      </section>
      <p className="disclaimer">Demo workspace with sample data. Business records will be loaded from protected APIs in the next phase.</p>
    </section>
  </main>;
}
