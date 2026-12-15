import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import type { AuthSession } from "./AuthPanel";
import { authorizedFetch } from "../lib/authFetch";

type Props = {
  session: AuthSession;
  onSessionRefreshed?: (session: AuthSession) => void;
  onSessionExpired?: () => void;
};
type Dealer = { _id: string; code: string; name: string; region?: string; status: string; email?: string };
type Product = { _id: string; name: string; sku: string; pricePaise?: number };
type InventoryRow = { _id: string; product: Product; quantityOnHand: number; reorderLevel: number; location?: string; movements?: { delta: number; reason: string; changedAt: string }[] };
type Order = { _id: string; createdAt?: string; orderNumber: string; dealer: Dealer; items: { sku: string; productName: string; quantity: number; lineTotalPaise: number }[]; subtotalPaise: number; status: string; trackingReference?: string; expectedDeliveryAt?: string };
const API_URL = (import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? "http://localhost:4000" : "")).replace(/\/$/, "");
const money = (paise: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(paise / 100);
const orderTransitions: Record<string, string[]> = {
  placed: ["confirmed", "cancelled"], confirmed: ["processing", "cancelled"],
  processing: ["dispatched", "cancelled"], dispatched: ["delivered"], delivered: [], cancelled: [],
};

export default function OperationsConsole({ session, onSessionRefreshed, onSessionExpired }: Props) {
  const [tab, setTab] = useState<"orders" | "dealers" | "inventory">("orders");
  const [dealers, setDealers] = useState<Dealer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [inventory, setInventory] = useState<InventoryRow[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [dealerCode, setDealerCode] = useState("");
  const [dealerName, setDealerName] = useState("");
  const [dealerContact, setDealerContact] = useState("");
  const [dealerEmail, setDealerEmail] = useState("");
  const [dealerRegion, setDealerRegion] = useState("");
  const [selectedDealer, setSelectedDealer] = useState("");
  const [selectedProduct, setSelectedProduct] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [initialQty, setInitialQty] = useState("0");
  const [reorderLevel, setReorderLevel] = useState("5");
  const [location, setLocation] = useState("");
  const [adjustments, setAdjustments] = useState<Record<string, string>>({});
  const [reasons, setReasons] = useState<Record<string, string>>({});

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
    if (!response.ok) throw new Error(result.error?.message || result.error?.code || "Request failed");
    return result.data;
  }, [session.token]);

  const load = useCallback(async () => {
    setBusy(true); setError("");
    try {
      const [dealerData, productData, inventoryData, orderData] = await Promise.all([
        request("/dealers?limit=50"), fetch(`${API_URL}/api/v1/products?limit=50`).then(r => r.json()),
        request("/inventory?limit=50"), request("/orders?limit=50"),
      ]);
      setDealers(dealerData.items);
      setProducts(productData.data?.products ?? []);
      setInventory(inventoryData.items);
      setOrders(orderData.items);
      if (dealerData.items[0]) setSelectedDealer(current => current || dealerData.items[0]._id);
      if (productData.data?.products?.[0]) setSelectedProduct(current => current || productData.data.products[0]._id);
    } catch (err) { setError(err instanceof Error ? err.message : "Could not load operations data."); }
    finally { setBusy(false); }
  }, [request]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    const onProductsUpdated = () => { void load(); };
    window.addEventListener("vox:products-updated", onProductsUpdated);
    return () => window.removeEventListener("vox:products-updated", onProductsUpdated);
  }, [load]);

  async function createDealer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage(""); setError("");
    try {
      await request("/dealers", { method: "POST", body: JSON.stringify({ code: dealerCode, name: dealerName, contactName: dealerContact, email: dealerEmail, region: dealerRegion }) });
      setDealerCode(""); setDealerName(""); setDealerContact(""); setDealerEmail(""); setDealerRegion("");
      setMessage("Dealer created."); await load();
    } catch (err) { setError(err instanceof Error ? err.message : "Could not create dealer."); }
    finally { setBusy(false); }
  }

  async function createOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage(""); setError("");
    try {
      const result = await request("/orders", { method: "POST", body: JSON.stringify({ dealerId: selectedDealer, items: [{ productId: selectedProduct, quantity: Number(quantity) }] }) });
      setMessage(`Order ${result.order.orderNumber} created. Stock was reserved.`);
      setQuantity("1"); await load();
    } catch (err) { setError(err instanceof Error ? err.message : "Could not create order."); }
    finally { setBusy(false); }
  }

  async function changeOrder(order: Order, status: string) {
    setBusy(true); setError(""); setMessage("");
    try {
      await request(`/orders/${order._id}`, { method: "PATCH", body: JSON.stringify({ status }) });
      setMessage(`Order ${order.orderNumber} updated.`); await load();
    } catch (err) { setError(err instanceof Error ? err.message : "Could not update order."); }
    finally { setBusy(false); }
  }

  async function createInventory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      await request("/inventory", { method: "POST", body: JSON.stringify({ productId: selectedProduct, quantityOnHand: Number(initialQty), reorderLevel: Number(reorderLevel), location }) });
      setMessage("Inventory record created."); setInitialQty("0"); setReorderLevel("5"); setLocation(""); await load();
    } catch (err) { setError(err instanceof Error ? err.message : "Could not create inventory record."); }
    finally { setBusy(false); }
  }

  async function adjustStock(row: InventoryRow) {
    const delta = Number(adjustments[row.product._id]);
    const reason = reasons[row.product._id]?.trim();
    if (!Number.isInteger(delta) || delta === 0 || !reason) { setError("Enter a non-zero whole number and a reason."); return; }
    setBusy(true); setError(""); setMessage("");
    try {
      await request(`/inventory/${row.product._id}/adjustments`, { method: "POST", body: JSON.stringify({ delta, reason }) });
      setMessage(`Stock updated for ${row.product.sku}.`);
      setAdjustments(current => ({ ...current, [row.product._id]: "" }));
      setReasons(current => ({ ...current, [row.product._id]: "" }));
      await load();
    } catch (err) { setError(err instanceof Error ? err.message : "Could not adjust stock."); }
    finally { setBusy(false); }
  }

  const canManage = ["manager", "admin"].includes(session.user.role);
  const canAdjust = ["operations", "manager", "admin"].includes(session.user.role);
  return <section className="panel operations-console" id="operations">
    <div className="panel-head"><div><p className="eyebrow">DEALER & OPERATIONS</p><h2>Orders, dealers and inventory</h2><p className="muted">Live operational records from the VOX One API.</p></div><button className="text-button" onClick={() => void load()} disabled={busy}>↻ Refresh</button></div>
    <div className="operations-tabs" role="tablist" aria-label="Operations sections">
      {(["orders", "dealers", "inventory"] as const).map(item => <button key={item} role="tab" aria-selected={tab === item} className={tab === item ? "selected" : ""} onClick={() => setTab(item)}>{item[0].toUpperCase() + item.slice(1)}</button>)}
    </div>
    {error && <p className="operations-error" role="alert">{error}</p>}
    {message && <p className="operations-message" role="status">{message}</p>}
    {tab === "orders" && <>
      <div className="operations-summary"><div><small>Orders loaded</small><b>{orders.length}</b></div><div><small>Active dealers</small><b>{dealers.filter(d => d.status === "active").length}</b></div><div><small>Products with stock</small><b>{inventory.filter(i => i.quantityOnHand > 0).length}</b></div></div>
      <form className="operations-form" onSubmit={createOrder}>
        <label>Dealer<select value={selectedDealer} onChange={e => setSelectedDealer(e.target.value)} required><option value="">Select dealer</option>{dealers.filter(d => d.status === "active").map(d => <option key={d._id} value={d._id}>{d.code} · {d.name}</option>)}</select></label>
        <label>Product<select value={selectedProduct} onChange={e => setSelectedProduct(e.target.value)} required><option value="">Select product</option>{products.map(p => <option key={p._id} value={p._id}>{p.sku} · {p.name}</option>)}</select></label>
        <label>Quantity<input type="number" min="1" step="1" value={quantity} onChange={e => setQuantity(e.target.value)} required /></label>
        <button type="submit" disabled={busy || !selectedDealer || !selectedProduct}>Create order & reserve stock</button>
      </form>
      <p className="operations-hint">Orders need an active dealer, a published product and enough inventory. Stock is reserved when the order is created and returned if the order is cancelled.</p>
      <div className="operations-table-wrap"><table className="operations-table"><thead><tr><th>Order</th><th>Dealer</th><th>Items</th><th>Value</th><th>Status</th><th>Update</th></tr></thead><tbody>
        {orders.map(order => <tr key={order._id}><td><b>{order.orderNumber}</b><small>{new Date(order.createdAt || Date.now()).toLocaleDateString("en-IN")}</small></td><td>{order.dealer?.name || "—"}</td><td>{order.items.map(i => `${i.productName} × ${i.quantity}`).join(", ")}</td><td>{money(order.subtotalPaise)}</td><td><span className="operations-status">{order.status}</span></td><td>{canAdjust && !["delivered", "cancelled"].includes(order.status) ? <select aria-label={`Update ${order.orderNumber}`} value={order.status} disabled={busy} onChange={e => void changeOrder(order, e.target.value)}>{[order.status, ...(orderTransitions[order.status] || [])].map(s => <option key={s} value={s}>{s}</option>)}</select> : "—"}</td></tr>)}
      </tbody></table>{orders.length === 0 && <p className="operations-empty">No orders yet.</p>}</div>
    </>}
    {tab === "dealers" && <>
      {canManage && <form className="operations-form" onSubmit={createDealer}>
        <label>Dealer code<input value={dealerCode} onChange={e => setDealerCode(e.target.value)} placeholder="DLR-001" required minLength={2} maxLength={32}/></label>
        <label>Dealer name<input value={dealerName} onChange={e => setDealerName(e.target.value)} required minLength={2} maxLength={140}/></label>
        <label>Contact person<input value={dealerContact} onChange={e => setDealerContact(e.target.value)}/></label>
        <label>Email<input type="email" value={dealerEmail} onChange={e => setDealerEmail(e.target.value)}/></label>
        <label>Region<input value={dealerRegion} onChange={e => setDealerRegion(e.target.value)}/></label>
        <button type="submit" disabled={busy}>Add dealer</button>
      </form>}
      <div className="operations-table-wrap"><table className="operations-table"><thead><tr><th>Code</th><th>Dealer</th><th>Contact</th><th>Region</th><th>Status</th></tr></thead><tbody>
        {dealers.map(d => <tr key={d._id}><td><b>{d.code}</b></td><td>{d.name}</td><td>{d.email || "—"}</td><td>{d.region || "—"}</td><td><span className="operations-status">{d.status}</span></td></tr>)}
      </tbody></table>{dealers.length === 0 && <p className="operations-empty">No dealers yet. Managers can add the first dealer.</p>}</div>
    </>}
    {tab === "inventory" && <>
      {canManage && <form className="operations-form" onSubmit={createInventory}>
        <label>Product<select value={selectedProduct} onChange={e => setSelectedProduct(e.target.value)} required><option value="">Select product</option>{products.map(p => <option key={p._id} value={p._id}>{p.sku} · {p.name}</option>)}</select></label>
        <label>Opening quantity<input type="number" min="0" step="1" value={initialQty} onChange={e => setInitialQty(e.target.value)} required /></label>
        <label>Reorder level<input type="number" min="0" step="1" value={reorderLevel} onChange={e => setReorderLevel(e.target.value)} required /></label>
        <label>Location<input value={location} onChange={e => setLocation(e.target.value)} maxLength={120} placeholder="Warehouse / city"/></label>
        <button type="submit" disabled={busy || !selectedProduct}>Create inventory record</button>
      </form>}
      <div className="operations-table-wrap"><table className="operations-table"><thead><tr><th>Product</th><th>On hand</th><th>Reorder at</th><th>Location</th><th>Stock adjustment</th></tr></thead><tbody>
        {inventory.map(row => <tr key={row._id}><td><b>{row.product?.name || "Product"}</b><small>{row.product?.sku}</small></td><td><strong className={row.quantityOnHand <= row.reorderLevel ? "low-stock" : ""}>{row.quantityOnHand}</strong></td><td>{row.reorderLevel}</td><td>{row.location || "—"}</td><td>{canAdjust ? <div className="stock-adjust"><input aria-label={`Quantity adjustment for ${row.product?.sku}`} type="number" step="1" value={adjustments[row.product._id] || ""} onChange={e => setAdjustments(current => ({ ...current, [row.product._id]: e.target.value }))} placeholder="+/- qty"/><input aria-label={`Reason for ${row.product?.sku}`} value={reasons[row.product._id] || ""} onChange={e => setReasons(current => ({ ...current, [row.product._id]: e.target.value }))} placeholder="Reason"/><button disabled={busy} onClick={() => void adjustStock(row)}>Save</button></div> : "View only"}</td></tr>)}
      </tbody></table>{inventory.length === 0 && <p className="operations-empty">No inventory records yet. Managers can add opening stock.</p>}</div>
      <p className="operations-hint">Every stock adjustment is recorded with a reason. Stock cannot go below zero.</p>
    </>}
    {busy && <p className="operations-hint">Updating live data…</p>}
  </section>;
}
