import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { authorizedFetch, type AuthSession } from "../lib/authFetch";

type Props = {
  accessToken: string;
  onSessionRefreshed?: (session: AuthSession) => void;
  onSessionExpired?: () => void;
};

type ProductRecord = {
  _id: string;
  name: string;
  slug: string;
  sku: string;
  category: string;
  material?: string;
  finish?: string;
  pricePaise?: number;
  status: "draft" | "active" | "archived";
};

type ListResult = { data?: { products: ProductRecord[] }; error?: { message?: string } };
type SingleResult = { data?: { product: ProductRecord }; error?: { message?: string } };
type SeedResult = { data?: { createdCount: number; products: ProductRecord[] }; error?: { message?: string } };

const API_URL = (import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? "http://localhost:4000" : "")).replace(/\/$/, "");
const money = (paise: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(paise / 100);

export default function ProductManager({ accessToken, onSessionRefreshed, onSessionExpired }: Props) {
  const [name, setName] = useState("");
  const [sku, setSku] = useState("");
  const [category, setCategory] = useState("false-ceilings");
  const [description, setDescription] = useState("");
  const [material, setMaterial] = useState("");
  const [finish, setFinish] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [price, setPrice] = useState("");
  const [status, setStatus] = useState("active");
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [page, setPage] = useState(1);
  const [priceEdits, setPriceEdits] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [created, setCreated] = useState<ProductRecord | null>(null);
  const onRefreshRef = useRef(onSessionRefreshed);
  const onExpiredRef = useRef(onSessionExpired);
  onRefreshRef.current = onSessionRefreshed;
  onExpiredRef.current = onSessionExpired;

  const loadProducts = useCallback(async () => {
    try {
      const response = await authorizedFetch(`${API_URL}/api/v1/products/manage`, {
        token: accessToken,
        clientId: "management",
        onSessionRefreshed: next => onRefreshRef.current?.(next),
        onSessionExpired: () => onExpiredRef.current?.(),
      });
      const result = (await response.json()) as ListResult;
      if (!response.ok || !result.data) return;
      setProducts(result.data.products);
      const nextEdits: Record<string, string> = {};
      for (const item of result.data.products) {
        nextEdits[item._id] = typeof item.pricePaise === "number" ? String(item.pricePaise / 100) : "";
      }
      setPriceEdits(nextEdits);
    } catch {
      // Non-fatal on initial load
    }
  }, [accessToken]);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setErrorMsg("");
    setCreated(null);
    try {
      const payload = {
        name, sku, category, description, material, finish, status,
        ...(price.trim() ? { pricePaise: Math.round(Number(price) * 100) } : {}),
        ...(imageUrl.trim() ? { images: [imageUrl.trim()] } : {}),
      };
      const response = await authorizedFetch(`${API_URL}/api/v1/products`, {
        method: "POST",
        token: accessToken,
        clientId: "management",
        onSessionRefreshed,
        onSessionExpired,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = (await response.json()) as SingleResult;
      if (!response.ok || !result.data) throw new Error(result.error?.message || "Could not save this product.");
      setCreated(result.data.product);
      setName(""); setSku(""); setDescription(""); setMaterial(""); setFinish(""); setImageUrl(""); setPrice(""); setStatus("active");
      setMessage("Product saved successfully.");
      await loadProducts();
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  async function syncWebsiteShowcase() {
    setBusy(true);
    setMessage("");
    setErrorMsg("");
    try {
      const response = await authorizedFetch(`${API_URL}/api/v1/products/seed-showcase`, {
        method: "POST",
        token: accessToken,
        clientId: "management",
        onSessionRefreshed,
        onSessionExpired,
      });
      const result = (await response.json()) as SeedResult;
      if (!response.ok || !result.data) throw new Error(result.error?.message || "Could not sync website products.");
      setProducts(result.data.products);
      const nextEdits: Record<string, string> = {};
      for (const item of result.data.products) {
        nextEdits[item._id] = typeof item.pricePaise === "number" ? String(item.pricePaise / 100) : "";
      }
      setPriceEdits(nextEdits);
      setMessage(
        result.data.createdCount > 0
          ? `Added ${result.data.createdCount} website product(s) with INR prices into your database. They are now available in Quotations & Orders.`
          : "All 8 website showcase products are already in your database.",
      );
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : "Could not sync website products.");
    } finally {
      setBusy(false);
    }
  }

  async function updateProductRow(productId: string, patch: { pricePaise?: number; status?: string }) {
    setBusy(true);
    setMessage("");
    setErrorMsg("");
    try {
      const response = await authorizedFetch(`${API_URL}/api/v1/products/${productId}`, {
        method: "PATCH",
        token: accessToken,
        clientId: "management",
        onSessionRefreshed,
        onSessionExpired,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const result = (await response.json()) as SingleResult;
      if (!response.ok || !result.data) throw new Error(result.error?.message || "Could not update product.");
      setMessage(`Updated ${result.data.product.name}.`);
      await loadProducts();
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : "Could not update product.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel product-manager" id="catalogue-management">
      <div className="panel-head">
        <div>
          <p className="eyebrow">Product catalogue</p>
          <h2>Manage &amp; add products</h2>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="button" className="audit-refresh" onClick={() => void loadProducts()} disabled={busy}>
            ↻ Refresh
          </button>
          <button type="button" onClick={() => void syncWebsiteShowcase()} disabled={busy}>
            Sync website products to DB
          </button>
        </div>
      </div>

      <p className="provisioning-copy">
        Add approved products or click <b>Sync website products to DB</b> to import the 8 website showcase products (with INR prices &amp; images) so they appear immediately in Customer, Workspace Quotations, and Orders.
      </p>

      <form className="product-form" onSubmit={submit}>
        <label>Product name<input value={name} onChange={(e) => setName(e.target.value)} minLength={2} maxLength={120} required /></label>
        <label>SKU<input value={sku} onChange={(e) => setSku(e.target.value)} minLength={2} maxLength={40} required placeholder="e.g. VOX-FC-01" /></label>
        <label>
          Category
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="false-ceilings">False ceilings &amp; soffits</option>
            <option value="exterior-cladding">Exterior cladding</option>
            <option value="interior-panels">Interior panels</option>
            <option value="decking">Decking</option>
            <option value="other">Other</option>
          </select>
        </label>
        <label>Price (INR)<input type="number" min="0" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="e.g. 2450" /></label>
        <label>Material<input value={material} onChange={(e) => setMaterial(e.target.value)} maxLength={120} /></label>
        <label>Finish<input value={finish} onChange={(e) => setFinish(e.target.value)} maxLength={120} /></label>
        <label>Product image URL or path (optional)<input type="text" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} maxLength={2048} placeholder="/customer/images/false-ceiling-living.jpg" /></label>
        <label>
          Visibility
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="active">Publish to customers</option>
            <option value="draft">Draft</option>
          </select>
        </label>
        <label className="product-description">Description<textarea value={description} onChange={(e) => setDescription(e.target.value)} minLength={10} maxLength={3000} required rows={3} /></label>
        <button type="submit" disabled={busy}>{busy ? "Saving…" : "Save product"}</button>
      </form>

      {errorMsg && <p className="analytics-error" role="alert">{errorMsg}</p>}
      {message && <p className="provisioning-message" role="status">{message}</p>}
      {created && <div className="created-account"><b>{created.name}</b><span>{created.sku} · {created.status} · {created.slug}</span></div>}

      <div className="catalogue-db-table">
        <div className="panel-head" style={{ marginTop: 26, marginBottom: 12 }}>
          <div>
            <p className="eyebrow">Database products</p>
            <h3 style={{ margin: "4px 0 0", fontSize: 16 }}>Live catalogue in Database ({products.length})</h3>
          </div>
        </div>

        {products.length === 0 ? (
          <p className="analytics-empty">
            No products in Database yet. Click <b>Sync website products to DB</b> above or add one manually.
          </p>
        ) : (
          (() => {
            const pageSize = 10;
            const total = products.length;
            const pages = Math.max(1, Math.ceil(total / pageSize));
            const currentPage = Math.min(page, pages);
            const pagedProducts = products.slice((currentPage - 1) * pageSize, currentPage * pageSize);

            return (
              <>
                <div className="table-scroll">
                  <table className="analytics-table">
                    <thead>
                      <tr>
                        <th>Product</th>
                        <th>SKU</th>
                        <th>Category</th>
                        <th>Price (INR)</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pagedProducts.map(item => (
                        <tr key={item._id}>
                          <td>
                            <b>{item.name}</b>
                            {(item.material || item.finish) && (
                              <small style={{ display: "block", color: "var(--ink-subtle)", fontWeight: 400 }}>
                                {[item.material, item.finish].filter(Boolean).join(" · ")}
                              </small>
                            )}
                          </td>
                          <td>{item.sku}</td>
                          <td>{item.category.replaceAll("-", " ")}</td>
                          <td>
                            <div className="product-price-edit">
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                aria-label={`Price in INR for ${item.name}`}
                                value={priceEdits[item._id] ?? ""}
                                onChange={e => setPriceEdits(prev => ({ ...prev, [item._id]: e.target.value }))}
                                placeholder="Set INR"
                              />
                              <button
                                type="button"
                                className="audit-refresh"
                                disabled={busy || !priceEdits[item._id]?.trim()}
                                onClick={() => void updateProductRow(item._id, { pricePaise: Math.round(Number(priceEdits[item._id]) * 100) })}
                              >
                                Save
                              </button>
                            </div>
                            {typeof item.pricePaise === "number" && (
                              <small style={{ color: "var(--ink-subtle)" }}>{money(item.pricePaise)}</small>
                            )}
                          </td>
                          <td>
                            <select
                              aria-label={`Status for ${item.name}`}
                              value={item.status}
                              disabled={busy}
                              onChange={e => void updateProductRow(item._id, { status: e.target.value })}
                            >
                              <option value="active">active</option>
                              <option value="draft">draft</option>
                              <option value="archived">archived</option>
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="audit-pagination">
                  <span>
                    Page {currentPage} of {pages}
                    {` · Showing ${(currentPage - 1) * pageSize + 1}–${Math.min(currentPage * pageSize, total)} of ${total.toLocaleString("en-IN")}`}
                  </span>
                  <div>
                    <button type="button" onClick={() => setPage(value => Math.max(1, Math.min(value, pages) - 1))} disabled={currentPage <= 1 || busy}>
                      Previous
                    </button>
                    <button type="button" onClick={() => setPage(value => Math.min(pages, value + 1))} disabled={currentPage >= pages || busy}>
                      Next
                    </button>
                  </div>
                </div>
              </>
            );
          })()
        )}
      </div>
    </section>
  );
}
