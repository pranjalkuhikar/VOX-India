import { useCallback, useEffect, useRef, useState } from "react";
import { authorizedFetch, type AuthSession } from "../lib/authFetch";
import DatePicker from "./DatePicker";

type Props = {
  accessToken: string;
  onSessionRefreshed?: (session: AuthSession) => void;
  onSessionExpired?: () => void;
};
type AuditActor = { name: string; email: string; role: string } | null;
type AuditEntry = {
  _id: string;
  actor: AuditActor;
  actorRole: string;
  action: string;
  resource: string;
  resourceId: string | null;
  method: string;
  path: string;
  statusCode: number;
  createdAt: string;
};
type ApiResult = { data?: { items: AuditEntry[]; total: number; page: number; pageSize: number }; error?: { message?: string } };
const API_URL = (import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? "http://localhost:4000" : "")).replace(/\/$/, "");
const dateValue = (date: Date) => date.toISOString().slice(0, 10);
const startDate = () => { const date = new Date(); date.setDate(date.getDate() - 6); return dateValue(date); };
const today = () => dateValue(new Date());

export default function AuditHistory({ accessToken, onSessionRefreshed, onSessionExpired }: Props) {
  const [items, setItems] = useState<AuditEntry[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [resource, setResource] = useState("");
  const [from, setFrom] = useState(startDate());
  const [to, setTo] = useState(today());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const onRefreshRef = useRef(onSessionRefreshed);
  const onExpiredRef = useRef(onSessionExpired);
  onRefreshRef.current = onSessionRefreshed;
  onExpiredRef.current = onSessionExpired;
  const pageSize = 10;
  const pages = Math.max(1, Math.ceil(total / pageSize));

  const load = useCallback(async () => {
    setBusy(true);
    setError("");
    try {
      const params = new URLSearchParams({ page: String(page), limit: String(pageSize), from: new Date(from + "T00:00:00.000Z").toISOString(), to: new Date(to + "T23:59:59.999Z").toISOString() });
      if (resource) params.set("resource", resource);
      const response = await authorizedFetch(`${API_URL}/api/v1/audit-logs?${params}`, {
        token: accessToken,
        clientId: "management",
        onSessionRefreshed: next => onRefreshRef.current?.(next),
        onSessionExpired: () => onExpiredRef.current?.(),
      });
      const result = (await response.json()) as ApiResult;
      if (!response.ok || !result.data) throw new Error(result.error?.message || "Could not load employee activity.");
      setItems(result.data.items);
      setTotal(result.data.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load employee activity.");
    } finally {
      setBusy(false);
    }
  }, [accessToken, page, resource, from, to]);

  useEffect(() => { void load(); }, [load]);

  return <section className="panel audit-history" id="audit-history" aria-label="Employee audit history">
    <div className="panel-head audit-head">
      <div><p className="eyebrow">ACCOUNTABILITY</p><h2>Employee activity history</h2><p className="muted">Successful changes made by your team across VOX One.</p></div>
      <button type="button" className="audit-refresh" onClick={() => void load()} disabled={busy}>{busy ? "Loading…" : "Refresh"}</button>
    </div>
    <form className="audit-filters" onSubmit={event => { event.preventDefault(); setPage(1); void load(); }}>
      <label>Resource<select value={resource} onChange={event => { setResource(event.target.value); setPage(1); }}>
        <option value="">All resources</option><option value="leads">Leads</option><option value="quotations">Quotations</option><option value="products">Products</option><option value="orders">Orders</option><option value="inventory">Inventory</option><option value="dealers">Dealers</option><option value="auth">Team accounts</option>
      </select></label>
      <div className="date-picker-field">
        <span>From</span>
        <DatePicker
          value={from}
          max={to}
          onChange={value => { setFrom(value); setPage(1); }}
          eyebrow="Activity range"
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
          onChange={value => { setTo(value); setPage(1); }}
          eyebrow="Activity range"
          title="To date"
          ariaLabel="To date"
          presets={[
            { label: "Today", daysOffset: 0 },
            { label: "Yesterday", daysOffset: -1 },
          ]}
        />
      </div>
    </form>
    {error && <p className="analytics-error" role="alert">{error}</p>}
    <div className="audit-summary"><b>{total.toLocaleString("en-IN")}</b><span>recorded actions in this date range</span></div>
    {busy && items.length === 0 ? <p className="analytics-empty">Loading activity…</p> : items.length === 0 ? <p className="analytics-empty">No employee activity found for these filters.</p> :
      <div className="table-scroll"><table className="analytics-table audit-table"><thead><tr><th>Team member</th><th>Action</th><th>Resource</th><th>When</th><th>Result</th></tr></thead><tbody>
        {items.map(item => <tr key={item._id}>
          <td><b>{item.actor?.name || "Former account"}</b><small>{item.actor?.email || item.actorRole}</small></td>
          <td><span className="audit-action">{item.action.replace(":", " · ")}</span><small>{item.path}</small></td>
          <td>{item.resource}{item.resourceId ? <small>{item.resourceId}</small> : null}</td>
          <td>{new Date(item.createdAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</td>
          <td><span className="audit-status">{item.statusCode}</span></td>
        </tr>)}
      </tbody></table></div>}
    <div className="audit-pagination">
      <span>
        Page {page} of {pages}
        {total > 0 && ` · Showing ${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, total)} of ${total.toLocaleString("en-IN")}`}
      </span>
      <div><button type="button" onClick={() => setPage(value => Math.max(1, value - 1))} disabled={page <= 1 || busy}>Previous</button><button type="button" onClick={() => setPage(value => Math.min(pages, value + 1))} disabled={page >= pages || busy}>Next</button></div>
    </div>
    <p className="analytics-note">Only successful employee changes are recorded. Request bodies, passwords and tokens are never stored in these activity records.</p>
  </section>;
}
