import AuthPanel from "./components/AuthPanel";

const collections = [
  { name: "Exterior cladding", detail: "Durable surfaces for modern facades", tag: "Explore finishes" },
  { name: "Interior panels", detail: "Create warm, refined living spaces", tag: "View collection" },
  { name: "Decking", detail: "Bring outdoor spaces to life", tag: "See options" }
];

export default function App() {
  return <main className="shell customer">
    <nav className="nav"><a className="brand" href="/">VOX<span>ONE</span></a><div className="navlinks"><a href="#collections">Collections</a><a href="#projects">My projects</a><a href="#contact">Contact</a></div><AuthPanel appName="Customer" allowedRoles={["customer"]} allowRegistration /></nav>
    <section className="hero"><p className="eyebrow">MATERIALS FOR BETTER SPACES</p><h1>Make room for<br/><em>your vision.</em></h1><p className="sub">Discover surfaces, explore possibilities and plan your next project with VOX One.</p><div className="actions"><button>Explore products</button><a href="#projects">Plan a project ↗</a></div><div className="hero-note">DESIGN STARTS WITH THE RIGHT MATERIAL.</div></section>
    <section id="collections" className="section"><div className="section-head"><div><p className="eyebrow">FIND YOUR FINISH</p><h2>Explore collections</h2></div><a href="#collections">View all products ↗</a></div><div className="cards">{collections.map((item, i) => <article className="collection" key={item.name}><div className={"swatch swatch"+i}><span>0{i+1}</span></div><h3>{item.name}</h3><p>{item.detail}</p><a href="#contact">{item.tag} ↗</a></article>)}</div></section>
    <section id="projects" className="callout"><div><p className="eyebrow">YOUR SPACE, YOUR WAY</p><h2>Have a project in mind?</h2><p>Save ideas, estimate materials and send an enquiry to the team.</p></div><button>Start a project ↗</button></section>
    <footer id="contact">VOX ONE <span>Independent product concept · Not an official VOX India service</span></footer>
  </main>;
}
