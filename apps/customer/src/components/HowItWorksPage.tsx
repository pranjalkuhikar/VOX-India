type Props = {
  onNavigateHome: () => void;
  onGoToCeilings: () => void;
  onGoToEstimator: () => void;
};

export default function HowItWorksPage({ onNavigateHome, onGoToCeilings, onGoToEstimator }: Props) {
  return (
    <div className="subpage">
      <div className="breadcrumb">
        <button type="button" className="breadcrumb-link" onClick={onNavigateHome}>Home</button>
        <span aria-hidden="true">/</span>
        <span>How VOX One works</span>
      </div>

      <section className="subpage-hero subpage-hero--compact">
        <div>
          <span className="hero-badge"><span className="hero-badge-dot" aria-hidden="true" />Connected business ecosystem</span>
          <h1>From false-ceiling inspiration to <em>fulfilled order.</em></h1>
          <p className="sub">
            VOX One connects customer discovery and room estimation directly to your sales team, regional dealers, warehouse inventory, and executive analytics.
          </p>
        </div>
      </section>

      <section className="ecosystem-grid">
        <article className="ecosystem-card">
          <small className="eyebrow">01 · Customer Studio (/customer/)</small>
          <h3>Explore, estimate &amp; enquire</h3>
          <p>
            Homeowners, architects, and designers browse ceiling, wall, facade, and decking systems, calculate ceiling/wall/floor area with wastage, submit enquiries, and accept or reject quotations online.
          </p>
          <div className="ecosystem-actions">
            <button type="button" className="btn-primary" onClick={onGoToCeilings}>Open False Ceiling Studio</button>
            <button type="button" className="btn-secondary" onClick={onGoToEstimator}>Open Room Estimator</button>
          </div>
        </article>

        <article className="ecosystem-card">
          <small className="eyebrow">02 · Employee Workspace (/workspace/)</small>
          <h3>Leads, quotations &amp; stock</h3>
          <p>
            Sales reps receive customer enquiries as assigned leads with automated follow-up reminders, generate server-priced PDF quotations with revision history, and reserve inventory against active dealer orders.
          </p>
          <div className="ecosystem-actions">
            <a className="btn-secondary" href="/workspace/" target="_blank" rel="noreferrer">Open Employee Workspace ↗</a>
          </div>
        </article>

        <article className="ecosystem-card">
          <small className="eyebrow">03 · Management Console (/admin/)</small>
          <h3>Analytics, catalogue &amp; audit</h3>
          <p>
            Managers monitor live lead conversion funnels, accepted quotation revenue (INR), top products and dealers, publish catalogue updates, provision team roles, and audit all staff activity.
          </p>
          <div className="ecosystem-actions">
            <a className="btn-secondary" href="/admin/" target="_blank" rel="noreferrer">Open Management Console ↗</a>
          </div>
        </article>
      </section>
    </div>
  );
}
