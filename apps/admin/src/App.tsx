import { useState } from "react";
import AuthPanel, { type AuthSession } from "./components/AuthPanel";
import TeamProvisioning from "./components/TeamProvisioning";
import ProductManager from "./components/ProductManager";

const managementRoles = ["admin", "manager"];
const bars = [42, 58, 48, 72, 64, 86, 70, 94, 76, 62, 88, 100];

export default function App() {
  const [session, setSession] = useState<AuthSession | null>(null);

  if (!session) return <main className="auth-gate">
    <section className="auth-gate-card">
      <a className="brand" href="/">VOX<span>ONE</span></a>
      <p className="eyebrow">MANAGEMENT CONSOLE</p>
      <h1>See the whole<br/>business clearly.</h1>
      <p className="auth-gate-copy">Sign in with an approved manager or administrator account to access business insights.</p>
      <AuthPanel appName="Management" allowedRoles={managementRoles} initialOpen onAuthenticated={setSession} />
      <p className="auth-gate-foot">Management access is restricted to approved roles.</p>
    </section>
  </main>;

  return <main className="shell internal">
    <aside className="sidebar">
      <a className="brand" href="/">VOX<span>ONE</span></a>
      <p className="side-label">MANAGEMENT</p>
      <a className="active" href="/">▦ Overview</a><a href="#sales">↗ Sales performance</a><a href="#products">◇ Products</a><a href="#team">◎ Team activity</a><a href="#settings">⚙ Settings</a>
      <div className="profile"><div className="avatar">{session.user.name.slice(0, 2).toUpperCase()}</div><div><b>{session.user.name}</b><small>{session.user.role}</small></div></div>
    </aside>
    <section className="content">
      <header className="topbar">
        <div><p className="eyebrow">BUSINESS INTELLIGENCE</p><h1>Management overview</h1><p className="muted">A clear view of activity across your business.</p></div>
        <div className="top-actions"><AuthPanel appName="Management" allowedRoles={managementRoles} session={session} onSignedOut={() => setSession(null)} /><button className="outline">Last 30 days⌄</button></div>
      </header>
      <div className="metric-grid">
        <article className="metric"><small>Total enquiries</small><strong>1,284</strong><span className="positive">↑ 12.8% vs prior period</span></article>
        <article className="metric"><small>Quotes created</small><strong>846</strong><span className="positive">↑ 8.4% vs prior period</span></article>
        <article className="metric"><small>Conversion rate</small><strong>18.6%</strong><span className="positive">↑ 2.1 pts vs prior period</span></article>
        <article className="metric"><small>Active dealers</small><strong>64</strong><span>Across current territories</span></article>
      </div>
      {session.user.role === "admin" && <TeamProvisioning accessToken={session.token} />}
      {(session.user.role === "admin" || session.user.role === "manager") && <ProductManager accessToken={session.token} />}
      <section className="panel" id="sales">
        <div className="panel-head"><div><p className="eyebrow">SALES OVERVIEW</p><h2>Enquiry activity</h2></div><span className="muted">Illustrative demo data</span></div>
        <div className="chart">{bars.map((height, i) => <div className="bar-wrap" key={i}><div className="bar" style={{ height: height + "%" }} /><small>{["W1", "W2", "W3", "W4"][i % 4]}</small></div>)}</div>
      </section>
      <div className="bottom-grid">
        <section className="panel" id="products"><p className="eyebrow">CATALOGUE</p><h2>Top product groups</h2><p className="rowline">Exterior cladding <b>38%</b></p><p className="rowline">Interior panels <b>31%</b></p><p className="rowline">Decking <b>19%</b></p></section>
        <section className="panel" id="team"><p className="eyebrow">OPERATIONS</p><h2>Team snapshot</h2><p className="rowline">Open leads <b>124</b></p><p className="rowline">Pending quotations <b>36</b></p><p className="rowline">Orders in progress <b>52</b></p></section>
      </div>
      <p className="disclaimer">All figures shown are illustrative placeholders, not VOX India business data.</p>
    </section>
  </main>;
}
