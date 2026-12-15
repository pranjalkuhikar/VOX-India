import { useCallback, useEffect, useRef, useState } from "react";
import { authorizedFetch, type AuthSession } from "../lib/authFetch";
import DatePicker from "./DatePicker";

type Props = {
  accessToken: string;
  onSessionRefreshed?: (session: AuthSession) => void;
  onSessionExpired?: () => void;
};
type Employee = { userId: string; name: string; leads: number; won: number; open: number; acceptedQuotes: number; acceptedValuePaise: number };
type ProductPerformance = { productId: string; sku: string; name: string; quantity: number; revenuePaise: number; orders: number };
type DealerPerformance = { dealerId: string; name: string; code?: string; orders: number; revenuePaise: number };
type Overview = {
  range: { from: string; to: string };
  leads: { total: number; open: number; won: number; lost: number; conversionRate: number; byStatus: { _id: string; count: number }[] };
  quotations: { created: number; sentOrLater: number; accepted: number; rejected: number; pending: number; acceptanceRate: number; acceptedValuePaise: number; pendingValuePaise: number };
  employees: Employee[];
  products: ProductPerformance[];
  dealers: DealerPerformance[];
  definitions: Record<string, string>;
};
type ApiResult = { data?: Overview; error?: { message?: string } };
const API_URL = (import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? "http://localhost:4000" : "")).replace(/\/$/, "");
const today = () => new Date().toISOString().slice(0, 10);
const daysAgo = (days: number) => { const date = new Date(); date.setDate(date.getDate() - days); return date.toISOString().slice(0, 10); };
const money = (paise: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(paise / 100);

export default function AnalyticsDashboard({ accessToken, onSessionRefreshed, onSessionExpired }: Props) {
  const [from, setFrom] = useState(daysAgo(29));
  const [to, setTo] = useState(today());
  const [data, setData] = useState<Overview | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const onRefreshRef = useRef(onSessionRefreshed);
  const onExpiredRef = useRef(onSessionExpired);
  onRefreshRef.current = onSessionRefreshed;
  onExpiredRef.current = onSessionExpired;

  const load = useCallback(async () => {
    setBusy(true); setError("");
    try {
      const params = new URLSearchParams({ from, to });
      const response = await authorizedFetch(`${API_URL}/api/v1/analytics/overview?${params}`, {
        token: accessToken,
        clientId: "management",
        onSessionRefreshed: next => onRefreshRef.current?.(next),
        onSessionExpired: () => onExpiredRef.current?.(),
      });
      const result = (await response.json()) as ApiResult;
      if (!response.ok || !result.data) throw new Error(result.error?.message || "Could not load analytics.");
      setData(result.data);
    } catch (err) { setError(err instanceof Error ? err.message : "Could not load analytics."); }
    finally { setBusy(false); }
  }, [accessToken, from, to]);

  useEffect(() => { void load(); }, [load]);
  const maxStatus = Math.max(1, ...(data?.leads.byStatus.map(item => item.count) ?? [1]));
  const statusLabels: Record<string, string> = { new: "New", contacted: "Contacted", qualified: "Qualified", quotation: "Quotation", won: "Won", lost: "Lost" };

  return (
    <section className="analytics" aria-label="Business analytics">
      <div className="analytics-toolbar" id="sales">
        <div>
          <p className="eyebrow">Live business data</p>
          <h2>Performance at a glance</h2>
          <p className="muted">Metrics are calculated from the connected VOX One database.</p>
        </div>
        <form className="date-filter" onSubmit={event => { event.preventDefault(); void load(); }}>
          <div className="date-picker-field">
            <span>From</span>
            <DatePicker
              value={from}
              max={to}
              onChange={setFrom}
              eyebrow="Analytics range"
              title="From date"
              ariaLabel="From date"
              presets={[
                { label: "Today", daysOffset: 0 },
                { label: "-7 Days", daysOffset: -6 },
                { label: "-30 Days", daysOffset: -29 },
              ]}
            />
          </div>
          <div className="date-picker-field">
            <span>To</span>
            <DatePicker
              value={to}
              min={from}
              max={today()}
              onChange={setTo}
              eyebrow="Analytics range"
              title="To date"
              ariaLabel="To date"
              presets={[
                { label: "Today", daysOffset: 0 },
                { label: "Yesterday", daysOffset: -1 },
              ]}
            />
          </div>
          <button type="submit" disabled={busy}>{busy ? "Loading…" : "Apply"}</button>
        </form>
      </div>

      {error && <p className="analytics-error" role="alert">{error}</p>}
      {!data && busy && <div className="panel analytics-empty">Loading business analytics…</div>}

      {data && (
        <>
          <div className="metric-grid analytics-metrics">
            <article className="metric">
              <small>New enquiries</small>
              <strong>{data.leads.total.toLocaleString("en-IN")}</strong>
              <span>{data.leads.open} currently open</span>
            </article>
            <article className="metric">
              <small>Lead conversion</small>
              <strong>{data.leads.conversionRate}%</strong>
              <span>{data.leads.won} leads won</span>
            </article>
            <article className="metric">
              <small>Quotes accepted</small>
              <strong>{data.quotations.accepted.toLocaleString("en-IN")}</strong>
              <span>{data.quotations.acceptanceRate}% of customer decisions</span>
            </article>
            <article className="metric">
              <small>Accepted quote value</small>
              <strong>{money(data.quotations.acceptedValuePaise)}</strong>
              <span>Customer-approved quotations</span>
            </article>
          </div>

          <div className="analytics-grid">
            <section className="panel">
              <div className="panel-head">
                <div>
                  <p className="eyebrow">Lead pipeline</p>
                  <h2>Enquiry funnel</h2>
                </div>
                <span className="muted">{data.leads.total} leads</span>
              </div>
              {data.leads.byStatus.length ? (
                <div className="funnel-list">
                  {data.leads.byStatus.map(item => (
                    <div className="funnel-row" key={item._id}>
                      <span>{statusLabels[item._id] || item._id}</span>
                      <div className="funnel-track">
                        <i style={{ width: `${(item.count / maxStatus) * 100}%` }} />
                      </div>
                      <b>{item.count}</b>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="analytics-empty">No leads were created in this date range.</p>
              )}
              <p className="analytics-note">Lead status is the current status, even when the lead was created earlier in the selected period.</p>
            </section>

            <section className="panel">
              <p className="eyebrow">Quotations</p>
              <h2>Customer decisions</h2>
              <div className="quote-stats">
                <div><small>Created</small><b>{data.quotations.created}</b></div>
                <div><small>Sent or later</small><b>{data.quotations.sentOrLater}</b></div>
                <div className="quote-stat--accepted"><small>Accepted</small><b>{data.quotations.accepted}</b></div>
                <div className="quote-stat--rejected"><small>Rejected</small><b>{data.quotations.rejected}</b></div>
              </div>
              <div className="value-row"><span>Pending sent value</span><b>{money(data.quotations.pendingValuePaise)}</b></div>
              <div className="value-row"><span>Pending sent quotes</span><b>{data.quotations.pending}</b></div>
              <p className="analytics-note">Accepted and rejected counts use the customer decision date. Pending values include all currently sent quotations.</p>
            </section>
          </div>

          <section className="panel employee-panel">
            <div className="panel-head">
              <div>
                <p className="eyebrow">Team performance</p>
                <h2>Employee overview</h2>
              </div>
              <span className="muted">Assigned leads in selected period</span>
            </div>
            {data.employees.length ? (
              <div className="table-scroll">
                <table className="analytics-table">
                  <thead>
                    <tr>
                      <th>Team member</th>
                      <th>Leads</th>
                      <th>Open</th>
                      <th>Won</th>
                      <th>Accepted quotes</th>
                      <th>Accepted value</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.employees.map(employee => (
                      <tr key={employee.userId}>
                        <td>{employee.name}</td>
                        <td>{employee.leads}</td>
                        <td>{employee.open}</td>
                        <td>{employee.won}</td>
                        <td>{employee.acceptedQuotes}</td>
                        <td>{money(employee.acceptedValuePaise)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="analytics-empty">No employee lead activity in this date range.</p>
            )}
          </section>

          <div className="analytics-grid">
            <section className="panel employee-panel">
              <div className="panel-head">
                <div>
                  <p className="eyebrow">Product performance</p>
                  <h2>Top products by order value</h2>
                </div>
                <span className="muted">Non-cancelled orders</span>
              </div>
              {data.products.length ? (
                <div className="table-scroll">
                  <table className="analytics-table">
                    <thead>
                      <tr>
                        <th>Product</th>
                        <th>SKU</th>
                        <th>Units</th>
                        <th>Orders</th>
                        <th>Order value</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.products.map(product => (
                        <tr key={product.productId}>
                          <td>{product.name}</td>
                          <td>{product.sku}</td>
                          <td>{product.quantity}</td>
                          <td>{product.orders}</td>
                          <td>{money(product.revenuePaise)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="analytics-empty">No product orders in this date range.</p>
              )}
            </section>

            <section className="panel employee-panel">
              <div className="panel-head">
                <div>
                  <p className="eyebrow">Dealer performance</p>
                  <h2>Top dealers by order value</h2>
                </div>
                <span className="muted">Non-cancelled orders</span>
              </div>
              {data.dealers.length ? (
                <div className="table-scroll">
                  <table className="analytics-table">
                    <thead>
                      <tr>
                        <th>Dealer</th>
                        <th>Code</th>
                        <th>Orders</th>
                        <th>Order value</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.dealers.map(dealer => (
                        <tr key={dealer.dealerId}>
                          <td>{dealer.name}</td>
                          <td>{dealer.code || "—"}</td>
                          <td>{dealer.orders}</td>
                          <td>{money(dealer.revenuePaise)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="analytics-empty">No dealer orders in this date range.</p>
              )}
            </section>
          </div>

          <p className="analytics-footnote">
            Range: {data.range.from} to {data.range.to}. Product and dealer reports use order creation date and order-time price snapshots. Values are based only on records in this VOX One database, not official VOX India reporting.
          </p>
        </>
      )}
    </section>
  );
}
