import { useState, type FormEvent } from "react";

type Props = { accessToken: string };
type CreatedProduct = { _id?: string; name: string; slug: string; sku: string; status: string };
type Result = { data?: { product: CreatedProduct }; error?: { message?: string } };
const API_URL = (import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? "http://localhost:4000" : "")).replace(/\/$/, "");

export default function ProductManager({ accessToken }: Props) {
  const [name, setName] = useState("");
  const [sku, setSku] = useState("");
  const [category, setCategory] = useState("exterior-cladding");
  const [description, setDescription] = useState("");
  const [material, setMaterial] = useState("");
  const [finish, setFinish] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [price, setPrice] = useState("");
  const [status, setStatus] = useState("draft");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [created, setCreated] = useState<CreatedProduct | null>(null);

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
      const response = await fetch(`${API_URL}/api/v1/products`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify(payload),
      });
      const result = (await response.json()) as Result;
      if (!response.ok || !result.data) throw new Error(result.error?.message || "Could not save this product.");
      setCreated(result.data.product);
      setName(""); setSku(""); setDescription(""); setMaterial(""); setFinish(""); setImageUrl(""); setPrice(""); setStatus("draft");
      setMessage("Product saved successfully.");
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  return <section className="panel product-manager" id="catalogue-management">
    <div className="panel-head"><div><p className="eyebrow">PRODUCT CATALOGUE</p><h2>Add a product</h2></div><span className="muted">Admin / Manager</span></div>
    <p className="provisioning-copy">Add approved product information. Draft products stay hidden from customers until published.</p>
    <form className="product-form" onSubmit={submit}>
      <label>Product name<input value={name} onChange={(e) => setName(e.target.value)} minLength={2} maxLength={120} required /></label>
      <label>SKU<input value={sku} onChange={(e) => setSku(e.target.value)} minLength={2} maxLength={40} required /></label>
      <label>Category<select value={category} onChange={(e) => setCategory(e.target.value)}><option value="false-ceilings">False ceilings & soffits</option><option value="exterior-cladding">Exterior cladding</option><option value="interior-panels">Interior panels</option><option value="decking">Decking</option><option value="other">Other</option></select></label>
      <label>Price (INR, optional)<input type="number" min="0" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} /></label>
      <label>Material<input value={material} onChange={(e) => setMaterial(e.target.value)} maxLength={120} /></label>
      <label>Finish<input value={finish} onChange={(e) => setFinish(e.target.value)} maxLength={120} /></label>
      <label>Product image URL (optional)<input type="url" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} maxLength={2048} /></label>
      <label className="product-description">Description<textarea value={description} onChange={(e) => setDescription(e.target.value)} minLength={10} maxLength={3000} required rows={3} /></label>
      <label>Visibility<select value={status} onChange={(e) => setStatus(e.target.value)}><option value="draft">Draft</option><option value="active">Publish to customers</option></select></label>
      <button type="submit" disabled={busy}>{busy ? "Saving…" : "Save product"}</button>
    </form>
    {errorMsg && <p className="analytics-error" role="alert">{errorMsg}</p>}
    {message && <p className="provisioning-message" role="status">{message}</p>}
    {created && <div className="created-account"><b>{created.name}</b><span>{created.sku} · {created.status} · {created.slug}</span></div>}
  </section>;
}
