import { useEffect, useState } from "react";
import { ArrowDownRight, ArrowRight, ArrowUpRight, Boxes, CirclePlus, FileText, Package, Tags, Ruler, Sparkles } from "lucide-react";
import { Link } from "wouter";
import http from "../../shared/api/httpClient";

const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

export default function DashboardPage({ user }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    http.get("/dashboard")
      .then(({ data: result }) => setData(result))
      .catch(() => setError("Could not load your shop summary. Please refresh the page."));
  }, []);

  const summary = data?.summary;
  const cards = [
    { label: "Active materials", value: summary?.activeMaterials ?? "—", meta: "Ready to quote", icon: Package, tone: "mint", trend: "Your catalogue" },
    { label: "Categories", value: summary?.categories ?? "—", meta: "Product groups", icon: Tags, tone: "blue", trend: "Organized simply" },
    { label: "Units", value: summary?.units ?? "—", meta: "Available measures", icon: Ruler, tone: "amber", trend: "Flexible pricing" },
    { label: "Total materials", value: summary?.materials ?? "—", meta: "Including inactive", icon: Boxes, tone: "violet", trend: "In your catalogue" },
  ];

  return (
    <div className="dashboard-stack">
      <section className="welcome-banner">
        <div className="welcome-copy"><div className="welcome-kicker"><Sparkles size={14} /> WORKSPACE CODE · {(user.userCode || "—").toUpperCase()}</div><h2>A better day starts<br />with a <em>clear view.</em></h2><p>Welcome in, {user.name.split(" ")[0]}. All materials, quotes, and invoices are scoped to your code <strong>{user.userCode}</strong>.</p><Link className="welcome-action" href="/quotations/new">Create a quotation <ArrowRight size={16} /></Link></div>
        <div className="welcome-art" aria-hidden="true"><div className="art-glow" /><div className="art-orbit orbit-a" /><div className="art-orbit orbit-b" /><div className="art-sun" /><div className="art-hill hill-back" /><div className="art-hill hill-front" /><div className="art-water"><span /><span /><span /><span /><span /><span /><span /></div><div className="art-pin"><span /></div><div className="art-label"><span className="label-dot" /> SHOP WORKSPACE <strong>Everything in its place</strong></div></div>
        <div className="banner-index">01 <span>/ 04</span></div>
      </section>

      <div className="section-title-row"><div><div className="section-kicker">YOUR SHOP AT A GLANCE</div><h2>Business overview</h2></div><div className="updated-note"><span className="live-dot" /> LIVE SUMMARY</div></div>
      {error && <div className="inline-error" role="alert">{error}</div>}
      <section className="stat-grid">
        {cards.map(({ label, value, meta, icon: Icon, tone, trend }, index) => <article className={`stat-card stat-${tone}`} key={label}>
          <div className="stat-top"><div className="stat-icon"><Icon size={18} strokeWidth={1.9} /></div><span className="stat-period">{String(index + 1).padStart(2, "0")} <span>/ 04</span></span></div>
          <div className="stat-value">{value}</div><div className="stat-label">{label}</div><div className="stat-bottom"><span>{meta}</span><span className="stat-trend"><ArrowUpRight size={13} /> {trend}</span></div>
          <svg className="stat-sparkline" viewBox="0 0 170 34" preserveAspectRatio="none" aria-hidden="true"><path d={index % 2 ? "M0 26 C24 20 24 26 44 17 S70 23 91 12 S120 17 141 8 S157 8 170 4" : "M0 27 C20 27 26 18 45 21 S72 12 91 18 S118 7 138 11 S157 5 170 3"} /></svg>
        </article>)}
      </section>

      <div className="dashboard-columns">
        <section className="panel recent-panel"><div className="panel-heading"><div><span className="section-kicker">JUST ADDED</span><h2>Recent materials</h2></div><Link to="/materials" className="text-link">View materials <ArrowRight size={15} /></Link></div>
          {!data ? <div className="table-state"><span className="spinner" /> Loading your catalogue…</div> : data.recentMaterials.length === 0 ? <div className="empty-state"><div className="empty-icon"><Package size={20} /></div><strong>Your materials start here</strong><span>Add the products you sell to quickly build quotations later.</span><Link className="button button-primary button-small" href="/materials"><CirclePlus size={15} /> Add your first material</Link></div> : <div className="table-scroll"><table className="data-table responsive-cards"><thead><tr><th>PRODUCT</th><th>CATEGORY</th><th>PRICE</th><th>STATUS</th></tr></thead><tbody>{data.recentMaterials.map((item) => <tr key={item.id}><td data-label="Product"><div className="product-cell"><div className="product-thumb">{item.name.slice(0, 1).toUpperCase()}</div><div><strong>{item.name}</strong><span>{item.brand || item.type}</span></div></div></td><td data-label="Category"><span className="category-chip">{item.Category?.name || "Uncategorized"}</span></td><td data-label="Price" className="price-cell">{money.format(Number(item.sellingPrice))}<span> / {item.Unit?.name || "unit"}</span></td><td data-label="Status"><span className={`status-pill ${item.active ? "status-active" : "status-inactive"}`}><i />{item.active ? "Active" : "Inactive"}</span></td></tr>)}</tbody></table></div>}
        </section>
        <section className="panel quick-panel"><div className="panel-heading"><div><span className="section-kicker">KEEP THINGS MOVING</span><h2>Quick actions</h2></div><div className="quick-spark"><Sparkles size={17} /></div></div>
          <Link href="/quotations/new" className="quick-action"><div className="quick-action-icon action-mint"><FileText size={18} /></div><div><strong>New quotation</strong><span>Add customer details and materials</span></div><ArrowRight size={16} className="quick-arrow" /></Link>
          <Link href="/materials" className="quick-action"><div className="quick-action-icon action-mint"><Package size={18} /></div><div><strong>Add a material</strong><span>Update your product catalogue</span></div><ArrowRight size={16} className="quick-arrow" /></Link>
          <Link href="/categories" className="quick-action"><div className="quick-action-icon action-blue"><Tags size={18} /></div><div><strong>Manage categories</strong><span>Keep products organized</span></div><ArrowRight size={16} className="quick-arrow" /></Link>
          <div className="quick-note"><div className="note-icon"><Sparkles size={15} /></div><p><strong>A little progress adds up.</strong><br />Set up your materials now to make your first quote in moments.</p><ArrowDownRight size={17} /></div>
        </section>
      </div>
    </div>
  );
}
