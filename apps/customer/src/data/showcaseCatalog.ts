export type ShowcaseProduct = {
  _id: string;
  name: string;
  slug: string;
  sku: string;
  category: "false-ceilings" | "exterior-cladding" | "interior-panels" | "decking" | "other";
  description: string;
  material: string;
  finish: string;
  pricePaise: number;
  coveragePerUnitSqM?: number;
  images: string[];
  swatches?: { name: string; hex: string }[];
  highlights?: string[];
  isShowcase?: boolean;
};

const img = (file: string) => `${import.meta.env.BASE_URL}images/${file}`;

export const showcaseProducts: ShowcaseProduct[] = [
  {
    _id: "showcase-infratop-sv08",
    name: "Infratop Soffit SV-08 Solid",
    slug: "infratop-soffit-sv08-solid",
    sku: "VOX-FC-SV08",
    category: "false-ceilings",
    description:
      "Lightweight polymer false ceiling system with click-lock joinery, 100% waterproof core, and natural wood-grain texture engineered for living rooms, bedrooms, and covered corridors.",
    material: "Engineered uPVC Polymer",
    finish: "Golden Oak",
    pricePaise: 245000,
    coveragePerUnitSqM: 0.9,
    images: [img("false-ceiling-living.jpg")],
    swatches: [
      { name: "Golden Oak", hex: "#b8824f" },
      { name: "Natural Walnut", hex: "#6f4930" },
      { name: "Limestone White", hex: "#ece8df" },
      { name: "Graphite", hex: "#383e3b" },
    ],
    highlights: ["100% Waterproof & termite-proof", "Click-system fast installation", "Conceals wiring & cove lighting"],
    isShowcase: true,
  },
  {
    _id: "showcase-infratop-sv07",
    name: "Infratop Soffit SV-07 Perforated",
    slug: "infratop-soffit-sv07-perforated",
    sku: "VOX-FC-SV07",
    category: "false-ceilings",
    description:
      "Micro-perforated architectural soffit panels designed for balconies, terraces, eaves, and carports to deliver continuous roof ventilation while blocking insects.",
    material: "Ventilated uPVC Polymer",
    finish: "Warm Teak",
    pricePaise: 265000,
    coveragePerUnitSqM: 0.9,
    images: [img("soffit-balcony.jpg")],
    swatches: [
      { name: "Warm Teak", hex: "#9d6237" },
      { name: "Basalt Oak", hex: "#4e463f" },
      { name: "Anthracite", hex: "#2d3230" },
    ],
    highlights: ["Engineered airflow perforations", "Insect & moisture resistant", "Zero repainting upkeep"],
    isShowcase: true,
  },
  {
    _id: "showcase-infratop-connex",
    name: "Infratop Connex Seamless",
    slug: "infratop-connex-seamless",
    sku: "VOX-FC-CNX",
    category: "false-ceilings",
    description:
      "Precision tongue-and-groove seamless ceiling planks engineered to span long rooms without visible connecting profiles, ideal for recessed LED and fan layouts.",
    material: "High-Density Polymer",
    finish: "Dark Mahogany",
    pricePaise: 295000,
    coveragePerUnitSqM: 0.85,
    images: [img("false-ceiling-living.jpg")],
    swatches: [
      { name: "Dark Mahogany", hex: "#5a3222" },
      { name: "Winchester Oak", hex: "#a97b50" },
      { name: "Matte White", hex: "#f2efe9" },
    ],
    highlights: ["No extra H-profile needed", "Supports recessed downlights & fans", "Lightweight ceiling load"],
    isShowcase: true,
  },
  {
    _id: "showcase-infratop-sv26",
    name: "Infratop SV-26 Wide Four-Lamella",
    slug: "infratop-sv26-wide",
    sku: "VOX-FC-SV26",
    category: "false-ceilings",
    description:
      "Four-lamella extra-wide ceiling panel built for rapid installation across spacious living halls, gazebos, porches, and hospitality ceilings.",
    material: "UV-Stabilized Polymer",
    finish: "Natural Ash",
    pricePaise: 279000,
    coveragePerUnitSqM: 1.15,
    images: [img("soffit-balcony.jpg")],
    swatches: [
      { name: "Natural Ash", hex: "#cbb395" },
      { name: "Smoked Walnut", hex: "#5f4332" },
      { name: "Matte Black", hex: "#232725" },
    ],
    highlights: ["Wider 4-lamella profile", "UV & humidity resistant", "Fast modular coverage"],
    isShowcase: true,
  },
  {
    _id: "showcase-linerio-slat",
    name: "Linerio Fluted Wall Panel Slat",
    slug: "linerio-fluted-wall-panel",
    sku: "VOX-IN-LIN01",
    category: "interior-panels",
    description:
      "Vertical fluted interior wall panels crafted to bring acoustic warmth, shadow rhythm, and architectural texture to living rooms, dining walls, and headboards.",
    material: "Recyclable Polystyrene Composite",
    finish: "Warm Walnut",
    pricePaise: 189000,
    coveragePerUnitSqM: 0.32,
    images: [img("interior-fluted-wall.jpg")],
    swatches: [
      { name: "Warm Walnut", hex: "#7b5136" },
      { name: "Natural Oak", hex: "#c2996d" },
      { name: "Charcoal", hex: "#2b302d" },
    ],
    highlights: ["Improves room acoustics", "Easy adhesive mounting", "Scratch & moisture resistant"],
    isShowcase: true,
  },
  {
    _id: "showcase-kerradeco-stone",
    name: "Kerradeco Travertine Wall System",
    slug: "kerradeco-travertine-wall",
    sku: "VOX-IN-KRD04",
    category: "interior-panels",
    description:
      "Impact-resistant mineral-look interior wall panels offering tactile stone realism with warm-to-touch insulation and rapid dry installation.",
    material: "Kerracore Composite",
    finish: "Limestone Travertine",
    pricePaise: 310000,
    coveragePerUnitSqM: 0.78,
    images: [img("false-ceiling-living.jpg")],
    swatches: [
      { name: "Limestone Travertine", hex: "#d6cec1" },
      { name: "Sandstone", hex: "#b8a790" },
      { name: "Slate Grey", hex: "#646965" },
    ],
    highlights: ["Waterproof bathroom-safe core", "Impact & stain resistant", "Grout-free click joints"],
    isShowcase: true,
  },
  {
    _id: "showcase-max3-facade",
    name: "MAX-3 Architectural Facade Cladding",
    slug: "max3-architectural-facade",
    sku: "VOX-EX-MAX03",
    category: "exterior-cladding",
    description:
      "Triple-extruded ventilated exterior facade system built to withstand monsoon rain, intense Indian UV exposure, and thermal expansion without cracking.",
    material: "Triple-Layer Polymer Composite",
    finish: "Charcoal Ribbed",
    pricePaise: 345000,
    coveragePerUnitSqM: 0.75,
    images: [img("exterior-cladding.jpg")],
    swatches: [
      { name: "Charcoal Ribbed", hex: "#2f3532" },
      { name: "Warm Cedar", hex: "#9d633d" },
      { name: "Stone Ash", hex: "#9f9d95" },
    ],
    highlights: ["Triple-extrusion impact resistance", "Ventilated facade air gap", "Zero exterior repainting"],
    isShowcase: true,
  },
  {
    _id: "showcase-composite-deck",
    name: "Terra Composite Terrace Decking",
    slug: "terra-composite-decking",
    sku: "VOX-DK-TER02",
    category: "decking",
    description:
      "Anti-slip grooved WPC outdoor decking engineered for balconies, pool decks, and rooftop lounges with concealed fastener clips and splinter-free durability.",
    material: "Wood-Polymer Composite (WPC)",
    finish: "Burmese Teak",
    pricePaise: 420000,
    coveragePerUnitSqM: 0.42,
    images: [img("outdoor-decking.jpg")],
    swatches: [
      { name: "Burmese Teak", hex: "#8e5835" },
      { name: "Weathered Driftwood", hex: "#7e786e" },
      { name: "Espresso", hex: "#423229" },
    ],
    highlights: ["Slip-resistant grooved profile", "Concealed clip installation", "Termite & rot proof"],
    isShowcase: true,
  },
];

export const ceilingFinishes = [
  { name: "Golden Oak", code: "SV-08 / SV-07", hex: "#b8824f", tone: "Warm classic wood grain for living rooms & bedrooms" },
  { name: "Warm Teak", code: "SV-07 / SV-26", hex: "#9d6237", tone: "Rich tropical timber tone for balconies & gazebos" },
  { name: "Dark Mahogany", code: "Connex", hex: "#5a3222", tone: "Deep architectural contrast with recessed cove lighting" },
  { name: "Limestone White", code: "SV-08 / Connex", hex: "#ebe6dc", tone: "Clean bright ceiling surface that maximizes daylight" },
  { name: "Charcoal Graphite", code: "SV-07 / SV-26", hex: "#333936", tone: "Contemporary matte dark soffit for modern elevations" },
];
