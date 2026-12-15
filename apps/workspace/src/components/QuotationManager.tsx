import { useCallback, useEffect, useState } from "react";
import type { AuthSession } from "./AuthPanel";

type LeadOption = { _id: string; customerName: string; company?: string };
type ProductOption = { _id: string; name: string; sku: string; pricePaise: number; category: string };
type QuotationItem = { product: string | ProductOption; sku: string; productName: string; quantity: number; unitPricePaise: number; lineTotalPaise: number };
type Quotation = {
  _id: string; quotationNumber: string; status: "draft" | "sent" | "accepted" | "rejected" | "expired";
  lead: LeadOption | string; items: QuotationItem[]; subtotalPaise: number; taxPaise: number;
  totalPaise: number; taxRateBps: number; validUntil?: string | null; createdAt: string; revisionNumber?: number;\n  notes?: string; revisions?: Array<{ revisionNumber: number; totalPaise: number; reason: string; changedAt: string; items: QuotationItem[] }>;
};
type DraftItem = { productId: string; quantity: number };

const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:4000").replace(/\/$/, "");
const money = (paise: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(paise / 100);
const statusLabels: Quotation["status"][] = ["draft", "sent", "accepted", "rejected", "expired"];

export default function QuotationManager({ session }: { session: AuthSession }) {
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
  const [message, setMessage] = useState("");\n  const [selectedQuotation, setSelectedQuotation] = useState<Quotation | null>(null);\n  const [revisionItems, setRevisionItems] = useState<DraftItem[]>([]);\n  const [revisionReason, setRevisionReason] = useState("");\n  const [revisionTax, setRevisionTax] = useState("18");
  const canCreate = ["sales", "manager", "admin"].includes(session.user.role);
  const canChangeStatus = canCreate;

  const request = useCallback(async (path: string, init: RequestInit = {}) => {
    const response = await fetch(`${API_URL}/api/v1${path}`, {
      ...init,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.token}`, ...init.headers },
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error?.message || "Request failed");
    return result.data;
  }, [session.token]);

  const load = useCallback(async () => {
    setBusy(true); setMessage("");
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
      setMessage(error instanceof Error ? error.message : "Could not load quotations");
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
    event.preventDefault(); setBusy(true); setMessage("");
    try {
      await request("/quotations", {
        method: "POST",
        body: JSON.stringify({
          leadId: selectedLead,
          items: items.filter(item => item.productId).map(item => ({ productId: item.productId, quantity: Number(item.quantity) })),
          taxRateBps: taxBps,
          validUntil: validUntil ? new Date(validUntil).toISOString() : null,
          notes,
        }),
      });
      setShowForm(false); setSelectedLead(""); setItems([{ productId: "", quantity: 1 }]);
      setTaxPercent("18"); setValidUntil(""); setNotes("");
      await load(); setMessage("Quotation created successfully.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not create quotation"); }
    finally { setBusy(false); }
  }

  function openQuotation(quotation: Quotation) {\n    setSelectedQuotation(quotation);\n    setRevisionItems(quotation.items.map(item => ({ productId: typeof item.product === "string" ? item.product : item.product._id, quantity: item.quantity })));\n    setRevisionReason("");\n    setRevisionTax(String(quotation.taxRateBps / 100));\n  }\n\n  async function saveRevision(event: React.FormEvent<HTMLFormElement>) {\n    event.preventDefault();\n    if (!selectedQuotation) return;\n    setBusy(true); setMessage("");\n    try {\n      await request(`/quotations/${selectedQuotation._id}/revisions`, { method: "POST", body: JSON.stringify({ items: revisionItems, taxRateBps: Math.round(Number(revisionTax) * 100), reason: revisionReason }) });\n      setSelectedQuotation(null); await load(); setMessage("New quotation revision saved as a draft.");\n    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not save revision"); }\n    finally { setBusy(false); }\n  }\n\n  async function updateStatus(quotation: Quotation, next: string) {
    try {
      await request(`/quotations/${quotation._id}/status`, { method: "PATCH", body: JSON.stringify({ status: next }) });
      await load(); setMessage(`Quotation ${quotation.quotationNumber} updated.`);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not update quotation"); }
  }

  return <section className="panel quotation-panel" id="quotations">
    <div className="panel-head quotation-heading">
      <div><p className="eyebrow">SALES DOCUMENTS</p><h2>Quotations</h2><p className="muted">Prepare a price proposal from your active product catalogue.</p></div>
      <div className="quotation-heading-actions"><span className="muted">{quotations.length} shown</span>{canCreate && <button onClick={() => setShowForm(value => !value)}>＋ New quotation</button>}</div>
    </div>
    {message && <p className="workspace-message" role="status">{message}</p>}
    {showForm && <form className="quotation-form" onSubmit={createQuotation}>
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
        <label>Valid until<input type="date" value={validUntil} onChange={event => setValidUntil(event.target.value)}/></label>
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
          <div><b>{quotation.quotationNumber} · v{quotation.revisionNumber || 1}</b><small>{lead?.customerName || "Customer lead"} · {quotation.items.length} item(s)</small><small>Created {new Date(quotation.createdAt).toLocaleDateString("en-IN")}</small><button className="text-button" onClick={() => openQuotation(quotation)}>View / PDF / revisions</button></div>
          <div className="quotation-row-items">{quotation.items.map((item, index) => <small key={index}>{item.productName} × {item.quantity}</small>)}</div>
          <div className="quotation-total"><small>Total incl. tax</small><b>{money(quotation.totalPaise)}</b></div>
          <div className="quotation-status"><span className={`quotation-pill ${quotation.status}`}>{quotation.status}</span>{canChangeStatus && next && <button className="text-button" onClick={() => void updateStatus(quotation, next)}>{next === "sent" ? "Mark sent" : "Mark accepted"}</button>}</div>
        </article>;
      })}</div>}
  </section>;
}
