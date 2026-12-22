import { useEffect, useState } from "react";
import { Archive, Check, CirclePlus, Edit3, Ruler, X } from "lucide-react";
import http from "../../shared/api/httpClient";

export default function UnitsPage() {
  const [items, setItems] = useState([]);
  const [activeOnly, setActiveOnly] = useState(true);
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");

  const load = async () => {
    try {
      const { data } = await http.get("/units", { params: { active: activeOnly ? "true" : undefined } });
      setItems(data.items);
      setError("");
    } catch (requestError) { setError(requestError.response?.data?.message || "Could not load units."); }
  };
  useEffect(() => { load(); }, [activeOnly]);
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
      if (editing) await http.patch(`/units/${editing.id}`, { name });
      else await http.post("/units", { name });
      setModal(false);
      setToast(editing ? "Unit updated." : "Unit added.");
      await load();
    } catch (requestError) { setError(requestError.response?.data?.message || "Could not save this unit."); }
    finally { setBusy(false); }
  };
  const archive = async (item) => {
    if (!window.confirm(`Deactivate "${item.name}"?`)) return;
    try {
      await http.delete(`/units/${item.id}`);
      setToast("Unit deactivated.");
      await load();
    } catch (requestError) { setError(requestError.response?.data?.message || "Could not deactivate unit."); }
  };

  return <div className="feature-stack">
    <section className="feature-metrics"><div className="feature-metric"><span className="metric-dot metric-dot-green" /><div><strong>{items.length} {items.length === 1 ? "unit" : "units"}</strong><span>in this view</span></div></div><div className="feature-metric"><span className="metric-dot metric-dot-blue" /><div><strong>Flexible measures</strong><span>Choose units that suit your products</span></div></div></section>
    <section className="panel feature-panel">
      <div className="toolbar"><div className="toolbar-intro"><span className="section-kicker">MEASUREMENTS</span><strong>Product units</strong><small>Units are available when maintaining material prices.</small></div><div className="toolbar-actions"><label className="filter-toggle"><input type="checkbox" checked={activeOnly} onChange={(event) => setActiveOnly(event.target.checked)} /><span>Active only</span></label><button className="button button-primary" onClick={() => open(null)}><CirclePlus size={16} /> Add unit</button></div></div>
      {error && <div className="inline-error content-error" role="alert"><span>{error}</span><button className="icon-btn" onClick={() => setError("")} aria-label="Dismiss"><X size={15} /></button></div>}
      {items.length === 0 ? <div className="empty-state empty-large"><div className="empty-icon"><Ruler size={22} /></div><strong>Make measuring fit your business</strong><span>Add the units you use to price your borewell materials clearly.</span><button className="button button-primary button-small" onClick={() => open(null)}><CirclePlus size={15} /> Add a unit</button></div> : <div className="unit-grid">{items.map((item, index) => <article className="unit-card" key={item.id}><div className={`unit-symbol unit-color-${index % 4}`}><Ruler size={17} /></div><div className="unit-copy"><strong>{item.name}</strong><span>{item.active ? "Ready for materials" : "Inactive unit"}</span></div><span className={`status-pill ${item.active ? "status-active" : "status-inactive"}`}><i />{item.active ? "Active" : "Inactive"}</span><div className="category-actions"><button className="icon-btn" onClick={() => open(item)} aria-label={`Edit ${item.name}`}><Edit3 size={15} /></button>{item.active && <button className="icon-btn" onClick={() => archive(item)} aria-label={`Deactivate ${item.name}`}><Archive size={15} /></button>}</div></article>)}</div>}
      <div className="panel-foot"><span>Existing documents will retain their saved unit labels.</span><span>{items.length} visible <span className="foot-separator">·</span> Shop units</span></div>
    </section>
    {toast && <div className="toast"><span className="toast-check"><Check size={14} /></span>{toast}</div>}
    {modal && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setModal(false); }}><section className="modal-card modal-small" role="dialog" aria-modal="true" aria-labelledby="unit-title"><div className="modal-heading"><div><span className="section-kicker">SHOP MEASUREMENTS</span><h2 id="unit-title">{editing ? "Edit unit" : "Add a unit"}</h2><p>Examples: meter, piece, roll or a measure your shop uses.</p></div><button className="icon-btn" onClick={() => setModal(false)} aria-label="Close"><X size={19} /></button></div>{error && <div className="inline-error">{error}</div>}<form onSubmit={save}><label className="field-label">Unit name *<input required maxLength={40} value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Bundle" autoFocus /></label><div className="modal-actions"><button type="button" className="button button-quiet" onClick={() => setModal(false)}>Cancel</button><button className="button button-primary" disabled={busy}>{busy ? "Saving…" : editing ? "Save changes" : "Add unit"} <Check size={15} /></button></div></form></section></div>}
  </div>;
}
