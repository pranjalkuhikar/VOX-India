import { useEffect, useState, type FormEvent } from "react";
import AuthPanel, { type AuthSession } from "./components/AuthPanel";
import CustomerQuotations from "./components/CustomerQuotations";

type Product = {
  _id: string;
  name: string;
  slug: string;
  sku: string;
  category: string;
  description: string;
  material?: string;
  finish?: string;
  pricePaise?: number;
  images?: string[];
};
type ProductResponse = { data?: { products: Product[] }; error?: { message?: string } };
type CustomerProject = { _id: string; name: string; spaceType: string; coverage: "floor" | "walls"; lengthM: number; widthM: number; heightM: number; wastagePercent: number; estimatedAreaSqM: number; productName?: string };

const API_URL = (import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? "http://localhost:4000" : "")).replace(/\/$/, "");
const collections = [
  { name: "Exterior cladding", detail: "Durable surfaces for modern facades", tag: "Explore finishes" },
  { name: "Interior panels", detail: "Create warm, refined living spaces", tag: "View collection" },
  { name: "Decking", detail: "Bring outdoor spaces to life", tag: "See options" },
];

export default function App() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [activeQuery, setActiveQuery] = useState("");
  const [category, setCategory] = useState("");
  const [activeCategory, setActiveCategory] = useState("");
  const [catalogueError, setCatalogueError] = useState("");
  const [session, setSession] = useState<AuthSession | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [enquiryPhone, setEnquiryPhone] = useState("");
  const [enquiryMessage, setEnquiryMessage] = useState("");
  const [enquiryStatus, setEnquiryStatus] = useState("");
  const [enquiryBusy, setEnquiryBusy] = useState(false);
  const [projects, setProjects] = useState<CustomerProject[]>([]);
  const [projectName, setProjectName] = useState("");
  const [spaceType, setSpaceType] = useState("living-room");
  const [coverage, setCoverage] = useState<"floor" | "walls">("floor");
  const [lengthM, setLengthM] = useState("5");
  const [widthM, setWidthM] = useState("4");
  const [heightM, setHeightM] = useState("2.8");
  const [wastagePercent, setWastagePercent] = useState("10");
  const [projectProduct, setProjectProduct] = useState("");
  const [projectMessage, setProjectMessage] = useState("");
  const [projectBusy, setProjectBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function loadProducts() {
      setLoading(true);
      setCatalogueError("");
      try {
        const params = new URLSearchParams({ limit: "18" });
        if (activeQuery) params.set("q", activeQuery);
        if (activeCategory) params.set("category", activeCategory);
        const response = await fetch(`${API_URL}/api/v1/products?${params.toString()}`);
        const result = (await response.json()) as ProductResponse;
        if (!response.ok || !result.data) throw new Error(result.error?.message || "Could not load products.");
        if (!cancelled) setProducts(result.data.products);
      } catch (error) {
        if (!cancelled) setCatalogueError(error instanceof Error ? error.message : "Could not load the catalogue.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadProducts();
    return () => { cancelled = true; };
  }, [activeQuery, activeCategory]);

  useEffect(() => {
    if (!session) { setProjects([]); return; }
    let cancelled = false;
    fetch(API_URL + "/api/v1/customer/projects", { headers: { Authorization: "Bearer " + session.token } })
      .then(async response => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error?.message || "Could not load saved projects.");
        if (!cancelled) setProjects(result.data?.projects || []);
      })
      .catch(error => { if (!cancelled) setProjectMessage(error instanceof Error ? error.message : "Could not load saved projects."); });
    return () => { cancelled = true; };
  }, [session]);

  const baseArea = coverage === "floor"
    ? Number(lengthM) * Number(widthM)
    : 2 * (Number(lengthM) + Number(widthM)) * Number(heightM);
  const estimatedArea = Number.isFinite(baseArea) ? baseArea * (1 + Number(wastagePercent) / 100) : 0;

  async function saveProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session) { setProjectMessage("Please sign in to save your project."); return; }
    setProjectBusy(true); setProjectMessage("");
    try {
      const response = await fetch(API_URL + "/api/v1/customer/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + session.token },
        body: JSON.stringify({ name: projectName, spaceType, coverage, lengthM: Number(lengthM), widthM: Number(widthM), heightM: Number(heightM), wastagePercent: Number(wastagePercent), productId: projectProduct || null }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message || "Could not save project.");
      setProjects(current => [result.data.project, ...current]);
      setProjectName(""); setProjectMessage("Project saved. Estimated material area: " + result.data.project.estimatedAreaSqM + " m².");
    } catch (error) { setProjectMessage(error instanceof Error ? error.message : "Could not save project."); }
    finally { setProjectBusy(false); }
  }

  async function deleteProject(projectId: string) {
    if (!session) return;
    setProjectBusy(true); setProjectMessage("");
    try {
      const response = await fetch(API_URL + "/api/v1/customer/projects/" + projectId, { method: "DELETE", headers: { Authorization: "Bearer " + session.token } });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message || "Could not delete project.");
      setProjects(current => current.filter(project => project._id !== projectId));
      setProjectMessage("Project deleted.");
    } catch (error) { setProjectMessage(error instanceof Error ? error.message : "Could not delete project."); }
    finally { setProjectBusy(false); }
  }

  function searchProducts(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setActiveQuery(query.trim());
    setActiveCategory(category);
  }

  const showDemoCollections = !loading && products.length === 0 && !activeQuery;

  async function submitEnquiry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session || !selectedProduct) { setEnquiryStatus("Please sign in before sending an enquiry."); return; }
    setEnquiryBusy(true); setEnquiryStatus("");
    try {
      const response = await fetch(API_URL + "/api/v1/customer/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + session.token },
        body: JSON.stringify({ productName: selectedProduct.name, phone: enquiryPhone, message: enquiryMessage }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message || "Could not send your enquiry.");
      setEnquiryStatus(result.data?.message || "Your enquiry was sent.");
      setEnquiryPhone(""); setEnquiryMessage("");
    } catch (error) { setEnquiryStatus(error instanceof Error ? error.message : "Could not send your enquiry."); }
    finally { setEnquiryBusy(false); }
  }

  return <main className="shell customer">
    <nav className="nav"><a className="brand" href="/">VOX<span>ONE</span></a><div className="navlinks"><a href="#collections">Collections</a><a href="#projects">My projects</a><a href="#contact">Contact</a></div><AuthPanel appName="Customer" allowedRoles={["customer"]} allowRegistration onAuthenticated={setSession} onSignedOut={() => setSession(null)} /></nav>
    <section className="hero"><p className="eyebrow">MATERIALS FOR BETTER SPACES</p><h1>Make room for<br/><em>your vision.</em></h1><p className="sub">Discover surfaces, explore possibilities and plan your next project with VOX One.</p><div className="actions"><a className="primary-link" href="#collections">Explore products</a><a href="#projects">Plan a project ↗</a></div><div className="hero-note">DESIGN STARTS WITH THE RIGHT MATERIAL.</div></section>
    <section id="collections" className="section">
      <div className="section-head"><div><p className="eyebrow">FIND YOUR FINISH</p><h2>Explore collections</h2></div><span className="catalogue-count">{products.length ? `${products.length} products` : "Product discovery"}</span></div>
      <form className="catalogue-search" onSubmit={searchProducts}><input aria-label="Search products" placeholder="Search by product, material or finish" value={query} onChange={(event) => setQuery(event.target.value)} /><select aria-label="Filter by category" value={category} onChange={(event) => setCategory(event.target.value)}><option value="">All categories</option><option value="exterior-cladding">Exterior cladding</option><option value="interior-panels">Interior panels</option><option value="decking">Decking</option><option value="other">Other</option></select><button type="submit">Search</button></form>
      {loading && <p className="catalogue-state">Loading the product catalogue…</p>}
      {catalogueError && <p className="catalogue-state">Live catalogue is not available right now. Showing collection examples instead.</p>}
      {!loading && activeQuery && products.length === 0 && <p className="catalogue-state">No active products matched “{activeQuery}”. Try another search.</p>}
      <div className="cards">
        {products.map((product, i) => <article className="collection" key={product._id}>
          <div className={"swatch swatch"+(i%3)}>{product.images?.[0] ? <img className="product-image" src={product.images[0]} alt={product.name} /> : <span>{product.sku}</span>}</div>
          <h3>{product.name}</h3><p>{product.description}</p>
          <p className="product-meta">{product.material || product.category.replaceAll("-", " ")}{product.finish ? ` · ${product.finish}` : ""}</p>
          {typeof product.pricePaise === "number" && <p className="product-price">{new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:2}).format(product.pricePaise/100)}</p>}
          <button type="button" className="product-detail-button" onClick={() => { setSelectedProduct(product); setEnquiryStatus(""); }}>View product details ↗</button>
        </article>)}
        {showDemoCollections && collections.map((item, i) => <article className="collection" key={item.name}><div className={"swatch swatch"+i}><span>0{i+1}</span></div><h3>{item.name}</h3><p>{item.detail}</p><a href="#contact">{item.tag} ↗</a></article>)}
      </div>
      {showDemoCollections && <p className="catalogue-footnote">These are sample collection categories. Published products will appear here when added by an administrator.</p>}
    </section>
    {selectedProduct && <div className="product-detail-overlay" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setSelectedProduct(null); }}>
      <section className="product-detail-modal" role="dialog" aria-modal="true" aria-labelledby="product-detail-title">
        <div className="product-detail-head"><div><p className="eyebrow">PRODUCT DETAILS</p><h2 id="product-detail-title">{selectedProduct.name}</h2></div><button type="button" className="product-detail-close" onClick={() => setSelectedProduct(null)} aria-label="Close product details">×</button></div>
        {selectedProduct.images?.[0] && <img className="product-detail-image" src={selectedProduct.images[0]} alt={selectedProduct.name}/>}
        <p>{selectedProduct.description}</p>
        <p className="product-meta">{selectedProduct.sku} · {selectedProduct.material || selectedProduct.category.replaceAll("-", " ")}{selectedProduct.finish ? " · " + selectedProduct.finish : ""}</p>
        {typeof selectedProduct.pricePaise === "number" && <p className="product-price">{new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR"}).format(selectedProduct.pricePaise/100)}</p>}
        <div className="product-enquiry">
          <h3>Ask our team about this product</h3>
          {!session && <p className="catalogue-state">Close this panel, sign in from the top navigation, then reopen this product to send your enquiry.</p>}
          <form onSubmit={submitEnquiry}>
            <label>Phone (optional)<input value={enquiryPhone} onChange={event => setEnquiryPhone(event.target.value)} maxLength={25}/></label>
            <label>Your question<textarea value={enquiryMessage} onChange={event => setEnquiryMessage(event.target.value)} maxLength={2000} rows={3} placeholder="Tell us about your project or what you would like to know."/></label>
            <button type="submit" disabled={enquiryBusy || !session}>{enquiryBusy ? "Sending…" : "Send enquiry"}</button>
          </form>
          {enquiryStatus && <p className="catalogue-state" role="status">{enquiryStatus}</p>}
        </div>
      </section>
    </div>}
    {session && <CustomerQuotations session={session} />}
    <section id="projects" className="customer-projects">
      <div className="section-head"><div><p className="eyebrow">PLAN YOUR SPACE</p><h2>Project planner & material estimator</h2><p className="catalogue-state">Estimate floor or wall coverage, add a wastage allowance and save your project.</p></div></div>
      <form className="project-planner-form" onSubmit={saveProject}>
        <label>Project name<input value={projectName} onChange={e => setProjectName(e.target.value)} minLength={2} maxLength={120} required placeholder="e.g. New living room"/></label>
        <label>Space type<select value={spaceType} onChange={e => setSpaceType(e.target.value)}><option value="living-room">Living room</option><option value="bedroom">Bedroom</option><option value="kitchen">Kitchen</option><option value="bathroom">Bathroom</option><option value="balcony">Balcony</option><option value="facade">Facade</option><option value="other">Other</option></select></label>
        <label>Coverage<select value={coverage} onChange={e => setCoverage(e.target.value as "floor" | "walls")}><option value="floor">Floor area</option><option value="walls">Four walls</option></select></label>
        <label>Length (metres)<input type="number" min="0.1" max="100" step="0.1" value={lengthM} onChange={e => setLengthM(e.target.value)} required/></label>
        <label>Width (metres)<input type="number" min="0.1" max="100" step="0.1" value={widthM} onChange={e => setWidthM(e.target.value)} required/></label>
        <label>Wall height (metres)<input type="number" min="0.1" max="20" step="0.1" value={heightM} onChange={e => setHeightM(e.target.value)} required/></label>
        <label>Wastage (%)<input type="number" min="0" max="30" step="1" value={wastagePercent} onChange={e => setWastagePercent(e.target.value)} required/></label>
        <label>Product (optional)<select value={projectProduct} onChange={e => setProjectProduct(e.target.value)}><option value="">Not selected</option>{products.map(product => <option key={product._id} value={product._id}>{product.name}</option>)}</select></label>
        <div className="project-estimate"><small>Estimated material area</small><strong>{Number.isFinite(estimatedArea) && estimatedArea > 0 ? estimatedArea.toFixed(2) : "—"} m²</strong><span>{coverage === "floor" ? "Length × width" : "2 × (length + width) × height"} + {wastagePercent}% wastage</span></div>
        <button type="submit" disabled={projectBusy || !session}>{projectBusy ? "Saving…" : "Save project"}</button>
      </form>
      {!session && <p className="catalogue-state">Sign in to save projects to your account.</p>}
      {projectMessage && <p className="catalogue-state" role="status">{projectMessage}</p>}
      {session && <div className="saved-projects"><h3>My saved projects</h3>{projects.length ? projects.map(project => <article className="saved-project" key={project._id}><div><b>{project.name}</b><small>{project.spaceType.replaceAll("-", " ")} · {project.coverage} · {project.estimatedAreaSqM} m²</small><small>{project.productName || "No product selected"} · {project.wastagePercent}% wastage</small></div><button type="button" className="saved-project-delete" disabled={projectBusy} onClick={() => void deleteProject(project._id)}>Delete</button></article>) : <p className="catalogue-state">No saved projects yet.</p>}</div>}
    </section>
    <footer id="contact">VOX ONE <span>Independent product concept · Not an official VOX India service</span></footer>
  </main>;
}
