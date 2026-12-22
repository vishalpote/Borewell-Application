import { useEffect, useState } from "react";
import { Archive, Check, CirclePlus, Edit3, Layers3, Search, X } from "lucide-react";
import http from "../../shared/api/httpClient";

export default function CategoriesPage() {
  const [items, setItems] = useState([]);
  const [query, setQuery] = useState("");
  const [activeOnly, setActiveOnly] = useState(true);
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");

  const load = async () => {
    try {
      const { data } = await http.get("/categories", { params: { active: activeOnly ? "true" : undefined, search: query || undefined } });
      setItems(data.items);
      setError("");
    } catch (requestError) { setError(requestError.response?.data?.message || "Could not load categories."); }
  };
  useEffect(() => { load(); }, [query, activeOnly]);
  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(""), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const open = (item) => { setEditing(item || null); setName(item?.name || ""); setError(""); setModal(true); };
  const save = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (editing) await http.patch(`/categories/${editing.id}`, { name });
      else await http.post("/categories", { name });
      setModal(false);
      setToast(editing ? "Category updated." : "Category added.");
      await load();
    } catch (requestError) { setError(requestError.response?.data?.message || "Could not save this category."); }
    finally { setBusy(false); }
  };
  const archive = async (item) => {
    if (!window.confirm(`Deactivate "${item.name}"?`)) return;
    try {
      await http.delete(`/categories/${item.id}`);
      setToast("Category deactivated.");
      await load();
    } catch (requestError) { setError(requestError.response?.data?.message || "Could not deactivate category."); }
  };

  return <div className="feature-stack">
    <section className="feature-metrics"><div className="feature-metric"><span className="metric-dot metric-dot-green" /><div><strong>{items.length} {items.length === 1 ? "category" : "categories"}</strong><span>in this view</span></div></div><div className="feature-metric"><span className="metric-dot metric-dot-blue" /><div><strong>Dynamic catalogue</strong><span>Changes appear immediately in your shop</span></div></div></section>
    <section className="panel feature-panel">
      <div className="toolbar"><div className="toolbar-search"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search categories…" /></div><div className="toolbar-actions"><label className="filter-toggle"><input type="checkbox" checked={activeOnly} onChange={(event) => setActiveOnly(event.target.checked)} /><span>Active only</span></label><button className="button button-primary" onClick={() => open(null)}><CirclePlus size={16} /> Add category</button></div></div>
      {error && <div className="inline-error content-error" role="alert"><span>{error}</span><button className="icon-btn" onClick={() => setError("")} aria-label="Dismiss"><X size={15} /></button></div>}
      {items.length === 0 ? <div className="empty-state empty-large"><div className="empty-icon"><Layers3 size={22} /></div><strong>{query ? "No categories found" : "Make your catalogue your own"}</strong><span>Add a category that matches the way you organize borewell materials.</span><button className="button button-primary button-small" onClick={() => open(null)}><CirclePlus size={15} /> Add a category</button></div> : <div className="category-grid">{items.map((item, index) => <article className="category-card" key={item.id}><div className={`category-icon category-tone-${index % 4}`}><Layers3 size={19} /></div><div className="category-main"><strong>{item.name}</strong><span>{item.active ? "Available in your catalogue" : "Inactive category"}</span></div><span className={`status-pill ${item.active ? "status-active" : "status-inactive"}`}><i />{item.active ? "Active" : "Inactive"}</span><div className="category-actions"><button className="icon-btn" onClick={() => open(item)} aria-label={`Edit ${item.name}`}><Edit3 size={15} /></button>{item.active && <button className="icon-btn" onClick={() => archive(item)} aria-label={`Deactivate ${item.name}`}><Archive size={15} /></button>}</div></article>)}</div>}
      <div className="panel-foot"><span>Categories are unique to your shop.</span><span>{items.length} visible <span className="foot-separator">·</span> Live</span></div>
    </section>
    {toast && <div className="toast"><span className="toast-check"><Check size={14} /></span>{toast}</div>}
    {modal && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setModal(false); }}><section className="modal-card modal-small" role="dialog" aria-modal="true" aria-labelledby="category-title"><div className="modal-heading"><div><span className="section-kicker">SHOP CATALOGUE</span><h2 id="category-title">{editing ? "Edit category" : "Add category"}</h2><p>Use a name that's easy to recognize when adding products.</p></div><button className="icon-btn" onClick={() => setModal(false)} aria-label="Close"><X size={19} /></button></div>{error && <div className="inline-error">{error}</div>}<form onSubmit={save}><label className="field-label">Category name *<input required maxLength={100} value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Borewell accessories" autoFocus /></label><div className="modal-actions"><button type="button" className="button button-quiet" onClick={() => setModal(false)}>Cancel</button><button className="button button-primary" disabled={busy}>{busy ? "Saving…" : editing ? "Save changes" : "Add category"} <Check size={15} /></button></div></form></section></div>}
  </div>;
}
