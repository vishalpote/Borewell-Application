import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, CirclePlus, FileText, Info, LoaderCircle, Minus, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { Link, useLocation } from "wouter";
import http from "../../shared/api/httpClient";
import { getSubtotalLabel } from "../../shared/utils/documentAmounts";

const blankLine = () => ({ key: `${Date.now()}-${Math.random()}`, categoryId: "", materialId: "", quantity: "1", priceIncludesGst: false });
const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2 });
const amount = (value) => inr.format(Number(value || 0));

export default function NewInvoicePage() {
  const [, navigate] = useLocation();
  const [materials, setMaterials] = useState([]);
  const [categories, setCategories] = useState([]);
  const [shop, setShop] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [previewError, setPreviewError] = useState("");
  const [previewLoading, setPreviewLoading] = useState(false);
  const [preview, setPreview] = useState(null);
  const [lines, setLines] = useState([blankLine()]);
  const [form, setForm] = useState({
    customerName: "",
    customerMobile: "",
    customerAddress: "",
    customerGstin: "",
    placeOfSupply: "",
    placeOfSupplyStateCode: "",
    isGst: false,
    discountAmount: "0",
    notes: "",
  });

  useEffect(() => {
    Promise.all([
      http.get("/materials", { params: { active: "true" } }),
      http.get("/categories", { params: { active: "true" } }),
      http.get("/shop"),
    ])
      .then(([materialsResponse, categoriesResponse, shopResponse]) => {
        const loadedShop = shopResponse.data.shop;
        setMaterials(materialsResponse.data.items);
        setCategories(categoriesResponse.data.items);
        setShop(loadedShop);
        if (loadedShop?.gstRegistered) {
          setForm((current) => ({
            ...current,
            placeOfSupply: current.placeOfSupply || loadedShop.state || "",
            placeOfSupplyStateCode: current.placeOfSupplyStateCode || loadedShop.stateCode || "",
          }));
        }
      })
      .catch((error) => setLoadError(error.response?.data?.message || "Could not load your shop details and materials."))
      .finally(() => setLoading(false));
  }, []);

  const selectedLines = useMemo(() => lines.filter((line) => line.materialId), [lines]);
  const canCreate = !saving
    && form.customerName.trim().length >= 2
    && selectedLines.length > 0
    && !previewLoading
    && Boolean(preview)
    && !previewError;
  const hasInclusiveLines = useMemo(
    () => form.isGst && selectedLines.some((line) => line.priceIncludesGst),
    [form.isGst, selectedLines],
  );
  const previewBody = useMemo(() => ({
    ...form,
    customerName: form.customerName.trim() || undefined,
    items: selectedLines.map(({ materialId, quantity, priceIncludesGst }) => ({
      materialId,
      quantity,
      priceIncludesGst: Boolean(priceIncludesGst),
    })),
  }), [form, selectedLines]);

  useEffect(() => {
    if (loading || !selectedLines.length) {
      setPreview(null);
      setPreviewError("");
      setPreviewLoading(false);
      return undefined;
    }
    const controller = new AbortController();
    let active = true;
    setPreview(null);
    setPreviewError("");
    setPreviewLoading(true);
    const timer = window.setTimeout(() => {
      http.post("/invoices/preview", previewBody, { signal: controller.signal })
        .then(({ data }) => {
          if (!active) return;
          setPreview(data.calculation);
          setPreviewError("");
          setPreviewLoading(false);
        })
        .catch((error) => {
          if (!active || error.code === "ERR_CANCELED") return;
          setPreview(null);
          setPreviewError(error.response?.data?.message || "Could not calculate this invoice.");
          setPreviewLoading(false);
        });
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [loading, previewBody, selectedLines.length]);

  const updateForm = (event) => {
    const { name, value, checked, type } = event.target;
    const formattedValue = name === "customerGstin"
      ? value.toUpperCase()
      : name === "placeOfSupplyStateCode" ? value.replace(/\D/g, "").slice(0, 2) : value;
    setForm((current) => {
      const next = { ...current, [name]: type === "checkbox" ? checked : formattedValue };
      if (name === "customerGstin" && /^\d{2}/.test(formattedValue)) {
        next.placeOfSupplyStateCode = formattedValue.slice(0, 2);
      }
      return next;
    });
  };
  const updateLine = (key, field, value) => {
    setLines((current) => current.map((line) => {
      if (line.key !== key) return line;
      if (field === "categoryId") return { ...line, categoryId: value, materialId: "", priceIncludesGst: false };
      if (field === "materialId") {
        const chosen = materials.find((material) => material.id === value);
        return { ...line, materialId: value, priceIncludesGst: Boolean(chosen?.priceIncludesGst) };
      }
      return { ...line, [field]: value };
    }));
  };
  const switchAllToExclusiveGst = () => {
    setLines((current) => current.map((line) => ({ ...line, priceIncludesGst: false })));
  };

  const issue = async (event) => {
    event.preventDefault();
    setSaving(true);
    setFormError("");
    try {
      const { data } = await http.post("/invoices", {
        ...form,
        customerName: form.customerName.trim(),
        customerMobile: form.customerMobile || null,
        customerAddress: form.customerAddress || null,
        customerGstin: form.customerGstin || null,
        placeOfSupply: form.placeOfSupply || null,
        placeOfSupplyStateCode: form.placeOfSupplyStateCode || null,
        discountAmount: Number(form.discountAmount || 0),
        notes: form.notes || null,
        items: selectedLines.map(({ materialId, quantity, priceIncludesGst }) => ({
          materialId,
          quantity: Number(quantity),
          priceIncludesGst: Boolean(priceIncludesGst),
        })),
      });
      navigate("/invoices", { state: { createdNumber: data.invoice.invoiceNumber } });
    } catch (error) {
      setFormError(error.response?.data?.message || "Could not issue your invoice. Please try again.");
    } finally { setSaving(false); }
  };

  if (loading) return <div className="panel table-state"><span className="spinner" /> Getting your materials ready…</div>;
  if (loadError) return <div className="inline-error" role="alert">{loadError}</div>;

  return <form className="quotation-layout" onSubmit={issue}>
    <div className="quotation-main">
      <section className="panel quotation-panel">
        <div className="quotation-step"><span className="step-number">01</span><div><h2>Customer details</h2><p>Enter the customer details for this invoice.</p></div><div className="draft-badge"><span /> READY TO ISSUE</div></div>
        <div className="quotation-fields">
          <label className="field-label">Customer name *<input required minLength={2} maxLength={160} name="customerName" value={form.customerName} onChange={updateForm} placeholder="Enter customer name" /></label>
          <label className="field-label">Mobile number<input maxLength={20} name="customerMobile" value={form.customerMobile} onChange={updateForm} placeholder="Optional" /></label>
          <label className="field-label field-wide">Address<textarea rows="2" maxLength={2000} name="customerAddress" value={form.customerAddress} onChange={updateForm} placeholder="Customer address (optional)" /></label>
          {shop?.gstRegistered && (
            <>
              <label className="field-label">Customer GSTIN<input maxLength={15} pattern="\d{2}[A-Z]{5}\d{4}[A-Z][A-Z0-9]Z[A-Z0-9]" title="Enter a valid 15-character GSTIN if the customer is GST registered." name="customerGstin" value={form.customerGstin} onChange={updateForm} placeholder="Optional (e.g. 27ABCDE1234F1Z5)" /></label>
              <label className="field-label">{form.isGst ? "Place of supply *" : "Place of supply"}<input required={form.isGst} maxLength={100} name="placeOfSupply" value={form.placeOfSupply} onChange={updateForm} placeholder="State / place" /></label>
              <label className="field-label">{form.isGst ? "State code *" : "State code"}<input required={form.isGst} inputMode="numeric" pattern="\d{2}" title="Enter the two-digit state code." maxLength={2} name="placeOfSupplyStateCode" value={form.placeOfSupplyStateCode} onChange={updateForm} placeholder="2 digits (e.g. 27)" /></label>
            </>
          )}
        </div>
      </section>

      <section className="panel quotation-panel materials-quotation-panel">
        <div className="quotation-step"><span className="step-number">02</span><div><h2>Invoice items</h2><p>Prices and configured product tax details are applied automatically.</p></div></div>
        <div className="quote-items-scroll">
          <div className="quote-lines-head"><span>PRODUCT</span><span>QUANTITY</span><span>RATE</span><span>AMOUNT</span><span /></div>
          <div className="quote-lines">
            {lines.map((line, index) => {
              const usedByOtherLine = new Set(lines.filter((other) => other.key !== line.key).map((other) => other.materialId));
              const available = materials.filter((material) => (!line.categoryId || material.categoryId === line.categoryId) && !usedByOtherLine.has(material.id));
              const selected = materials.find((material) => material.id === line.materialId);
              const calculated = preview?.items.find((item) => item.materialId === line.materialId);
              return <div className="quote-line" key={line.key}>
                <div className="quote-product-select">
                  <select aria-label={`Category for item ${index + 1}`} value={line.categoryId} onChange={(event) => updateLine(line.key, "categoryId", event.target.value)}>
                    <option value="">All categories</option>{categories.map((category) => <option value={category.id} key={category.id}>{category.name}</option>)}
                  </select>
                  <select aria-label={`Material for item ${index + 1}`} value={line.materialId} onChange={(event) => updateLine(line.key, "materialId", event.target.value)}>
                    <option value="">Select a material</option>{available.map((material) => <option value={material.id} key={material.id}>{material.name}{material.brand ? ` · ${material.brand}` : ""}</option>)}
                  </select>
                  {selected && <small>{selected.Unit?.name || "Unit"}{selected.hsnCode ? ` · HSN ${selected.hsnCode}` : ""}{selected.gstRate !== null ? ` · ${selected.gstRate}% GST` : ""}</small>}
                  {selected && form.isGst && (
                    <button
                      type="button"
                      className={`line-gst-pill ${line.priceIncludesGst ? "is-inclusive" : "is-exclusive"}`}
                      onClick={() => updateLine(line.key, "priceIncludesGst", !line.priceIncludesGst)}
                      title="Click to switch between adding GST on top vs GST already included in rate"
                    >
                      {line.priceIncludesGst
                        ? `Incl. GST in rate (click to add +${selected.gstRate ?? 0}% extra)`
                        : `+ Add ${selected.gstRate ?? 0}% GST on top`}
                    </button>
                  )}
                </div>
                <div className="quantity-control"><span className="sr-only">Quantity</span><button type="button" className="quantity-adjust" aria-label="Decrease quantity" onClick={() => updateLine(line.key, "quantity", String(Math.max(0.001, Number(line.quantity || 1) - 1)))}><Minus size={13} /></button><input required={Boolean(line.materialId)} min="0.001" step="0.001" type="number" value={line.quantity} onChange={(event) => updateLine(line.key, "quantity", event.target.value)} /><button type="button" className="quantity-adjust" aria-label="Increase quantity" onClick={() => updateLine(line.key, "quantity", String(Number(line.quantity || 0) + 1))}><Plus size={13} /></button></div>
                <div className="quote-rate">{selected ? amount(selected.sellingPrice) : "—"}<small>{form.isGst ? (line.priceIncludesGst ? "incl. GST" : "+ GST extra") : "per unit"}</small></div>
                <div className="quote-line-total">
                  {calculated ? amount(form.isGst ? calculated.lineTotal : calculated.lineSubtotal) : "—"}
                  {form.isGst && calculated && <small>Taxable {amount(calculated.taxableAmount)} + GST {amount(calculated.gstAmount)}</small>}
                </div>
                <button type="button" className="quote-remove" disabled={lines.length === 1} aria-label={`Remove item ${index + 1}`} onClick={() => setLines((current) => current.filter((entry) => entry.key !== line.key))}><Trash2 size={15} /></button>
              </div>;
            })}
          </div>
        </div>
        <button type="button" className="add-quote-line" onClick={() => setLines((current) => [...current, blankLine()])}><CirclePlus size={15} /> Add another material</button>
        {hasInclusiveLines && (
          <div className="gst-inclusive-alert">
            <div>
              <Info size={16} />
              <span>Some items are set to <strong>Price already includes GST</strong> (tax is extracted from the entered rate instead of added on top).</span>
            </div>
            <button type="button" className="button button-small button-quiet" onClick={switchAllToExclusiveGst}>Add GST on top (+ extra)</button>
          </div>
        )}
        {selectedLines.length > 0 && <div className="quote-inline-total" aria-live="polite"><div><span>INVOICE TOTAL</span><strong>{previewLoading ? "Calculating…" : preview ? amount(preview.grandTotal) : "—"}</strong></div><small>{previewLoading ? "Updating your total" : `${selectedLines.length} ${selectedLines.length === 1 ? "material" : "materials"} · ${form.isGst ? "GST at configured rates" : "Non-GST"}`}</small></div>}
        {previewError && <div className="summary-error quote-preview-error" role="alert">{previewError}</div>}
        {!materials.length && <div className="quote-info"><Info size={15} /> Add an active material in <Link href="/materials">Material master</Link> before issuing an invoice.</div>}
      </section>

      <section className="panel quotation-panel">
        <div className="quotation-step"><span className="step-number">03</span><div><h2>GST & notes</h2><p>Use your configured HSN/GST rates and add any customer notes.</p></div></div>
        {shop?.gstRegistered ? <label className="gst-quote-switch"><input type="checkbox" name="isGst" checked={form.isGst} onChange={updateForm} /><span className="switch-visual" /><span><strong>Issue this as a GST tax invoice</strong><small>Tax is calculated from each material's saved GST rate and HSN. Issued invoices cannot be edited.</small></span><ShieldCheck size={18} /></label> : <div className="quote-info"><Info size={15} /> GST invoices require your shop GSTIN and state code in <Link href="/shop">Shop Profile</Link>.</div>}
        <div className="quotation-fields preference-fields">
          <label className="field-label">Discount amount (₹)<input type="number" min="0" step="0.01" name="discountAmount" value={form.discountAmount} onChange={updateForm} placeholder="0.00" /></label>
          <label className="field-label field-wide">Notes for customer<textarea rows="2" maxLength={2000} name="notes" value={form.notes} onChange={updateForm} placeholder="Optional notes for this invoice" /></label>
        </div>
      </section>
    </div>

    <aside className="quotation-summary">
      <section className="panel summary-card">
        <div className="summary-card-head"><div className="summary-doc-icon"><FileText size={17} /></div><div><span>DOCUMENT TYPE</span><strong>{form.isGst ? "GST Tax Invoice" : "Invoice"}</strong></div><span className="summary-status">ISSUED</span></div>
        <div className="summary-date"><span>Invoice date</span><strong>{new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric" }).format(new Date())}</strong></div>
        <div className="summary-divider" />
        <div className="summary-amount-row"><span>{getSubtotalLabel(preview?.items, form.isGst)}</span><strong>{preview ? amount(preview.subtotal) : previewLoading ? "Calculating…" : "—"}</strong></div>
        {Number(form.discountAmount) > 0 && <div className="summary-amount-row discount-row"><span>Discount</span><strong>− {amount(form.discountAmount)}</strong></div>}
        {form.isGst && preview && <><div className="summary-amount-row"><span>Taxable amount</span><strong>{amount(preview.taxableAmount)}</strong></div>{Number(preview.cgst) > 0 && <div className="summary-amount-row"><span>CGST</span><strong>{amount(preview.cgst)}</strong></div>}{Number(preview.sgst) > 0 && <div className="summary-amount-row"><span>SGST</span><strong>{amount(preview.sgst)}</strong></div>}{Number(preview.igst) > 0 && <div className="summary-amount-row"><span>IGST</span><strong>{amount(preview.igst)}</strong></div>}</>}
        <div className="summary-total"><span>Invoice total</span><strong>{previewLoading ? <span className="summary-calculating"><LoaderCircle className="spin" size={16} /> Calculating…</span> : preview ? amount(preview.grandTotal) : "—"}</strong><small>{form.isGst ? "GST breakdown by configured rates" : "No GST calculated"}</small></div>
        {formError && <div className="summary-error" role="alert">{formError}</div>}
        <button className="button button-primary save-quotation" type="submit" disabled={!canCreate}>{saving ? <><LoaderCircle className="spin" size={16} /> Issuing…</> : <>Issue invoice <ArrowRight size={16} /></>}</button>
        {!canCreate && !saving && <p className="quote-save-hint">{form.customerName.trim().length < 2 ? "Enter the customer name to continue." : selectedLines.length === 0 ? "Choose at least one material to continue." : previewError ? "Fix the calculation issue above before issuing." : "Waiting for the invoice total to calculate…"}</p>}
        <Link className="summary-back-link" href="/invoices"><ArrowLeft size={14} /> Back to invoice history</Link>
        <div className="summary-security"><ShieldCheck size={14} /> Issued invoices are saved as records</div>
      </section>
    </aside>
    <div className="quotation-mobile-bar"><div><span>INVOICE TOTAL</span><strong>{previewLoading ? "Calculating…" : preview ? amount(preview.grandTotal) : "—"}</strong></div><button type="submit" className="button button-primary" disabled={!canCreate}>{saving ? "Issuing…" : <>Issue invoice <ArrowRight size={15} /></>}</button></div>
  </form>;
}
