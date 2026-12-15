import { useCallback, useEffect, useRef, useState } from "react";
import type { AuthSession } from "./AuthPanel";
import { authorizedCustomerFetch } from "../lib/authFetch";

type Quotation = {
  _id: string;
  quotationNumber: string;
  status: "sent" | "accepted" | "rejected" | "expired";
  items: Array<{ productName: string; sku: string; quantity: number; unitPricePaise: number; lineTotalPaise: number }>;
  subtotalPaise: number;
  taxPaise: number;
  taxRateBps: number;
  totalPaise: number;
  validUntil?: string | null;
  notes?: string;
  customerDecisionAt?: string | null;
  customerDecisionReason?: string;
};
const API_URL = (import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? "http://localhost:4000" : "")).replace(/\/$/, "");
const money = (paise: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(paise / 100);
const customerStatusLabel: Record<Quotation["status"], string> = {
  sent: "Received",
  accepted: "Accepted",
  rejected: "Rejected",
  expired: "Expired",
};

type Props = {
  session: AuthSession;
  onSessionRefreshed?: (session: AuthSession) => void;
  onSessionExpired?: () => void;
  onPendingCountChange?: (count: number) => void;
};

export default function CustomerQuotations({ session, onSessionRefreshed, onSessionExpired, onPendingCountChange }: Props) {
  const [items, setItems] = useState<Quotation[]>([]);
  const [selected, setSelected] = useState<Quotation | null>(null);
  const [decisionReason, setDecisionReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const onRefreshRef = useRef(onSessionRefreshed);
  const onExpiredRef = useRef(onSessionExpired);
  const onPendingRef = useRef(onPendingCountChange);
  onRefreshRef.current = onSessionRefreshed;
  onExpiredRef.current = onSessionExpired;
  onPendingRef.current = onPendingCountChange;

  const request = useCallback(async (path: string, init: RequestInit = {}) => {
    const response = await authorizedCustomerFetch(`${API_URL}/api/v1/customer/quotations${path}`, {
      ...init,
      token: session.token,
      onSessionRefreshed: next => onRefreshRef.current?.(next),
      onSessionExpired: () => onExpiredRef.current?.(),
      headers: { "Content-Type": "application/json", ...init.headers },
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error?.message || "Could not load quotations");
    return result.data;
  }, [session.token]);

  const load = useCallback(async () => {
    setBusy(true); setMessage(""); setErrorMsg("");
    try {
      const data = await request("");
      const nextItems = (data.items || []) as Quotation[];
      setItems(nextItems);
      onPendingRef.current?.(nextItems.filter(item => item.status === "sent").length);
    } catch (error) { setErrorMsg(error instanceof Error ? error.message : "Could not load quotations"); }
    finally { setBusy(false); }
  }, [request]);

  useEffect(() => { void load(); }, [load]);

  async function decide(decision: "accepted" | "rejected") {
    if (!selected) return;
    const trimmedReason = decisionReason.trim();
    if (decision === "rejected" && trimmedReason.length < 3) {
      setErrorMsg("Please enter a short reason or message before rejecting this quotation.");
      return;
    }
    const confirmed = window.confirm(decision === "accepted"
      ? "Accept this quotation? Your choice will be saved to the quotation."
      : "Reject this quotation?");
    if (!confirmed) return;
    setBusy(true); setMessage(""); setErrorMsg("");
    try {
      const data = await request(`/${selected._id}/decision`, {
        method: "PATCH",
        body: JSON.stringify({ decision, reason: trimmedReason }),
      });
      setSelected(data.quotation);
      setDecisionReason("");
      await load();
      setMessage(`Quotation ${selected.quotationNumber} marked ${decision}.`);
    } catch (error) { setErrorMsg(error instanceof Error ? error.message : "Could not submit your decision"); }
    finally { setBusy(false); }
  }

  return (
    <section className="customer-quotes" id="my-quotations">
      <div className="customer-quotes-head">
        <div>
          <p className="eyebrow">Your documents</p>
          <h2>My quotations</h2>
          <p>Review commercial proposals shared by the VOX One team.</p>
        </div>
        <button type="button" className="customer-refresh" onClick={() => void load()} disabled={busy}>
          {busy ? "Refreshing…" : "Refresh"}
        </button>
      </div>
      {errorMsg && <p className="error-banner" role="alert">{errorMsg}</p>}
      {message && <p className="customer-quote-message" role="status">{message}</p>}
      {busy && !items.length ? (
        <p className="customer-quote-empty">Loading your quotations…</p>
      ) : !items.length ? (
        <p className="customer-quote-empty">
          No quotations have been shared with this account yet. Make sure you sign in with the same email address used for your enquiry.
        </p>
      ) : (
        <div className="customer-quote-list">
          {items.map(quote => (
            <article className="customer-quote-row" key={quote._id}>
              <div>
                <b>{quote.quotationNumber}</b>
                <small>
                  {quote.items.length} item(s) · {quote.validUntil ? `Valid until ${new Date(quote.validUntil).toLocaleDateString("en-IN")}` : "No expiry date"}
                </small>
                {quote.customerDecisionReason && (
                  <small style={{ color: quote.status === "rejected" ? "var(--danger)" : "var(--sage)" }}>
                    {quote.status === "rejected" ? "Rejection reason: " : "Note: "}{quote.customerDecisionReason}
                  </small>
                )}
              </div>
              <strong>{money(quote.totalPaise)}</strong>
              <span className={`customer-quote-status ${quote.status}`}>
                {customerStatusLabel[quote.status] || quote.status}
              </span>
              <button type="button" className="customer-view-quote" onClick={() => { setSelected(quote); setDecisionReason(""); setErrorMsg(""); }}>
                View details
              </button>
            </article>
          ))}
        </div>
      )}
      {selected && (
        <div className="customer-quote-overlay" role="presentation" onClick={() => setSelected(null)}>
          <section className="customer-quote-modal" role="dialog" aria-modal="true" aria-label="Quotation details" onClick={event => event.stopPropagation()}>
            <div className="customer-quote-modal-head">
              <div>
                <p className="eyebrow">Price proposal</p>
                <h3>{selected.quotationNumber}</h3>
              </div>
              <button type="button" className="customer-quote-close" onClick={() => setSelected(null)} aria-label="Close">×</button>
            </div>
            <div className="customer-quote-items">
              {selected.items.map((item, index) => (
                <div key={index}>
                  <span>
                    <b>{item.productName}</b>
                    <small>{item.sku} · Qty {item.quantity} · {money(item.unitPricePaise)} each</small>
                  </span>
                  <strong>{money(item.lineTotalPaise)}</strong>
                </div>
              ))}
            </div>
            <div className="customer-quote-totals">
              <span>Subtotal <b>{money(selected.subtotalPaise)}</b></span>
              <span>Tax ({(selected.taxRateBps / 100).toFixed(2)}%) <b>{money(selected.taxPaise)}</b></span>
              <strong>Total <b>{money(selected.totalPaise)}</b></strong>
            </div>
            {selected.validUntil && (
              <p className="customer-quote-note">Valid until {new Date(selected.validUntil).toLocaleDateString("en-IN")}</p>
            )}
            {selected.notes && <p className="customer-quote-note">{selected.notes}</p>}
            <p className="customer-quote-state">
              Status:{" "}
              <span className={`customer-quote-status ${selected.status}`}>
                {customerStatusLabel[selected.status] || selected.status}
              </span>
              {selected.customerDecisionAt ? ` · Decision submitted ${new Date(selected.customerDecisionAt).toLocaleString("en-IN")}` : ""}
            </p>
            {selected.customerDecisionReason && (
              <div className={selected.status === "rejected" ? "error-banner" : "success-banner"}>
                <strong style={{ display: "block", marginBottom: 2 }}>Your message to VOX One</strong>
                {selected.customerDecisionReason}
              </div>
            )}
            {selected.status === "sent" && (
              <div className="customer-quote-decision-box">
                <label className="customer-quote-reason-label">
                  Message or reason (required if rejecting, optional when accepting)
                  <textarea
                    rows={2}
                    maxLength={500}
                    value={decisionReason}
                    onChange={event => setDecisionReason(event.target.value)}
                    placeholder="e.g. Need revised quantity or discount, or confirm delivery schedule"
                  />
                </label>
                {errorMsg && <p className="error-banner" role="alert">{errorMsg}</p>}
                <div className="customer-quote-actions">
                  <button type="button" disabled={busy} onClick={() => void decide("rejected")}>Reject quotation</button>
                  <button type="button" disabled={busy} onClick={() => void decide("accepted")}>Accept quotation</button>
                </div>
              </div>
            )}
            <p className="customer-quote-disclaimer">
              Please confirm final commercial and tax terms with the VOX One team before making payment. This is an independent product concept.
            </p>
          </section>
        </div>
      )}
    </section>
  );
}
