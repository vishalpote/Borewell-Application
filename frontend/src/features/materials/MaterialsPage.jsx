import { useEffect, useMemo, useState } from "react";
import { Archive, Check, ChevronDown, CirclePlus, Edit3, Package, Search, X } from "lucide-react";
import http from "../../shared/api/httpClient";

const emptyForm = { name: "", type: "other", categoryId: "", unitId: "", brand: "", sellingPrice: "", gstRate: "", hsnCode: "", description: "", priceIncludesGst: false, active: true, specification: {} };
const currency = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2 });
const typeNames = { cable: "Cable", pipe: "Pipe", motor: "Motor", fitting: "Fitting", other: "Other" };
const specifications = {
  cable: [["cableType", "Cable type"], ["cableSize", "Cable size"], ["description", "Core / construction"]],
  pipe: [["pipeType", "Pipe type"], ["pipeSize", "Pipe size"], ["diameter", "Diameter"], ["length", "Length"], ["materialSpecification", "Material specification"]],
  motor: [["hpCapacity", "HP capacity"], ["stage", "Stage"], ["phase", "Phase"], ["modelNumber", "Model number"]],
  fitting: [["fittingType", "Fitting type"], ["size", "Size"]],
  other: [["customSpecification", "Product specification"]],
};

export default function MaterialsPage() {
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [units, setUnits] = useState([]);
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("all");
  const [activeOnly, setActiveOnly] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState("");
  const [form, setForm] = useState(emptyForm);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const [materialsResponse, categoriesResponse, unitsResponse] = await Promise.all([
        http.get("/materials", { params: { search: query || undefined, type: kind, active: activeOnly ? "true" : undefined } }),
        http.get("/categories", { params: { active: "true" } }),
        http.get("/units", { params: { active: "true" } }),
      ]);
      setItems(materialsResponse.data.items);
      setCategories(categoriesResponse.data.items);
      setUnits(unitsResponse.data.items);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not load materials. Please try again.");
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [query, kind, activeOnly]);
  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(""), 3000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const countText = useMemo(() => `${items.length} ${items.length === 1 ? "material" : "materials"}`, [items.length]);
  const pricePreview = useMemo(() => {
    const price = Number(form.sellingPrice);
    const rate = form.gstRate === "" ? 0 : Number(form.gstRate);
    if (!Number.isFinite(price) || price <= 0 || !Number.isFinite(rate) || rate <= 0) return null;
    if (form.priceIncludesGst) {
      const base = Math.round((price / (1 + rate / 100)) * 100) / 100;
      const gst = Math.round((price - base) * 100) / 100;
      return { base, gst, total: price };
    }
    const gst = Math.round((price * rate / 100) * 100) / 100;
    return { base: price, gst, total: Math.round((price + gst) * 100) / 100 };
  }, [form.sellingPrice, form.gstRate, form.priceIncludesGst]);
  const openNew = () => { setEditing(null); setForm(emptyForm); setModal(true); };
  const openEdit = (item) => {
    setEditing(item);
    setForm({ ...emptyForm, ...item, categoryId: item.categoryId, unitId: item.unitId, sellingPrice: item.sellingPrice, gstRate: item.gstRate ?? "", specification: item.specification || {} });
    setModal(true);
  };
  const update = (event) => {
    const { name, value, type, checked } = event.target;
    setForm((previous) => ({ ...previous, [name]: type === "checkbox" ? checked : value }));
  };
  const updateSpecification = (event) => {
    setForm((previous) => ({
      ...previous,
      specification: { ...previous.specification, [event.target.name]: event.target.value },
    }));
  };
  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    const body = {
      ...form,
      sellingPrice: Number(form.sellingPrice),
      gstRate: form.gstRate === "" ? null : Number(form.gstRate),
      brand: form.brand || null,
      hsnCode: form.hsnCode || null,
      description: form.description || null,
    };
    try {
      if (editing) await http.patch(`/materials/${editing.id}`, body);
      else await http.post("/materials", body);
      setModal(false);
      setToast(editing ? "Material updated successfully." : "Material added successfully.");
      await load();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not save this material.");
    } finally { setSaving(false); }
  };
  const deactivate = async (item) => {
    if (!window.confirm(`Deactivate ${item.name}? It will no longer be available for new documents.`)) return;
    try {
      await http.delete(`/materials/${item.id}`);
      setToast("Material deactivated.");
      await load();
    } catch (requestError) { setError(requestError.response?.data?.message || "Could not update this material."); }
  };

  return (
    <div className="feature-stack">
      <section className="feature-metrics"><div className="feature-metric"><span className="metric-dot metric-dot-green" /><div><strong>{loading ? "—" : countText}</strong><span>in this view</span></div></div><div className="feature-metric"><span className="metric-dot metric-dot-blue" /><div><strong>Owner managed</strong><span>Only your shop can access this data</span></div></div></section>
      <section className="panel feature-panel">
        <div className="toolbar"><div className="toolbar-search"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search material or brand…" /><kbd>⌘ F</kbd></div><div className="toolbar-actions"><label className="select-wrap"><select value={kind} onChange={(event) => setKind(event.target.value)}><option value="all">All types</option><option value="cable">Cable</option><option value="pipe">Pipe</option><option value="motor">Motor</option><option value="fitting">Fitting</option><option value="other">Other</option></select><ChevronDown size={14} /></label><label className="filter-toggle"><input type="checkbox" checked={activeOnly} onChange={(event) => setActiveOnly(event.target.checked)} /><span>Active only</span></label><button className="button button-primary" onClick={openNew}><CirclePlus size={16} /> Add material</button></div></div>
        {error && <div className="inline-error content-error" role="alert"><span>{error}</span><button className="icon-btn" onClick={() => setError("")} aria-label="Dismiss"><X size={15} /></button></div>}
        {loading ? <div className="table-state"><span className="spinner" /> Loading your materials…</div> : items.length === 0 ? <div className="empty-state empty-large"><div className="empty-icon"><Package size={22} /></div><strong>{query ? "No matching materials" : "Your catalogue is ready for its first product"}</strong><span>{query ? "Try a different search term or category filter." : "Add a product to keep its price, unit and tax details ready for your future quotations."}</span>{!query && <button className="button button-primary button-small" onClick={openNew}><CirclePlus size={15} /> Add your first material</button>}</div> :
          <div className="table-scroll"><table className="data-table material-table responsive-cards"><thead><tr><th>MATERIAL</th><th>TYPE / CATEGORY</th><th>UNIT</th><th>SELLING PRICE</th><th>GST RATE</th><th>STATUS</th><th><span className="sr-only">Actions</span></th></tr></thead><tbody>{items.map((item) => <tr key={item.id}><td data-label="Material"><div className="product-cell"><div className="product-thumb">{item.name.slice(0, 1).toUpperCase()}</div><div><strong>{item.name}</strong><span>{item.brand || item.hsnCode ? [item.brand, item.hsnCode && `HSN ${item.hsnCode}`].filter(Boolean).join(" · ") : "No additional details"}</span></div></div></td><td data-label="Type / Category"><div><span className="type-main">{typeNames[item.type] || "Other"}</span><span className="type-sub">{item.Category?.name || "—"}</span></div></td><td data-label="Unit">{item.Unit?.name || "—"}</td><td data-label="Selling Price" className="price-cell">{currency.format(Number(item.sellingPrice))}{item.priceIncludesGst ? <span className="inclusive-tag">incl. GST</span> : item.gstRate !== null && Number(item.gstRate) > 0 && <span className="exclusive-tag">+ {Number(item.gstRate)}% GST</span>}</td><td data-label="GST Rate">{item.gstRate === null ? <span className="muted">Not set</span> : <span className="gst-value">{Number(item.gstRate)}%</span>}</td><td data-label="Status"><span className={`status-pill ${item.active ? "status-active" : "status-inactive"}`}><i />{item.active ? "Active" : "Inactive"}</span></td><td data-label="Actions"><div className="row-actions"><button className="icon-btn" onClick={() => openEdit(item)} aria-label={`Edit ${item.name}`}><Edit3 size={15} /></button>{item.active && <button className="icon-btn archive-action" onClick={() => deactivate(item)} aria-label={`Deactivate ${item.name}`}><Archive size={15} /></button>}</div></td></tr>)}</tbody></table></div>}
        <div className="panel-foot"><span>Prices are stored per shop and use two-decimal precision.</span><span>{items.length} {items.length === 1 ? "record" : "records"} <span className="foot-separator">·</span> Updated just now</span></div>
      </section>
      {toast && <div className="toast"><span className="toast-check"><Check size={14} /></span>{toast}</div>}
      {modal && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setModal(false); }}><section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="material-modal-title">
        <div className="modal-heading"><div><span className="section-kicker">{editing ? "UPDATE YOUR CATALOGUE" : "GROW YOUR CATALOGUE"}</span><h2 id="material-modal-title">{editing ? "Edit material" : "Add a material"}</h2><p>Save product details once and keep them ready for your documents.</p></div><button className="icon-btn" onClick={() => setModal(false)} aria-label="Close"><X size={19} /></button></div>
        {error && <div className="inline-error" role="alert">{error}</div>}
        <form className="material-form" onSubmit={save}>
          <div className="form-grid"><label className="field-label form-span-2">Material name *<input name="name" required maxLength={180} value={form.name} onChange={update} placeholder="e.g. 3-core flat submersible cable" /></label>
            <label className="field-label">Material type *<select name="type" value={form.type} onChange={update}><option value="cable">Cable</option><option value="pipe">Pipe</option><option value="motor">Motor</option><option value="fitting">Fitting</option><option value="other">Other material</option></select></label>
            <label className="field-label">Category *<select name="categoryId" required value={form.categoryId} onChange={update}><option value="">Choose category</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
            <label className="field-label">Brand<input name="brand" value={form.brand || ""} onChange={update} placeholder="Optional" /></label>
            <label className="field-label">Unit *<select name="unitId" required value={form.unitId} onChange={update}><option value="">Choose unit</option>{units.map((unit) => <option key={unit.id} value={unit.id}>{unit.name}</option>)}</select></label>
            {(specifications[form.type] || []).map(([key, label]) => <label className="field-label" key={key}>{label}<input name={key} value={form.specification?.[key] || ""} onChange={updateSpecification} placeholder="Optional" /></label>)}
            <label className="field-label">Selling price (₹) *<input name="sellingPrice" type="number" step="0.01" min="0" required value={form.sellingPrice} onChange={update} placeholder="0.00" /></label>
            <label className="field-label">GST rate (%)<input name="gstRate" type="number" step="0.01" min="0" max="100" value={form.gstRate ?? ""} onChange={update} placeholder="Set by shop owner" /></label>
            <label className="field-label">HSN code<input name="hsnCode" value={form.hsnCode || ""} onChange={update} placeholder="Optional — do not guess" /></label>
            <label className="field-label form-span-2">Description<input name="description" value={form.description || ""} onChange={update} placeholder="Product notes (optional)" /></label>
          </div>
          <div className="gst-mode-picker" role="radiogroup" aria-label="GST pricing mode">
            <span className="gst-mode-heading">How should GST apply to the selling price?</span>
            <div className="gst-mode-grid">
              <button
                type="button"
                role="radio"
                aria-checked={!form.priceIncludesGst}
                className={`gst-mode-option ${!form.priceIncludesGst ? "active" : ""}`}
                onClick={() => setForm((previous) => ({ ...previous, priceIncludesGst: false }))}
              >
                <strong>Add GST extra (Recommended)</strong>
                <small>Selling price is before tax. GST is added on top of it.</small>
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={form.priceIncludesGst}
                className={`gst-mode-option ${form.priceIncludesGst ? "active" : ""}`}
                onClick={() => setForm((previous) => ({ ...previous, priceIncludesGst: true }))}
              >
                <strong>Price already includes GST</strong>
                <small>GST is already inside this price; total will not increase.</small>
              </button>
            </div>
            {pricePreview && (
              <div className="gst-price-preview">
                <span>Preview with {Number(form.gstRate)}% GST:</span>
                <strong>
                  {currency.format(pricePreview.base)} + {currency.format(pricePreview.gst)} GST = {currency.format(pricePreview.total)}
                </strong>
              </div>
            )}
          </div>
          <div className="modal-actions"><button type="button" className="button button-quiet" onClick={() => setModal(false)}>Cancel</button><button type="submit" className="button button-primary" disabled={saving}>{saving ? "Saving…" : editing ? "Save changes" : "Add material"} <Check size={15} /></button></div>
        </form>
      </section></div>}
    </div>
  );
}
