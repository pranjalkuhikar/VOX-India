import { useCallback, useEffect, useRef, useState } from "react";
import type { AuthSession } from "./AuthPanel";
import DatePicker from "./DatePicker";
import { authorizedFetch } from "../lib/authFetch";

type LeadOption = { _id: string; customerName: string; company?: string };
type ProductOption = { _id: string; name: string; sku: string; pricePaise: number; category: string };
type QuotationItem = { product: string | ProductOption; sku: string; productName: string; quantity: number; unitPricePaise: number; lineTotalPaise: number };
type Quotation = {
  _id: string; quotationNumber: string; status: "draft" | "sent" | "accepted" | "rejected" | "expired";
  lead: LeadOption | string; items: QuotationItem[]; subtotalPaise: number; taxPaise: number;
  totalPaise: number; taxRateBps: number; validUntil?: string | null; createdAt: string; revisionNumber?: number;
  notes?: string; customerDecisionAt?: string | null; customerDecisionReason?: string;
  revisions?: Array<{ revisionNumber: number; totalPaise: number; reason: string; changedAt: string; items: QuotationItem[] }>;
};
type DraftItem = { productId: string; quantity: number };

const API_URL = (import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? "http://localhost:4000" : "")).replace(/\/$/, "");
const money = (paise: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(paise / 100);

type Props = {
  session: AuthSession;
  onSessionRefreshed?: (session: AuthSession) => void;
  onSessionExpired?: () => void;
};

export default function QuotationManager({ session, onSessionRefreshed, onSessionExpired }: Props) {
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [leads, setLeads] = useState<LeadOption[]>([]);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [selectedLead, setSelectedLead] = useState("");
  const [items, setItems] = useState<DraftItem[]>([{ productId: "", quantity: 1 }]);
  const [taxPercent, setTaxPercent] = useState("18");
  const [validUntil, setValidUntil] = useState("");
  const [notes, setNotes] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [selectedQuotation, setSelectedQuotation] = useState<Quotation | null>(null);
  const [revisionItems, setRevisionItems] = useState<DraftItem[]>([]);
  const [revisionReason, setRevisionReason] = useState("");
  const [revisionTax, setRevisionTax] = useState("18");
  const canCreate = ["sales", "manager", "admin"].includes(session.user.role);
  const canManageProducts = ["manager", "admin"].includes(session.user.role);
  const canChangeStatus = canCreate;

  const onRefreshRef = useRef(onSessionRefreshed);
  const onExpiredRef = useRef(onSessionExpired);
  onRefreshRef.current = onSessionRefreshed;
  onExpiredRef.current = onSessionExpired;

  const request = useCallback(async (path: string, init: RequestInit = {}) => {
    const response = await authorizedFetch(`${API_URL}/api/v1${path}`, {
      ...init,
      token: session.token,
      clientId: "workspace",
      onSessionRefreshed: next => onRefreshRef.current?.(next),
      onSessionExpired: () => onExpiredRef.current?.(),
      headers: { "Content-Type": "application/json", ...init.headers },
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error?.message || "Request failed");
    return result.data;
  }, [session.token]);

  const load = useCallback(async () => {
    setBusy(true); setMessage(""); setErrorMsg("");
    try {
      const [quoteData, leadData, productData] = await Promise.all([
        request("/quotations?limit=50"),
        request("/leads?limit=50"),
        request("/products?limit=50"),
      ]);
      setQuotations(quoteData.items || []);
      setLeads(leadData.items || []);
      setProducts((productData.products || []).filter((product: ProductOption & { status?: string }) => product.pricePaise !== undefined));
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : "Could not load quotations");
    } finally { setBusy(false); }
  }, [request]);

  useEffect(() => { void load(); }, [load]);

  const estimate = items.reduce((sum, item) => {
    const product = products.find(option => option._id === item.productId);
    return sum + (product ? product.pricePaise * Math.max(0, item.quantity || 0) : 0);
  }, 0);
  const taxBps = Math.round(Number(taxPercent || 0) * 100);
  const taxEstimate = Math.round(estimate * taxBps / 10000);

  function changeItem(index: number, patch: Partial<DraftItem>) {
    setItems(current => current.map((item, i) => i === index ? { ...item, ...patch } : item));
  }

  async function createQuotation(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage(""); setErrorMsg("");
    try {
      await request("/quotations", {
        method: "POST",
        body: JSON.stringify({
          leadId: selectedLead,
          items: items.filter(item => item.productId).map(item => ({ productId: item.productId, quantity: Number(item.quantity) })),
          taxRateBps: taxBps,
          validUntil: validUntil ? new Date(`${validUntil}T12:00:00`).toISOString() : null,
          notes,
        }),
      });
      setShowForm(false); setSelectedLead(""); setItems([{ productId: "", quantity: 1 }]);
      setTaxPercent("18"); setValidUntil(""); setNotes("");
      await load(); setMessage("Quotation created successfully.");
    } catch (error) { setErrorMsg(error instanceof Error ? error.message : "Could not create quotation"); }
    finally { setBusy(false); }
  }

  function openQuotation(quotation: Quotation) {
    setSelectedQuotation(quotation);
    setRevisionItems(quotation.items.map(item => ({ productId: typeof item.product === "string" ? item.product : item.product._id, quantity: item.quantity })));
    setRevisionReason("");
    setRevisionTax(String(quotation.taxRateBps / 100));
  }

  async function saveRevision(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedQuotation) return;
    setBusy(true); setMessage(""); setErrorMsg("");
    try {
      await request(`/quotations/${selectedQuotation._id}/revisions`, { method: "POST", body: JSON.stringify({ items: revisionItems, taxRateBps: Math.round(Number(revisionTax) * 100), reason: revisionReason }) });
      setSelectedQuotation(null); await load(); setMessage("New quotation revision saved as a draft.");
    } catch (error) { setErrorMsg(error instanceof Error ? error.message : "Could not save revision"); }
    finally { setBusy(false); }
  }

  async function updateStatus(quotation: Quotation, next: string) {
    setErrorMsg("");
    try {
      await request(`/quotations/${quotation._id}/status`, { method: "PATCH", body: JSON.stringify({ status: next }) });
      await load(); setMessage(`Quotation ${quotation.quotationNumber} updated.`);
    } catch (error) { setErrorMsg(error instanceof Error ? error.message : "Could not update quotation"); }
  }

  async function syncProductsNow() {
    setBusy(true); setErrorMsg(""); setMessage("");
    try {
      const data = await request("/products/seed-showcase", { method: "POST" });
      await load();
      window.dispatchEvent(new CustomEvent("vox:products-updated"));
      setMessage(
        data.createdCount > 0
          ? `Added ${data.createdCount} website products with INR prices. Select one below to quote.`
          : "Website products loaded.",
      );
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : "Could not load website products.");
    } finally { setBusy(false); }
  }

  return <section className="panel quotation-panel" id="quotations">
    <div className="panel-head quotation-heading">
      <div><p className="eyebrow">SALES DOCUMENTS</p><h2>Quotations</h2><p className="muted">Prepare a price proposal from your active product catalogue.</p></div>
      <div className="quotation-heading-actions">
        <span className="muted">{quotations.length} shown</span>
        <button type="button" className="text-button" onClick={() => void load()} disabled={busy}>↻ Refresh</button>
        {canCreate && <button onClick={() => setShowForm(value => !value)}>{showForm ? "Close form" : "＋ New quotation"}</button>}
      </div>
    </div>
    {errorMsg && <p className="workspace-error" role="alert">{errorMsg}</p>}
    {message && <p className="workspace-message" role="status">{message}</p>}
    {showForm && <form className="quotation-form" onSubmit={createQuotation}>
      {products.length === 0 && (
        <div className="workspace-error" role="status" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <span>
            No published priced products found in the database yet. {canManageProducts ? "Load the 8 website products now or add one in Admin." : "Ask an Admin/Manager to publish products in Admin."}
          </span>
          {canManageProducts && (
            <button type="button" disabled={busy} onClick={() => void syncProductsNow()}>
              Load 8 website products now
            </button>
          )}
        </div>
      )}
      <label>Customer lead<select required value={selectedLead} onChange={event => setSelectedLead(event.target.value)}><option value="">Choose a lead</option>{leads.map(lead => <option key={lead._id} value={lead._id}>{lead.customerName}{lead.company ? ` — ${lead.company}` : ""}</option>)}</select></label>
      <div className="quotation-items-head"><b>Products</b><button type="button" className="text-button" onClick={() => setItems(current => [...current, { productId: "", quantity: 1 }])}>＋ Add product</button></div>
      {items.map((item, index) => {
        const product = products.find(option => option._id === item.productId);
        return <div className="quotation-item-editor" key={index}>
          <label>Product<select required value={item.productId} onChange={event => changeItem(index, { productId: event.target.value })}><option value="">Choose product</option>{products.map(option => <option key={option._id} value={option._id}>{option.name} · {option.sku} · {money(option.pricePaise)}</option>)}</select></label>
          <label>Quantity<input type="number" min="1" max="10000" required value={item.quantity} onChange={event => changeItem(index, { quantity: Number(event.target.value) })}/></label>
          <div className="quotation-line-price"><small>Line total</small><b>{product ? money(product.pricePaise * item.quantity) : "—"}</b></div>
          {items.length > 1 && <button type="button" className="text-button remove-item" onClick={() => setItems(current => current.filter((_, i) => i !== index))}>Remove</button>}
        </div>;
      })}
      <div className="quotation-form-extras">
        <label>Tax rate (%)<input type="number" min="0" max="100" step="0.01" value={taxPercent} onChange={event => setTaxPercent(event.target.value)}/></label>
        <div className="date-picker-field">
          <span>Valid until</span>
          <DatePicker
            value={validUntil}
            onChange={setValidUntil}
            eyebrow="Proposal validity"
            title="Valid until date"
            emptyLabel="Select expiry date"
            allowClear
            presets={[
              { label: "Today", daysOffset: 0 },
              { label: "+7 Days", daysOffset: 7 },
              { label: "+15 Days", daysOffset: 15 },
              { label: "+30 Days", daysOffset: 30 },
            ]}
          />
        </div>
        <label className="quotation-notes">Notes<textarea rows={2} maxLength={2000} value={notes} onChange={event => setNotes(event.target.value)} placeholder="Optional terms or notes"/></label>
      </div>
      <div className="quotation-estimate"><span>Estimated subtotal <b>{money(estimate)}</b></span><span>Estimated tax <b>{money(taxEstimate)}</b></span><span className="estimate-total">Estimated total <strong>{money(estimate + taxEstimate)}</strong></span></div>
      <p className="muted">Final prices are read from the server catalogue when you save. Tax rate is configurable; confirm tax treatment with finance.</p>
      <button type="submit" disabled={busy || !selectedLead || items.some(item => !item.productId || item.quantity < 1)}>{busy ? "Saving…" : "Create draft quotation"}</button>
    </form>}
    {busy && quotations.length === 0 ? <p className="muted">Loading quotations…</p> : quotations.length === 0 ? <div className="empty-state"><b>No quotations yet</b><p>Create a quotation from a customer lead to get started.</p></div> :
      <div className="quotation-list">{quotations.map(quotation => {
        const lead = typeof quotation.lead === "string" ? null : quotation.lead;
        const next = quotation.status === "draft" ? "sent" : quotation.status === "sent" ? "accepted" : "";
        return <article className="quotation-row" key={quotation._id}>
          <div>
            <b>{quotation.quotationNumber} · v{quotation.revisionNumber || 1}</b>
            <small>{lead?.customerName || "Customer lead"} · {quotation.items.length} item(s)</small>
            <small>Created {new Date(quotation.createdAt).toLocaleDateString("en-IN")}</small>
            {quotation.customerDecisionReason && (
              <p className={quotation.status === "rejected" ? "workspace-error" : "workspace-message"} style={{ margin: "8px 0 4px", padding: "7px 10px" }}>
                <strong>{quotation.status === "rejected" ? "Customer rejection reason:" : "Customer note:"}</strong> {quotation.customerDecisionReason}
              </p>
            )}
            <button className="text-button" onClick={() => openQuotation(quotation)}>View / PDF / revisions</button>
          </div>
          <div className="quotation-row-items">{quotation.items.map((item, index) => <small key={index}>{item.productName} × {item.quantity}</small>)}</div>
          <div className="quotation-total"><small>Total incl. tax</small><b>{money(quotation.totalPaise)}</b></div>
          <div className="quotation-status"><span className={`quotation-pill ${quotation.status}`}>{quotation.status}</span>{canChangeStatus && next && <button className="text-button" onClick={() => void updateStatus(quotation, next)}>{next === "sent" ? "Mark sent" : "Mark accepted"}</button>}</div>
        </article>;
      })}</div>}
    {selectedQuotation && <div className="quotation-modal-backdrop" role="presentation" onClick={() => setSelectedQuotation(null)}>
      <section className="quotation-modal" role="dialog" aria-modal="true" aria-label="Quotation details" onClick={event => event.stopPropagation()}>
        <div className="quotation-modal-actions">
          <button type="button" className="text-button" onClick={() => setSelectedQuotation(null)}>Close</button>
          {canChangeStatus && selectedQuotation.status === "draft" && (
            <button
              type="button"
              onClick={async () => {
                await updateStatus(selectedQuotation, "sent");
                setSelectedQuotation(current => current ? { ...current, status: "sent" } : null);
              }}
            >
              Send to customer
            </button>
          )}
          <button type="button" onClick={() => window.print()}>Print / Save PDF</button>
        </div>
        <div className="quotation-print-sheet">
          <div className="quotation-document-brand"><span>VOX ONE</span><small>Independent product concept · Quotation</small></div>
          <div className="quotation-document-title"><div><p className="eyebrow">PRICE PROPOSAL</p><h1>{selectedQuotation.quotationNumber}</h1><p>Revision {selectedQuotation.revisionNumber || 1} · {selectedQuotation.status.toUpperCase()}</p></div><div><small>Issue date</small><b>{new Date(selectedQuotation.createdAt).toLocaleDateString("en-IN")}</b>{selectedQuotation.validUntil && <><small>Valid until</small><b>{new Date(selectedQuotation.validUntil).toLocaleDateString("en-IN")}</b></>}</div></div>
          <h3>Quotation items</h3><table className="quotation-document-table"><thead><tr><th>Product</th><th>SKU</th><th>Qty</th><th>Unit price</th><th>Amount</th></tr></thead><tbody>{selectedQuotation.items.map((item, index) => <tr key={index}><td>{item.productName}</td><td>{item.sku}</td><td>{item.quantity}</td><td>{money(item.unitPricePaise)}</td><td>{money(item.lineTotalPaise)}</td></tr>)}</tbody></table>
          <div className="quotation-document-totals"><span>Subtotal <b>{money(selectedQuotation.subtotalPaise)}</b></span><span>Tax ({(selectedQuotation.taxRateBps / 100).toFixed(2)}%) <b>{money(selectedQuotation.taxPaise)}</b></span><strong>Total <b>{money(selectedQuotation.totalPaise)}</b></strong></div>
          {selectedQuotation.notes && <div className="quotation-document-notes"><h3>Notes</h3><p>{selectedQuotation.notes}</p></div>}
          <p className="quotation-document-foot">This document is generated by the VOX One independent product concept. Confirm final pricing, tax and commercial terms before sharing externally.</p>
        </div>
        {selectedQuotation.customerDecisionReason && (
          <div className={selectedQuotation.status === "rejected" ? "workspace-error quotation-feedback-card" : "workspace-message quotation-feedback-card"}>
            <b>{selectedQuotation.status === "rejected" ? "Customer rejection message" : "Customer feedback"}</b>
            <p style={{ margin: "4px 0 0" }}>{selectedQuotation.customerDecisionReason}</p>
          </div>
        )}
        {(selectedQuotation.revisions?.length || 0) > 0 && <div className="quotation-revision-history"><h3>Previous revisions</h3>{selectedQuotation.revisions?.map(revision => <div key={revision.revisionNumber}><b>Revision {revision.revisionNumber}</b><span>{money(revision.totalPaise)}</span><small>{revision.reason} · {new Date(revision.changedAt).toLocaleString("en-IN")}</small></div>)}</div>}
        {canCreate && ["draft", "sent"].includes(selectedQuotation.status) && <form className="quotation-revision-form" onSubmit={saveRevision}><h3>Create revision {((selectedQuotation.revisionNumber || 1) + 1)}</h3><p className="muted">The previous version will be saved in history. This revision becomes a new draft.</p>{revisionItems.map((item, index) => <div className="quotation-item-editor" key={index}><label>Product<select required value={item.productId} onChange={event => setRevisionItems(current => current.map((line, i) => i === index ? { ...line, productId: event.target.value } : line))}>{products.map(product => <option key={product._id} value={product._id}>{product.name} · {product.sku}</option>)}</select></label><label>Quantity<input type="number" min="1" max="10000" required value={item.quantity} onChange={event => setRevisionItems(current => current.map((line, i) => i === index ? { ...line, quantity: Number(event.target.value) } : line))}/></label><button type="button" className="text-button" onClick={() => setRevisionItems(current => current.filter((_, i) => i !== index))} disabled={revisionItems.length === 1}>Remove</button></div>)}<button type="button" className="text-button" onClick={() => setRevisionItems(current => [...current, { productId: products[0]?._id || "", quantity: 1 }])} disabled={!products.length}>＋ Add item</button><label>Tax rate (%)<input type="number" min="0" max="100" step="0.01" value={revisionTax} onChange={event => setRevisionTax(event.target.value)}/></label><label>Reason for revision<textarea required minLength={3} maxLength={500} value={revisionReason} onChange={event => setRevisionReason(event.target.value)} placeholder="Explain what changed"/></label><button type="submit" disabled={busy || !revisionReason.trim() || revisionItems.some(item => !item.productId || item.quantity < 1)}>{busy ? "Saving…" : "Save new revision"}</button></form>}
      </section>
    </div>}
  </section>;
}
