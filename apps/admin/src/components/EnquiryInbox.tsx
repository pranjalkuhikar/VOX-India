import { useCallback, useEffect, useState } from "react";

type Props = { accessToken: string };
type LeadEnquiry = {
  _id: string;
  customerName: string;
  email?: string;
  phone?: string;
  company?: string;
  source?: string;
  interest?: string;
  status: "new" | "contacted" | "qualified" | "quotation" | "won" | "lost";
  priority: string;
  notes?: string;
  assignedTo?: { name?: string; email?: string };
  createdAt?: string;
};

type ApiResult = {
  data?: { items: LeadEnquiry[]; total: number };
  error?: { message?: string };
};

const API_URL = (import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? "http://localhost:4000" : "")).replace(/\/$/, "");
const statuses = ["new", "contacted", "qualified", "quotation", "won", "lost"] as const;

export default function EnquiryInbox({ accessToken }: Props) {
  const [items, setItems] = useState<LeadEnquiry[]>([]);
  const [total, setTotal] = useState(0);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const load = useCallback(async () => {
    setBusy(true);
    setErrorMsg("");
    try {
      const params = new URLSearchParams({ limit: "50" });
      if (query.trim()) params.set("q", query.trim());
      if (status) params.set("status", status);
      const response = await fetch(`${API_URL}/api/v1/leads?${params.toString()}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const result = (await response.json()) as ApiResult;
      if (!response.ok || !result.data) throw new Error(result.error?.message || "Could not load customer enquiries.");
      setItems(result.data.items);
      setTotal(result.data.total);
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : "Could not load customer enquiries.");
    } finally {
      setBusy(false);
    }
  }, [accessToken, query, status]);

  useEffect(() => {
    void load();
  }, [load]);

  async function updateStatus(id: string, nextStatus: string) {
    setErrorMsg("");
    try {
      const response = await fetch(`${API_URL}/api/v1/leads/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ status: nextStatus }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message || "Could not update enquiry status.");
      await load();
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : "Could not update enquiry status.");
    }
  }

  return (
    <section className="panel" id="enquiries" aria-label="Customer enquiries and leads">
      <div className="panel-head">
        <div>
          <p className="eyebrow">Customer inbox</p>
          <h2>Customer enquiries &amp; messages</h2>
          <p className="muted">View phone numbers, product interests, and full messages submitted by customers.</p>
        </div>
        <span className="muted">{total} total</span>
      </div>

      <div className="lead-filters">
        <input
          aria-label="Search customer enquiries"
          placeholder="Search customer, email, or product…"
          value={query}
          onChange={event => setQuery(event.target.value)}
        />
        <select aria-label="Filter enquiries by status" value={status} onChange={event => setStatus(event.target.value)}>
          <option value="">All statuses</option>
          {statuses.map(item => <option key={item} value={item}>{item}</option>)}
        </select>
        <button type="button" onClick={() => void load()} disabled={busy}>
          {busy ? "Loading…" : "Refresh"}
        </button>
      </div>

      {errorMsg && <p className="analytics-error" role="alert">{errorMsg}</p>}

      {!errorMsg && !busy && items.length === 0 ? (
        <div className="empty-state">
          <b>No customer enquiries yet</b>
          <p>Enquiries submitted from the Customer app will appear here with phone number and message.</p>
        </div>
      ) : (
        <div className="lead-list">
          {items.map(item => (
            <article className="lead-row" key={item._id}>
              <div className="lead-primary">
                <div className="lead-avatar" aria-hidden="true">
                  {item.customerName.slice(0, 2).toUpperCase()}
                </div>
                <div className="lead-info">
                  <b>
                    {item.customerName}
                    <span className={`priority-chip ${item.priority}`}>{item.priority}</span>
                    {item.source && <span className="source-chip">{item.source}</span>}
                  </b>
                  <small>
                    {[item.email, item.phone].filter(Boolean).join(" · ") || "No phone or email provided"}
                  </small>
                  <small>{item.interest || "General enquiry"}</small>
                  <p className="lead-message-box">
                    <small>Customer message</small>
                    {item.notes ? item.notes : "No message text included."}
                  </p>
                </div>
              </div>

              <div className="lead-actions">
                <select
                  aria-label={`Enquiry status for ${item.customerName}`}
                  value={item.status}
                  onChange={event => void updateStatus(item._id, event.target.value)}
                >
                  {statuses.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>

              <small>{item.assignedTo?.name ? `Assigned: ${item.assignedTo.name}` : "Unassigned"}</small>
              <small>{item.createdAt ? new Date(item.createdAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "—"}</small>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
