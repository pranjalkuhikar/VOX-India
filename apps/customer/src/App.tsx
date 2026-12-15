import { useEffect, useMemo, useState, type FormEvent } from "react";
import AuthPanel, { type AuthSession } from "./components/AuthPanel";
import { ThemeToggle } from "./components/ThemeToggle";
import CustomerQuotations from "./components/CustomerQuotations";
import FalseCeilingsPage from "./components/FalseCeilingsPage";
import HowItWorksPage from "./components/HowItWorksPage";
import RoomBlueprintSvg from "./components/RoomBlueprintSvg";
import { authorizedCustomerFetch } from "./lib/authFetch";
import { showcaseProducts, type ShowcaseProduct } from "./data/showcaseCatalog";

type PageView = "home" | "false-ceilings" | "collections" | "estimator" | "quotations" | "how-it-works";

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
  coveragePerUnitSqM?: number;
  images?: string[];
  swatches?: { name: string; hex: string }[];
  highlights?: string[];
  isShowcase?: boolean;
};

type ProductResponse = { data?: { products: Product[] }; error?: { message?: string } };
type CustomerProject = {
  _id: string;
  name: string;
  spaceType: string;
  coverage: "floor" | "walls" | "ceiling";
  lengthM: number;
  widthM: number;
  heightM: number;
  wastagePercent: number;
  estimatedAreaSqM: number;
  productName?: string;
};

const API_URL = (import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? "http://localhost:4000" : "")).replace(/\/$/, "");
const img = (file: string) => `${import.meta.env.BASE_URL}images/${file}`;

const categoryFilters = [
  { value: "", label: "All surfaces" },
  { value: "false-ceilings", label: "False ceilings & soffits" },
  { value: "exterior-cladding", label: "Exterior cladding" },
  { value: "interior-panels", label: "Interior panels" },
  { value: "decking", label: "Decking" },
  { value: "other", label: "Other" },
];

const estimatorColors = [
  { name: "Golden Oak", hex: "#c48f5a" },
  { name: "Warm Teak", hex: "#9d6237" },
  { name: "Dark Mahogany", hex: "#6e3d28" },
  { name: "Limestone", hex: "#dfd7c9" },
  { name: "Terracotta", hex: "#b86b43" },
  { name: "Sage Moss", hex: "#5a7d67" },
  { name: "Charcoal", hex: "#4a524d" },
];

function pageFromHash(): PageView {
  const hash = window.location.hash.replace(/^#\/?/, "");
  if (hash === "false-ceilings" || hash === "collections" || hash === "estimator" || hash === "quotations" || hash === "how-it-works") {
    return hash;
  }
  return "home";
}

export default function App() {
  const [page, setPage] = useState<PageView>(pageFromHash);
  const [apiProducts, setApiProducts] = useState<Product[]>([]);
  const [hasLiveCatalog, setHasLiveCatalog] = useState(false);
  const [catalogChecked, setCatalogChecked] = useState(false);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [activeQuery, setActiveQuery] = useState("");
  const [category, setCategory] = useState("");
  const [activeCategory, setActiveCategory] = useState("");
  const [catalogueError, setCatalogueError] = useState("");
  const [session, setSession] = useState<AuthSession | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedFinish, setSelectedFinish] = useState("");
  const [enquiryPhone, setEnquiryPhone] = useState("");
  const [enquiryMessage, setEnquiryMessage] = useState("");
  const [enquiryStatus, setEnquiryStatus] = useState("");
  const [enquiryError, setEnquiryError] = useState("");
  const [enquiryBusy, setEnquiryBusy] = useState(false);
  const [projects, setProjects] = useState<CustomerProject[]>([]);
  const [pendingQuoteCount, setPendingQuoteCount] = useState(0);
  const [projectName, setProjectName] = useState("");
  const [spaceType, setSpaceType] = useState("living-room");
  const [coverage, setCoverage] = useState<"floor" | "walls" | "ceiling">("ceiling");
  const [lengthM, setLengthM] = useState("5");
  const [widthM, setWidthM] = useState("4");
  const [heightM, setHeightM] = useState("2.8");
  const [wastagePercent, setWastagePercent] = useState("10");
  const [projectProduct, setProjectProduct] = useState("");
  const [diagramColor, setDiagramColor] = useState(estimatorColors[0]);
  const [unitMode, setUnitMode] = useState<"sqm" | "sqft">("sqm");
  const [projectMessage, setProjectMessage] = useState("");
  const [projectError, setProjectError] = useState("");
  const [projectBusy, setProjectBusy] = useState(false);

  useEffect(() => {
    const onHashChange = () => setPage(pageFromHash());
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  function navigateTo(next: PageView, anchor?: string) {
    setPage(next);
    if (next === "home") {
      window.history.replaceState({}, "", window.location.pathname + (anchor ? `#${anchor}` : ""));
      if (anchor) {
        window.setTimeout(() => document.getElementById(anchor)?.scrollIntoView({ behavior: "smooth" }), 50);
      } else {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
      return;
    }
    window.location.hash = `/${next}`;
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  useEffect(() => {
    if (catalogChecked && !hasLiveCatalog) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    async function loadProducts() {
      if (!catalogChecked) setLoading(true);
      setCatalogueError("");
      try {
        const params = new URLSearchParams({ limit: "24" });
        if (activeQuery) params.set("q", activeQuery);
        if (activeCategory) params.set("category", activeCategory);
        const response = await fetch(`${API_URL}/api/v1/products?${params.toString()}`);
        const result = (await response.json()) as ProductResponse;
        if (!response.ok || !result.data) throw new Error(result.error?.message || "Could not load products.");
        if (!cancelled) {
          setApiProducts(result.data.products);
          if (!activeQuery && !activeCategory && result.data.products.length > 0) {
            setHasLiveCatalog(true);
          }
        }
      } catch (error) {
        if (!cancelled) {
          setApiProducts([]);
          setCatalogueError(error instanceof Error ? error.message : "Could not load the catalogue.");
        }
      } finally {
        if (!cancelled) {
          setCatalogChecked(true);
          setLoading(false);
        }
      }
    }
    void loadProducts();
    return () => { cancelled = true; };
  }, [activeQuery, activeCategory, catalogChecked, hasLiveCatalog]);

  const usingShowcase = catalogChecked && !hasLiveCatalog && (Boolean(catalogueError) || apiProducts.length === 0);

  const displayedProducts = useMemo<Product[]>(() => {
    if (!usingShowcase) return apiProducts;
    const needle = activeQuery.toLowerCase();
    return showcaseProducts.filter(item => {
      const matchesCat = !activeCategory || item.category === activeCategory;
      const matchesQuery =
        !needle ||
        item.name.toLowerCase().includes(needle) ||
        item.description.toLowerCase().includes(needle) ||
        item.material.toLowerCase().includes(needle) ||
        item.finish.toLowerCase().includes(needle) ||
        item.sku.toLowerCase().includes(needle);
      return matchesCat && matchesQuery;
    });
  }, [usingShowcase, apiProducts, activeCategory, activeQuery]);

  const estimatorProductOptions = useMemo(
    () => (hasLiveCatalog ? apiProducts : showcaseProducts),
    [hasLiveCatalog, apiProducts],
  );

  useEffect(() => {
    if (!session) { setProjects([]); setPendingQuoteCount(0); return; }
    let cancelled = false;
    authorizedCustomerFetch(API_URL + "/api/v1/customer/projects", {
      token: session.token,
      onSessionRefreshed: setSession,
      onSessionExpired: () => setSession(null),
    })
      .then(async response => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error?.message || "Could not load saved projects.");
        if (!cancelled) setProjects(result.data?.projects || []);
      })
      .catch(error => { if (!cancelled) setProjectError(error instanceof Error ? error.message : "Could not load saved projects."); });

    authorizedCustomerFetch(API_URL + "/api/v1/customer/quotations", {
      token: session.token,
      onSessionRefreshed: setSession,
      onSessionExpired: () => setSession(null),
    })
      .then(async response => {
        const result = await response.json();
        if (!response.ok) return;
        const items = (result.data?.items || []) as Array<{ status?: string }>;
        if (!cancelled) setPendingQuoteCount(items.filter(item => item.status === "sent").length);
      })
      .catch(() => {});

    return () => { cancelled = true; };
  }, [session]);

  useEffect(() => {
    if (!selectedProduct) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelectedProduct(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedProduct]);

  const baseArea = coverage === "walls"
    ? 2 * (Number(lengthM) + Number(widthM)) * Number(heightM)
    : Number(lengthM) * Number(widthM);
  const estimatedArea = Number.isFinite(baseArea) ? baseArea * (1 + Number(wastagePercent) / 100) : 0;
  const estimatedSqFt = estimatedArea * 10.7639;
  const selectedEstimatorProduct = estimatorProductOptions.find(p => p._id === projectProduct);
  const coveragePerPanel = selectedEstimatorProduct?.coveragePerUnitSqM ?? 0.9;
  const estimatedUnits = estimatedArea > 0 ? Math.ceil(estimatedArea / coveragePerPanel) : 0;

  async function saveProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session) { setProjectError("Please sign in to save your project."); return; }
    setProjectBusy(true); setProjectMessage(""); setProjectError("");
    const validProductId = projectProduct && /^[a-f\d]{24}$/i.test(projectProduct) ? projectProduct : null;
    try {
      const response = await authorizedCustomerFetch(API_URL + "/api/v1/customer/projects", {
        method: "POST",
        token: session.token,
        onSessionRefreshed: setSession,
        onSessionExpired: () => setSession(null),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: projectName,
          spaceType,
          coverage,
          lengthM: Number(lengthM),
          widthM: Number(widthM),
          heightM: Number(heightM),
          wastagePercent: Number(wastagePercent),
          productId: validProductId,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message || "Could not save project.");
      const saved = {
        ...result.data.project,
        productName: result.data.project.productName || selectedEstimatorProduct?.name || "",
      };
      setProjects(current => [saved, ...current]);
      setProjectName("");
      setProjectMessage("Project saved. Estimated material area: " + result.data.project.estimatedAreaSqM + " m².");
    } catch (error) { setProjectError(error instanceof Error ? error.message : "Could not save project."); }
    finally { setProjectBusy(false); }
  }

  async function deleteProject(projectId: string) {
    if (!session) return;
    setProjectBusy(true); setProjectMessage(""); setProjectError("");
    try {
      const response = await authorizedCustomerFetch(API_URL + "/api/v1/customer/projects/" + projectId, {
        method: "DELETE",
        token: session.token,
        onSessionRefreshed: setSession,
        onSessionExpired: () => setSession(null),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message || "Could not delete project.");
      setProjects(current => current.filter(project => project._id !== projectId));
      setProjectMessage("Project deleted.");
    } catch (error) { setProjectError(error instanceof Error ? error.message : "Could not delete project."); }
    finally { setProjectBusy(false); }
  }

  function searchProducts(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setActiveQuery(query.trim());
    setActiveCategory(category);
  }

  function selectCategoryFilter(nextCategory: string) {
    setCategory(nextCategory);
    setActiveCategory(nextCategory);
  }

  function resetFilters() {
    setQuery("");
    setActiveQuery("");
    setCategory("");
    setActiveCategory("");
  }

  function openProductDetail(product: Product | ShowcaseProduct, presetMessage = "") {
    setSelectedProduct(product);
    setSelectedFinish(product.finish || product.swatches?.[0]?.name || "");
    setEnquiryStatus("");
    setEnquiryError("");
    setEnquiryMessage(presetMessage);
  }

  function openEstimatorWith(productId?: string, nextCoverage: "floor" | "walls" | "ceiling" = "ceiling") {
    if (productId) {
      setProjectProduct(productId);
      const matched = estimatorProductOptions.find(item => item._id === productId);
      if (matched?.swatches?.[0]) {
        setDiagramColor(matched.swatches[0]);
      }
    }
    setCoverage(nextCoverage);
    if (page !== "home" && page !== "estimator") {
      navigateTo("estimator");
    } else {
      document.getElementById("projects")?.scrollIntoView({ behavior: "smooth" });
    }
  }

  function requestQuoteFromEstimate() {
    const chosen = selectedEstimatorProduct ?? showcaseProducts[0];
    const summary = `Room estimate request: ${spaceType.replaceAll("-", " ")} (${coverage} coverage, ${diagramColor.name}), ${lengthM}m × ${widthM}m × ${heightM}m, ${wastagePercent}% wastage = ${estimatedArea.toFixed(2)} m² (${estimatedSqFt.toFixed(0)} sq.ft., ~${estimatedUnits} panels).`;
    openProductDetail(chosen, summary);
  }

  async function submitEnquiry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session || !selectedProduct) { setEnquiryError("Please sign in before sending an enquiry."); return; }
    setEnquiryBusy(true); setEnquiryStatus(""); setEnquiryError("");
    const finishNote = selectedFinish ? ` [Finish: ${selectedFinish}]` : "";
    try {
      const response = await authorizedCustomerFetch(API_URL + "/api/v1/customer/enquiries", {
        method: "POST",
        token: session.token,
        onSessionRefreshed: setSession,
        onSessionExpired: () => setSession(null),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productName: `${selectedProduct.name}${finishNote}`,
          phone: enquiryPhone,
          message: enquiryMessage,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message || "Could not send your enquiry.");
      setEnquiryStatus(result.data?.message || "Your enquiry was sent.");
      setEnquiryPhone(""); setEnquiryMessage("");
    } catch (error) { setEnquiryError(error instanceof Error ? error.message : "Could not send your enquiry."); }
    finally { setEnquiryBusy(false); }
  }

  const renderCatalogueSection = () => (
    <section id="collections" className="section">
      <div className="section-head">
        <div>
          <p className="eyebrow">Find your finish</p>
          <h2>Explore collections</h2>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {(activeQuery || activeCategory) && (
            <button type="button" className="reset-filters-btn" onClick={resetFilters}>Reset filters</button>
          )}
          <span className="catalogue-count">
            {displayedProducts.length ? `${displayedProducts.length} products` : "Product discovery"}
          </span>
        </div>
      </div>

      <div className="catalogue-controls">
        <div className="category-pills" role="group" aria-label="Quick category filter">
          {categoryFilters.map(item => (
            <button
              key={item.value || "all"}
              type="button"
              className={`category-pill ${activeCategory === item.value ? "active" : ""}`}
              onClick={() => selectCategoryFilter(item.value)}
            >
              {item.label}
            </button>
          ))}
        </div>

        <form className="catalogue-search" onSubmit={searchProducts}>
          <input
            aria-label="Search products"
            placeholder="Search product, material or finish…"
            value={query}
            onChange={(event) => {
              const val = event.target.value;
              setQuery(val);
              if (usingShowcase) setActiveQuery(val.trim());
            }}
          />
          <select
            aria-label="Filter by category"
            value={category}
            onChange={(event) => selectCategoryFilter(event.target.value)}
          >
            <option value="">All categories</option>
            <option value="false-ceilings">False ceilings &amp; soffits</option>
            <option value="exterior-cladding">Exterior cladding</option>
            <option value="interior-panels">Interior panels</option>
            <option value="decking">Decking</option>
            <option value="other">Other</option>
          </select>
          <button type="submit">Search</button>
        </form>
      </div>

      {loading && displayedProducts.length === 0 && <p className="catalogue-state">Loading the product catalogue…</p>}
      {!loading && catalogChecked && displayedProducts.length === 0 && (
        <div className="showcase-banner">
          <span>No active products matched {activeQuery ? `“${activeQuery}”` : "this category"}.</span>
          <button type="button" className="reset-filters-btn" onClick={resetFilters}>Reset filters</button>
        </div>
      )}

      <div className="cards">
        {displayedProducts.map((product, i) => (
          <article className="collection" key={product._id}>
            <div className={`swatch swatch${i % 3}`}>
              {product.images?.[0] && <img className="product-image" src={product.images[0]} alt={product.name} />}
              <span className="swatch-chip">{product.sku}</span>
            </div>
            <div className="collection-body">
              <span className="collection-category">{product.category.replaceAll("-", " ")}</span>
              <h3>{product.name}</h3>
              <p className="collection-desc">{product.description}</p>
              <p className="product-meta">
                {product.material || product.category.replaceAll("-", " ")}
                {product.finish ? ` · ${product.finish}` : ""}
              </p>
              {product.swatches && product.swatches.length > 0 && (
                <div className="product-swatch-row" aria-label="Available finishes">
                  {product.swatches.map(sw => (
                    <span key={sw.name} className="mini-swatch" title={sw.name} style={{ background: sw.hex }} />
                  ))}
                </div>
              )}
              <div className="collection-foot">
                {typeof product.pricePaise === "number" ? (
                  <p className="product-price">
                    {new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(product.pricePaise / 100)}
                  </p>
                ) : <span />}
                <button
                  type="button"
                  className="product-detail-button"
                  onClick={() => openProductDetail(product)}
                >
                  View product details
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );

  const renderEstimatorSection = () => (
    <section id="projects" className="customer-projects">
      <div className="section-head">
        <div>
          <p className="eyebrow">Plan your space</p>
          <h2>Project planner &amp; material estimator</h2>
          <p className="catalogue-state" style={{ margin: 0 }}>
            Estimate ceiling, floor, or four-wall coverage, factor in wastage, and save or request a quotation.
          </p>
        </div>
      </div>

      <div className="planner-shell">
        <form className="project-planner-form" onSubmit={saveProject}>
          <label>
            Project name
            <input
              value={projectName}
              onChange={e => setProjectName(e.target.value)}
              minLength={2}
              maxLength={120}
              required
              placeholder="e.g. Living room false ceiling"
            />
          </label>
          <label>
            Space type
            <select value={spaceType} onChange={e => setSpaceType(e.target.value)}>
              <option value="living-room">Living room</option>
              <option value="bedroom">Bedroom</option>
              <option value="kitchen">Kitchen</option>
              <option value="bathroom">Bathroom</option>
              <option value="balcony">Balcony / Terrace</option>
              <option value="facade">Facade / Exterior</option>
              <option value="other">Other</option>
            </select>
          </label>
          <label>
            Coverage
            <select value={coverage} onChange={e => setCoverage(e.target.value as "floor" | "walls" | "ceiling")}>
              <option value="ceiling">Ceiling area</option>
              <option value="floor">Floor area</option>
              <option value="walls">Four walls</option>
            </select>
          </label>
          <label>
            Length (metres)
            <input type="number" min="0.1" max="100" step="0.1" value={lengthM} onChange={e => setLengthM(e.target.value)} required />
          </label>
          <label>
            Width (metres)
            <input type="number" min="0.1" max="100" step="0.1" value={widthM} onChange={e => setWidthM(e.target.value)} required />
          </label>
          <label>
            Wall height (metres)
            <input type="number" min="0.1" max="20" step="0.1" value={heightM} onChange={e => setHeightM(e.target.value)} required />
          </label>
          <label>
            Wastage (%)
            <input type="number" min="0" max="30" step="1" value={wastagePercent} onChange={e => setWastagePercent(e.target.value)} required />
          </label>
          <label>
            Product (optional)
            <select value={projectProduct} onChange={e => setProjectProduct(e.target.value)}>
              <option value="">Not selected</option>
              {estimatorProductOptions.map(product => (
                <option key={product._id} value={product._id}>{product.name}</option>
              ))}
            </select>
          </label>
          <button type="submit" disabled={projectBusy || !session}>
            {projectBusy ? "Saving…" : "Save project"}
          </button>
        </form>

        <aside className="project-estimate-card" aria-label="Live material calculation">
          <div>
            <small>Estimated material area</small>
            <strong>
              {Number.isFinite(estimatedArea) && estimatedArea > 0
                ? unitMode === "sqm"
                  ? `${estimatedArea.toFixed(2)} m²`
                  : `${estimatedSqFt.toFixed(1)} sq.ft.`
                : "—"}
            </strong>
            <span>
              {coverage === "walls" ? "2 × (length + width) × height" : "Length × width"} + {wastagePercent}% wastage · ~{estimatedUnits} panels
            </span>
            <div className="unit-toggle" role="group" aria-label="Area display unit">
              <button type="button" className={unitMode === "sqm" ? "active" : ""} onClick={() => setUnitMode("sqm")}>m² (Metric)</button>
              <button type="button" className={unitMode === "sqft" ? "active" : ""} onClick={() => setUnitMode("sqft")}>sq.ft. (Imperial)</button>
            </div>
          </div>

          <div className="project-estimate-blueprint">
            <RoomBlueprintSvg
              coverage={coverage}
              lengthM={Number(lengthM)}
              widthM={Number(widthM)}
              heightM={Number(heightM)}
              colorHex={diagramColor.hex}
            />
          </div>

          <div className="diagram-color-picker">
            <small>Surface color: {diagramColor.name}</small>
            <div className="diagram-color-dots" role="group" aria-label="Choose room diagram surface color">
              {estimatorColors.map(color => (
                <button
                  key={color.name}
                  type="button"
                  title={color.name}
                  aria-label={`Color ${color.name}`}
                  className={`diagram-color-dot ${diagramColor.hex === color.hex ? "active" : ""}`}
                  style={{ background: color.hex }}
                  onClick={() => setDiagramColor(color)}
                />
              ))}
              <label className="diagram-color-custom" title="Custom color">
                <input
                  type="color"
                  aria-label="Custom surface color"
                  value={diagramColor.hex}
                  onChange={e => setDiagramColor({ name: `Custom (${e.target.value.toUpperCase()})`, hex: e.target.value })}
                />
                +
              </label>
            </div>
          </div>

          <div>
            <span>
              {spaceType.replaceAll("-", " ").toUpperCase()} · {coverage.toUpperCase()} COVERAGE
            </span>
            <button type="button" className="estimate-cta" onClick={requestQuoteFromEstimate}>
              Request quote for this estimate
            </button>
          </div>
        </aside>
      </div>

      {!session && <p className="catalogue-state">Sign in from the top bar to save projects to your account.</p>}
      {projectError && <p className="error-banner" role="alert">{projectError}</p>}
      {projectMessage && <p className="success-banner" role="status">{projectMessage}</p>}
      {session && (
        <div className="saved-projects">
          <h3>My saved projects</h3>
          {projects.length ? (
            <div className="saved-projects-grid">
              {projects.map(project => (
                <article className="saved-project" key={project._id}>
                  <div>
                    <b>{project.name}</b>
                    <small>{project.spaceType.replaceAll("-", " ")} · {project.coverage} · {project.estimatedAreaSqM} m²</small>
                    <small>{project.productName || "No product selected"} · {project.wastagePercent}% wastage</small>
                  </div>
                  <button
                    type="button"
                    className="saved-project-delete"
                    disabled={projectBusy}
                    onClick={() => void deleteProject(project._id)}
                  >
                    Delete
                  </button>
                </article>
              ))}
            </div>
          ) : (
            <p className="catalogue-state">No saved projects yet.</p>
          )}
        </div>
      )}
    </section>
  );

  return (
    <div className="shell">
      <div className="nav-wrap">
        <nav className="nav">
          <button
            type="button"
            className="brand"
            style={{ border: 0, background: "transparent", cursor: "pointer", padding: 0 }}
            onClick={() => navigateTo("home")}
          >
            <span className="brand-mark" aria-hidden="true">V</span>
            VOX<span>ONE</span>
          </button>

          <div className="navlinks" role="navigation" aria-label="Main navigation">
            <button type="button" className={`nav-tab ${page === "home" ? "active" : ""}`} onClick={() => navigateTo("home")}>Home</button>
            <button type="button" className={`nav-tab ${page === "false-ceilings" ? "active" : ""}`} onClick={() => navigateTo("false-ceilings")}>False Ceilings</button>
            <button type="button" className={`nav-tab ${page === "collections" ? "active" : ""}`} onClick={() => navigateTo("collections")}>Collections</button>
            <button type="button" className={`nav-tab ${page === "estimator" ? "active" : ""}`} onClick={() => navigateTo("estimator")}>Estimator</button>
            <button type="button" className={`nav-tab ${page === "quotations" ? "active" : ""}`} onClick={() => navigateTo("quotations")}>
              Quotations
              {pendingQuoteCount > 0 && (
                <span className="nav-badge" aria-label={`${pendingQuoteCount} pending quotation(s)`}>{pendingQuoteCount}</span>
              )}
            </button>
            <button type="button" className={`nav-tab ${page === "how-it-works" ? "active" : ""}`} onClick={() => navigateTo("how-it-works")}>How it works</button>
          </div>

          <div className="nav-actions">
            <ThemeToggle />
            <AuthPanel appName="Customer" allowedRoles={["customer"]} allowRegistration onAuthenticated={setSession} onSignedOut={() => setSession(null)} />
          </div>
        </nav>
      </div>

      <main className="customer">
        {page === "home" && (
          <>
            <section className="hero">
              <div>
                <span className="hero-badge"><span className="hero-badge-dot" aria-hidden="true" />Architectural surfaces · India</span>
                <h1>Make room for<br /><em>your vision.</em></h1>
                <p className="sub">
                  Discover waterproof false-ceiling soffits, fluted interior panels, architectural facades, and composite decking — estimate exact material quantities and receive tailored dealer quotations.
                </p>
                <div className="actions">
                  <button type="button" className="btn-primary" onClick={() => navigateTo("false-ceilings")}>
                    Explore false ceilings
                  </button>
                  <a className="btn-secondary" href="#collections">Browse all products</a>
                </div>
                <div className="hero-pillars">
                  <div className="hero-pillar">
                    <small>01 / CEILINGS</small>
                    <strong>Infratop Soffits</strong>
                    <span>Waterproof &amp; ventilated</span>
                  </div>
                  <div className="hero-pillar">
                    <small>02 / INTERIORS</small>
                    <strong>Fluted Wall Panels</strong>
                    <span>Acoustic wood-grain finishes</span>
                  </div>
                  <div className="hero-pillar">
                    <small>03 / PLANNER</small>
                    <strong>Instant Estimator</strong>
                    <span>Ceiling, wall &amp; floor calculator</span>
                  </div>
                </div>
              </div>

              <div className="hero-visual">
                <button
                  type="button"
                  className="hero-photo-tile hero-photo-tile--tall"
                  onClick={() => navigateTo("false-ceilings")}
                >
                  <img src={img("false-ceiling-living.jpg")} alt="Living room false ceiling with oak soffit panels and recessed cove light" />
                  <div className="hero-photo-overlay">
                    <small>FALSE CEILINGS · SOFFITS</small>
                    <strong>Infratop Ceiling Studio</strong>
                    <span>Explore SV-07, SV-08 &amp; Connex →</span>
                  </div>
                </button>
                <button
                  type="button"
                  className="hero-photo-tile"
                  onClick={() => { selectCategoryFilter("interior-panels"); document.getElementById("collections")?.scrollIntoView({ behavior: "smooth" }); }}
                >
                  <img src={img("interior-fluted-wall.jpg")} alt="Warm walnut fluted slat interior accent wall" />
                  <div className="hero-photo-overlay">
                    <small>INTERIOR PANELS</small>
                    <strong>Walnut Fluted Walls</strong>
                  </div>
                </button>
                <button
                  type="button"
                  className="hero-photo-tile"
                  onClick={() => { selectCategoryFilter("exterior-cladding"); document.getElementById("collections")?.scrollIntoView({ behavior: "smooth" }); }}
                >
                  <img src={img("exterior-cladding.jpg")} alt="Modern villa facade with charcoal ribbed exterior cladding" />
                  <div className="hero-photo-overlay">
                    <small>EXTERIOR FACADE</small>
                    <strong>MAX-3 Cladding</strong>
                  </div>
                </button>
              </div>
            </section>

            <section className="inspiration-section">
              <div className="section-head">
                <div>
                  <p className="eyebrow">Spaces &amp; applications</p>
                  <h2>Explore by architectural application</h2>
                </div>
                <button type="button" className="reset-filters-btn" onClick={() => navigateTo("how-it-works")}>
                  See how VOX One works →
                </button>
              </div>
              <div className="inspiration-grid">
                <button type="button" className="inspiration-card" onClick={() => navigateTo("false-ceilings")}>
                  <img src={img("false-ceiling-living.jpg")} alt="Living room false ceiling" />
                  <div className="inspiration-card-body">
                    <small>False ceilings</small>
                    <strong>Living rooms &amp; bedrooms</strong>
                    <span>Cove lighting &amp; fan-ready soffits</span>
                  </div>
                </button>
                <button type="button" className="inspiration-card" onClick={() => navigateTo("false-ceilings")}>
                  <img src={img("soffit-balcony.jpg")} alt="Balcony soffit ceiling" />
                  <div className="inspiration-card-body">
                    <small>Ventilated soffits</small>
                    <strong>Balconies &amp; terraces</strong>
                    <span>Perforated airflow, pest-free</span>
                  </div>
                </button>
                <button type="button" className="inspiration-card" onClick={() => { selectCategoryFilter("interior-panels"); navigateTo("collections"); }}>
                  <img src={img("interior-fluted-wall.jpg")} alt="Fluted wall panels" />
                  <div className="inspiration-card-body">
                    <small>Interior walls</small>
                    <strong>Fluted acoustic slats</strong>
                    <span>Warm timber &amp; mineral tones</span>
                  </div>
                </button>
                <button type="button" className="inspiration-card" onClick={() => { selectCategoryFilter("decking"); navigateTo("collections"); }}>
                  <img src={img("outdoor-decking.jpg")} alt="Outdoor composite decking" />
                  <div className="inspiration-card-body">
                    <small>Outdoor living</small>
                    <strong>Composite terrace decking</strong>
                    <span>Slip-resistant WPC planks</span>
                  </div>
                </button>
              </div>
            </section>

            {renderCatalogueSection()}
            {session && <CustomerQuotations session={session} onSessionRefreshed={setSession} onSessionExpired={() => setSession(null)} onPendingCountChange={setPendingQuoteCount} />}
            {renderEstimatorSection()}
          </>
        )}

        {page === "false-ceilings" && (
          <FalseCeilingsPage
            onNavigateHome={() => navigateTo("home")}
            onOpenEstimator={(productId) => openEstimatorWith(productId, "ceiling")}
            onInspectProduct={(product) => openProductDetail(product)}
          />
        )}

        {page === "collections" && (
          <div className="subpage">
            <div className="breadcrumb">
              <button type="button" className="breadcrumb-link" onClick={() => navigateTo("home")}>Home</button>
              <span aria-hidden="true">/</span>
              <span>Collections</span>
            </div>
            {renderCatalogueSection()}
          </div>
        )}

        {page === "estimator" && (
          <div className="subpage">
            <div className="breadcrumb">
              <button type="button" className="breadcrumb-link" onClick={() => navigateTo("home")}>Home</button>
              <span aria-hidden="true">/</span>
              <span>Project planner &amp; estimator</span>
            </div>
            {renderEstimatorSection()}
          </div>
        )}

        {page === "quotations" && (
          <div className="subpage">
            <div className="breadcrumb">
              <button type="button" className="breadcrumb-link" onClick={() => navigateTo("home")}>Home</button>
              <span aria-hidden="true">/</span>
              <span>My quotations</span>
            </div>
            {session ? (
              <CustomerQuotations session={session} onSessionRefreshed={setSession} onSessionExpired={() => setSession(null)} onPendingCountChange={setPendingQuoteCount} />
            ) : (
              <section className="panel" style={{ padding: 36, background: "var(--bg-elevated)", borderRadius: 18, border: "1px solid var(--border)" }}>
                <p className="eyebrow">Customer proposals</p>
                <h2 style={{ margin: "8px 0 10px" }}>Sign in to review your quotations</h2>
                <p className="sub" style={{ marginBottom: 20 }}>
                  Once signed in with the email address from your enquiry, you can inspect itemized quotations and accept or reject proposals online.
                </p>
                <button type="button" className="btn-primary" onClick={() => window.dispatchEvent(new CustomEvent("vox:open-auth"))}>
                  Sign in to view quotations
                </button>
              </section>
            )}
          </div>
        )}

        {page === "how-it-works" && (
          <HowItWorksPage
            onNavigateHome={() => navigateTo("home")}
            onGoToCeilings={() => navigateTo("false-ceilings")}
            onGoToEstimator={() => navigateTo("estimator")}
          />
        )}

        {selectedProduct && (
          <div
            className="product-detail-overlay"
            role="presentation"
            onMouseDown={event => { if (event.target === event.currentTarget) setSelectedProduct(null); }}
          >
            <section className="product-detail-modal" role="dialog" aria-modal="true" aria-labelledby="product-detail-title">
              <div className="product-detail-head">
                <div>
                  <p className="eyebrow">Product details</p>
                  <h2 id="product-detail-title">{selectedProduct.name}</h2>
                </div>
                <button
                  type="button"
                  className="product-detail-close"
                  onClick={() => setSelectedProduct(null)}
                  aria-label="Close product details"
                >
                  ×
                </button>
              </div>
              {selectedProduct.images?.[0] && (
                <img className="product-detail-image" src={selectedProduct.images[0]} alt={selectedProduct.name} />
              )}
              <div className="product-detail-specs">
                <span className="spec-pill">{selectedProduct.sku}</span>
                <span className="spec-pill">{selectedProduct.category.replaceAll("-", " ")}</span>
                {selectedProduct.material && <span className="spec-pill">{selectedProduct.material}</span>}
                {(selectedFinish || selectedProduct.finish) && (
                  <span className="spec-pill">{selectedFinish || selectedProduct.finish}</span>
                )}
                {typeof selectedProduct.pricePaise === "number" && (
                  <strong className="product-price" style={{ marginLeft: "auto" }}>
                    {new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(selectedProduct.pricePaise / 100)}
                  </strong>
                )}
              </div>

              {selectedProduct.swatches && selectedProduct.swatches.length > 0 && (
                <div style={{ margin: "12px 0 16px" }}>
                  <small style={{ display: "block", fontSize: 11, fontWeight: 700, color: "var(--ink-muted)", marginBottom: 8 }}>
                    Select finish swatch: {selectedFinish}
                  </small>
                  <div className="product-swatch-row">
                    {selectedProduct.swatches.map(sw => (
                      <button
                        key={sw.name}
                        type="button"
                        title={sw.name}
                        onClick={() => setSelectedFinish(sw.name)}
                        style={{
                          width: 26,
                          height: 26,
                          borderRadius: "50%",
                          background: sw.hex,
                          border: selectedFinish === sw.name ? "2px solid var(--ink)" : "1px solid rgba(0,0,0,0.2)",
                          cursor: "pointer",
                        }}
                      />
                    ))}
                  </div>
                </div>
              )}

              <p>{selectedProduct.description}</p>

              <div className="actions" style={{ marginTop: 14 }}>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    const prodId = selectedProduct._id;
                    const cov = selectedProduct.category === "false-ceilings"
                      ? "ceiling"
                      : selectedProduct.category === "decking"
                        ? "floor"
                        : "walls";
                    setSelectedProduct(null);
                    openEstimatorWith(prodId, cov);
                  }}
                >
                  Calculate for my room
                </button>
              </div>

              <div className="product-enquiry">
                <h3>Ask our team about this product</h3>
                {!session && (
                  <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 10 }}>
                    <p className="catalogue-state" style={{ margin: 0 }}>
                      Sign in to send your enquiry directly to the VOX One sales team.
                    </p>
                    <button
                      type="button"
                      className="reset-filters-btn"
                      onClick={() => {
                        setSelectedProduct(null);
                        window.dispatchEvent(new CustomEvent("vox:open-auth"));
                      }}
                    >
                      Sign in to enquire
                    </button>
                  </div>
                )}
                <form onSubmit={submitEnquiry}>
                  <label>
                    Phone (optional)
                    <input value={enquiryPhone} onChange={event => setEnquiryPhone(event.target.value)} maxLength={25} placeholder="+91 98765 43210" />
                  </label>
                  <label>
                    Your question
                    <textarea
                      value={enquiryMessage}
                      onChange={event => setEnquiryMessage(event.target.value)}
                      minLength={2}
                      maxLength={2000}
                      required
                      rows={3}
                      placeholder="Tell us about your project or what you would like to know."
                    />
                  </label>
                  <button type="submit" disabled={enquiryBusy || !session}>
                    {enquiryBusy ? "Sending…" : "Send enquiry"}
                  </button>
                </form>
                {enquiryError && <p className="error-banner" role="alert">{enquiryError}</p>}
                {enquiryStatus && <p className="success-banner" role="status">{enquiryStatus}</p>}
              </div>
            </section>
          </div>
        )}

        <footer id="contact">
          <div>VOX ONE</div>
          <span>Independent product concept · Bespoke architectural showcase visuals · Not an official VOX India service</span>
        </footer>
      </main>
    </div>
  );
}
