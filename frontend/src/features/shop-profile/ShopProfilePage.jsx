import { useEffect, useState } from "react";
import { Check, ImagePlus, Save, ShieldCheck, Store, X } from "lucide-react";
import http from "../../shared/api/httpClient";

const initial = {
  shopName: "", ownerName: "", address: "", mobile: "", alternateMobile: "", email: "",
  gstRegistered: false, gstin: "", state: "", stateCode: "", panNumber: "", upiId: "",
  terms: "", invoiceFooter: "", logoUrl: "", bankDetails: {},
};

export default function ShopProfilePage() {
  const [form, setForm] = useState(initial);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [logoFile, setLogoFile] = useState(null);
  const [logoPreview, setLogoPreview] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([http.get("/shop"), http.get("/shop/logo", { responseType: "blob" }).catch(() => null)])
      .then(([{ data }, logoResponse]) => {
        if (!active) return;
        setForm((current) => ({ ...current, ...data.shop }));
        if (logoResponse?.data.size) setLogoPreview(URL.createObjectURL(logoResponse.data));
      })
      .catch((requestError) => setError(requestError.response?.data?.message || "Could not load shop details."))
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  useEffect(() => () => {
    if (logoPreview.startsWith("blob:")) URL.revokeObjectURL(logoPreview);
  }, [logoPreview]);

  const update = (event) => {
    const { name, value, checked, type } = event.target;
    setForm((current) => ({ ...current, [name]: type === "checkbox" ? checked : name === "gstin" ? value.toUpperCase() : value }));
  };
  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const { data } = await http.patch("/shop", form);
      if (logoFile) {
        const upload = new FormData();
        upload.append("logo", logoFile);
        const logoResponse = await http.post("/shop/logo", upload, { headers: { "Content-Type": "multipart/form-data" } });
        setForm((current) => ({ ...current, ...data.shop, logoUrl: logoResponse.data.logoUrl }));
        setLogoFile(null);
      } else {
        setForm((current) => ({ ...current, ...data.shop }));
      }
      setNotice("Shop details saved. Your profile will appear on new documents.");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not save your shop details.");
    } finally { setSaving(false); }
  };
  const selectLogo = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setError("");
    if (!["image/png", "image/jpeg"].includes(file.type) || file.size > 2 * 1024 * 1024) {
      setError("Choose a PNG or JPEG logo no larger than 2 MB.");
      event.target.value = "";
      return;
    }
    setLogoFile(file);
    setLogoPreview(URL.createObjectURL(file));
  };

  if (loading) return <div className="panel table-state"><span className="spinner" /> Loading shop profile…</div>;
  return <div className="feature-stack">
    {error && <div className="inline-error" role="alert">{error}</div>}
    {notice && <div className="success-note" role="status"><Check size={15} /> {notice}</div>}
    <form className="panel profile-form" onSubmit={save}>
      <div className="profile-section-heading"><div className="profile-section-icon"><Store size={18} /></div><div><h2>Business details</h2><p>Your shop identity and contact information.</p></div></div>
      <div className="logo-upload-row"><div className="logo-preview">{logoPreview ? <img src={logoPreview} alt="Shop logo preview" /> : <Store size={20} />}</div><div className="logo-upload-copy"><strong>Shop logo</strong><span>Printed in document headers. PNG/JPEG, maximum 2 MB.</span><label className="button button-quiet logo-select-button"><ImagePlus size={14} />{logoFile ? "Choose another logo" : "Choose logo"}<input type="file" accept="image/png,image/jpeg" onChange={selectLogo} /></label></div>{logoFile && <button type="button" className="icon-btn logo-clear" aria-label="Remove selected logo" onClick={() => { setLogoFile(null); setLogoPreview(""); }}><X size={15} /></button>}</div>
      <div className="form-grid"><label className="field-label">Shop name *<input required name="shopName" maxLength={160} value={form.shopName || ""} onChange={update} /></label><label className="field-label">Owner name *<input required name="ownerName" maxLength={120} value={form.ownerName || ""} onChange={update} /></label><label className="field-label form-span-2">Shop address<textarea name="address" maxLength={2000} value={form.address || ""} onChange={update} rows="3" placeholder="Street, area, city and postal code" /></label><label className="field-label">Mobile number<input name="mobile" maxLength={20} value={form.mobile || ""} onChange={update} placeholder="+91" /></label><label className="field-label">Alternate mobile<input name="alternateMobile" maxLength={20} value={form.alternateMobile || ""} onChange={update} /></label><label className="field-label form-span-2">Email address<input name="email" type="email" maxLength={254} value={form.email || ""} onChange={update} /></label></div>
      <div className="profile-section-heading profile-section-secondary"><div className="profile-section-icon profile-tax-icon"><ShieldCheck size={18} /></div><div><h2>Tax details</h2><p>Set only the details confirmed for your registered business.</p></div></div>
      <label className="gst-switch"><input name="gstRegistered" type="checkbox" checked={Boolean(form.gstRegistered)} onChange={update} /><span className="switch-visual" /><span><strong>GST registered</strong><small>GST document options require a registered shop and configured tax details.</small></span></label>
      {form.gstRegistered && <div className="form-grid tax-fields"><label className="field-label">GSTIN *<input required name="gstin" pattern="\d{2}[A-Z]{5}\d{4}[A-Z][A-Z0-9]Z[A-Z0-9]" title="Enter a valid 15-character GSTIN." maxLength={15} value={form.gstin || ""} onChange={update} placeholder="Enter your registered GSTIN" /></label><label className="field-label">State *<input required name="state" maxLength={100} value={form.state || ""} onChange={update} placeholder="Your registered state" /></label><label className="field-label">State code *<input required name="stateCode" inputMode="numeric" pattern="\d{2}" title="Enter the two-digit state code from your GSTIN." maxLength={2} value={form.stateCode || ""} onChange={update} placeholder="2-digit GSTIN prefix" /></label><label className="field-label">PAN (optional)<input name="panNumber" maxLength={10} value={form.panNumber || ""} onChange={update} /></label></div>}
      <div className="profile-section-heading profile-section-secondary"><div className="profile-section-icon profile-note-icon"><Save size={17} /></div><div><h2>Document preferences</h2><p>These details can be shown on your business documents.</p></div></div>
      <div className="form-grid"><label className="field-label">UPI ID (optional)<input name="upiId" maxLength={100} value={form.upiId || ""} onChange={update} placeholder="name@bank" /></label><label className="field-label">Invoice footer (optional)<input name="invoiceFooter" maxLength={1000} value={form.invoiceFooter || ""} onChange={update} placeholder="A short message for customers" /></label><label className="field-label form-span-2">Terms and conditions<textarea name="terms" maxLength={4000} value={form.terms || ""} onChange={update} rows="3" placeholder="Your standard customer terms" /></label></div>
      <div className="profile-section-heading profile-section-secondary"><div className="profile-section-icon profile-bank-icon"><Store size={17} /></div><div><h2>Bank details (optional)</h2><p>Include payment details on your document footer.</p></div></div>
      <div className="form-grid"><label className="field-label">Account holder<input value={form.bankDetails?.accountName || ""} onChange={(event) => setForm((current) => ({ ...current, bankDetails: { ...current.bankDetails, accountName: event.target.value } }))} placeholder="Optional" /></label><label className="field-label">Bank name<input value={form.bankDetails?.bankName || ""} onChange={(event) => setForm((current) => ({ ...current, bankDetails: { ...current.bankDetails, bankName: event.target.value } }))} placeholder="Optional" /></label><label className="field-label">Account number<input value={form.bankDetails?.accountNumber || ""} onChange={(event) => setForm((current) => ({ ...current, bankDetails: { ...current.bankDetails, accountNumber: event.target.value } }))} placeholder="Optional" /></label><label className="field-label">IFSC code<input value={form.bankDetails?.ifsc || ""} onChange={(event) => setForm((current) => ({ ...current, bankDetails: { ...current.bankDetails, ifsc: event.target.value } }))} placeholder="Optional" /></label></div>
      <div className="profile-save-row"><span><ShieldCheck size={14} /> Your profile is scoped to this shop.</span><button className="button button-primary" disabled={saving}>{saving ? "Saving…" : "Save shop profile"} <Check size={15} /></button></div>
    </form>
  </div>;
}
