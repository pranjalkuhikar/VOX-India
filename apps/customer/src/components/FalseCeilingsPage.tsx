import { useState } from "react";
import { ceilingFinishes, showcaseProducts, type ShowcaseProduct } from "../data/showcaseCatalog";

type Props = {
  onNavigateHome: () => void;
  onOpenEstimator: (productId?: string) => void;
  onInspectProduct: (product: ShowcaseProduct) => void;
};

const ceilingSystems = [
  {
    id: "sv08",
    code: "Infratop SV-08",
    label: "Solid Indoor & Covered",
    productId: "showcase-infratop-sv08",
    summary: "Non-perforated click-lock polymer ceiling panels engineered for crisp shadow lines in living rooms, bedrooms, dining spaces, and covered corridors.",
    specs: [
      { k: "Panel profile", v: "3-lamella click system" },
      { k: "Ventilation", v: "Solid (non-perforated)" },
      { k: "Moisture rating", v: "100% waterproof uPVC" },
      { k: "Installation", v: "Concealed clip / click lock" },
    ],
  },
  {
    id: "sv07",
    code: "Infratop SV-07",
    label: "Perforated Soffit",
    productId: "showcase-infratop-sv07",
    summary: "Precision micro-perforated soffit panels designed for balconies, terraces, roof eaves, and carports — providing continuous roof airflow while keeping insects out.",
    specs: [
      { k: "Panel profile", v: "3-lamella perforated" },
      { k: "Ventilation", v: "Continuous airflow slots" },
      { k: "Insect barrier", v: "Micro-slotted anti-pest" },
      { k: "Best spaces", v: "Balconies, eaves, gazebos" },
    ],
  },
  {
    id: "connex",
    code: "Infratop Connex",
    label: "Seamless Long-Span",
    productId: "showcase-infratop-connex",
    summary: "Tongue-and-groove seamless end-joining panels that eliminate visible H-profiles across wide living halls, ideal for recessed LED strips and multi-fan layouts.",
    specs: [
      { k: "Joinery", v: "Seamless tongue & groove" },
      { k: "Extra trim", v: "No H-connector required" },
      { k: "Lighting", v: "Cove & recessed ready" },
      { k: "Maintenance", v: "Zero repainting or polish" },
    ],
  },
  {
    id: "sv26",
    code: "Infratop SV-26",
    label: "Wide 4-Lamella",
    productId: "showcase-infratop-sv26",
    summary: "Extra-wide four-lamella ceiling system built for fast coverage over large spans, porches, commercial canopies, and expansive terraces.",
    specs: [
      { k: "Panel profile", v: "4-lamella wide span" },
      { k: "Coverage speed", v: "+28% faster install" },
      { k: "Durability", v: "UV & biological resistant" },
      { k: "Best spaces", v: "Terraces, lobbies, halls" },
    ],
  },
];

const img = (file: string) => `${import.meta.env.BASE_URL}images/${file}`;

export default function FalseCeilingsPage({ onNavigateHome, onOpenEstimator, onInspectProduct }: Props) {
  const [activeSystem, setActiveSystem] = useState(ceilingSystems[0]);
  const [activeFinish, setActiveFinish] = useState(ceilingFinishes[0]);

  const linkedProduct =
    showcaseProducts.find(p => p._id === activeSystem.productId) ?? showcaseProducts[0];

  return (
    <div className="subpage">
      <div className="breadcrumb">
        <button type="button" className="breadcrumb-link" onClick={onNavigateHome}>Home</button>
        <span aria-hidden="true">/</span>
        <span>False ceilings &amp; soffits</span>
      </div>

      <section className="subpage-hero">
        <div>
          <span className="hero-badge"><span className="hero-badge-dot" aria-hidden="true" />False ceiling studio</span>
          <h1>Architectural ceilings built for <em>Indian climates.</em></h1>
          <p className="sub">
            Explore modular polymer soffit systems engineered for living rooms, bedrooms, balconies, and terraces — waterproof, termite-proof, and fast to install without messy POP work.
          </p>
          <div className="actions">
            <button type="button" className="btn-primary" onClick={() => onOpenEstimator(linkedProduct._id)}>
              Calculate ceiling area
            </button>
            <button type="button" className="btn-secondary" onClick={() => onInspectProduct(linkedProduct)}>
              Enquire about {activeSystem.code}
            </button>
          </div>
        </div>
        <div className="subpage-hero-media">
          <img src={img("false-ceiling-living.jpg")} alt="Modern living room with oak polymer soffit false ceiling and recessed cove lighting" />
          <div className="media-caption">
            <small>LIVING ROOM CONCEPT</small>
            <strong>Warm wood-grain soffit with recessed cove lighting</strong>
          </div>
        </div>
      </section>

      <section className="studio-section">
        <div className="section-head">
          <div>
            <p className="eyebrow">Modular ceiling systems</p>
            <h2>Choose the right ceiling profile</h2>
          </div>
          <span className="catalogue-count">4 core profiles</span>
        </div>

        <div className="system-tabs" role="tablist" aria-label="False ceiling systems">
          {ceilingSystems.map(sys => (
            <button
              key={sys.id}
              type="button"
              role="tab"
              aria-selected={activeSystem.id === sys.id}
              className={`system-tab ${activeSystem.id === sys.id ? "active" : ""}`}
              onClick={() => setActiveSystem(sys)}
            >
              <strong>{sys.code}</strong>
              <span>{sys.label}</span>
            </button>
          ))}
        </div>

        <div className="system-detail-card">
          <div>
            <p className="eyebrow">{activeSystem.label}</p>
            <h3>{activeSystem.code}</h3>
            <p className="system-summary">{activeSystem.summary}</p>
            <div className="system-specs-grid">
              {activeSystem.specs.map(spec => (
                <div key={spec.k} className="system-spec">
                  <small>{spec.k}</small>
                  <b>{spec.v}</b>
                </div>
              ))}
            </div>
            <div className="actions" style={{ marginTop: 22 }}>
              <button type="button" className="btn-primary" onClick={() => onInspectProduct(linkedProduct)}>
                View product &amp; request quote
              </button>
              <button type="button" className="btn-secondary" onClick={() => onOpenEstimator(linkedProduct._id)}>
                Estimate panels for room
              </button>
            </div>
          </div>
          <div className="system-detail-photo">
            <img src={linkedProduct.images[0]} alt={linkedProduct.name} />
          </div>
        </div>
      </section>

      <section className="studio-section">
        <div className="section-head">
          <div>
            <p className="eyebrow">Finish palette</p>
            <h2>Interactive finish studio</h2>
          </div>
        </div>

        <div className="finish-studio">
          <div className="finish-swatches">
            {ceilingFinishes.map(finish => (
              <button
                key={finish.name}
                type="button"
                className={`finish-swatch-btn ${activeFinish.name === finish.name ? "active" : ""}`}
                onClick={() => setActiveFinish(finish)}
              >
                <span className="finish-dot" style={{ background: finish.hex }} aria-hidden="true" />
                <span>
                  <b>{finish.name}</b>
                  <small>{finish.code}</small>
                </span>
              </button>
            ))}
          </div>

          <div className="finish-preview-card">
            <div className="finish-grain-preview" style={{ background: `repeating-linear-gradient(90deg, rgba(255,255,255,0.06) 0 18px, rgba(0,0,0,0.08) 18px 21px), ${activeFinish.hex}` }}>
              <span className="swatch-chip">{activeFinish.code}</span>
            </div>
            <div className="finish-preview-meta">
              <p className="eyebrow">Selected finish</p>
              <h3>{activeFinish.name}</h3>
              <p>{activeFinish.tone}</p>
              <button
                type="button"
                className="btn-primary"
                onClick={() => onInspectProduct({ ...linkedProduct, finish: activeFinish.name })}
              >
                Enquire in {activeFinish.name}
              </button>
            </div>
          </div>
        </div>
      </section>

      <section className="studio-section">
        <div className="section-head">
          <div>
            <p className="eyebrow">Where they shine</p>
            <h2>Indoor &amp; semi-outdoor ceiling applications</h2>
          </div>
        </div>

        <div className="application-grid">
          <article className="application-card">
            <img src={img("false-ceiling-living.jpg")} alt="Living room false ceiling with recessed LED lighting" />
            <div className="application-body">
              <span className="collection-category">Indoor · Living &amp; Bedroom</span>
              <h3>Living rooms &amp; bedrooms</h3>
              <p>Conceal electrical wiring, plan single or dual ceiling fan mounts, and layer warm recessed cove lighting over a dry, dust-free install.</p>
              <button type="button" className="product-detail-button" onClick={() => onOpenEstimator("showcase-infratop-sv08")}>
                Calculate living room ceiling
              </button>
            </div>
          </article>

          <article className="application-card">
            <img src={img("soffit-balcony.jpg")} alt="Covered balcony with perforated wood-grain soffit ceiling" />
            <div className="application-body">
              <span className="collection-category">Semi-Outdoor · Balconies &amp; Eaves</span>
              <h3>Balconies, terraces &amp; gazebos</h3>
              <p>100% waterproof and humidity-proof polymer soffits with optional micro-perforations for roof airflow without wasps or moisture decay.</p>
              <button type="button" className="product-detail-button" onClick={() => onOpenEstimator("showcase-infratop-sv07")}>
                Calculate balcony soffit
              </button>
            </div>
          </article>
        </div>
      </section>

      <section className="studio-section">
        <div className="benefits-grid">
          <div className="benefit-card">
            <small>01 · WATERPROOF</small>
            <strong>100% Monsoon &amp; Humidity Proof</strong>
            <p>Never swells, peels, or stains from dampness or roof seepage unlike gypsum or POP ceilings.</p>
          </div>
          <div className="benefit-card">
            <small>02 · HYGIENIC</small>
            <strong>Termite &amp; Fungi Resistant</strong>
            <p>Polymer core prevents biological corrosion, algae, and wood-boring pests with zero chemical treatment.</p>
          </div>
          <div className="benefit-card">
            <small>03 · FAST INSTALL</small>
            <strong>Click-System Dry Fit</strong>
            <p>Lightweight modular panels click onto metal framing in hours without plaster dust or repainting.</p>
          </div>
          <div className="benefit-card">
            <small>04 · VENTILATED</small>
            <strong>Anti-Insect Airflow</strong>
            <p>SV-07 perforated profiles balance thermal roof ventilation while acting as a physical pest barrier.</p>
          </div>
        </div>
      </section>
    </div>
  );
}
