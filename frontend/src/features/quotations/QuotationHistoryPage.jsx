import { useEffect, useState } from "react";
import { Download, Eye, FilePlus2, FileText, LoaderCircle, Search, ShieldCheck, X } from "lucide-react";
import { Link } from "wouter";
import http from "../../shared/api/httpClient";
import { getSubtotalLabel } from "../../shared/utils/documentAmounts";

const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2 });
const displayDate = (date) => new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(`${date}T00:00:00`));

export default function QuotationHistoryPage() {
  const [quotations, setQuotations] = useState([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null);
  const [downloading, setDownloading] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setLoading(true);
      http.get("/quotations", { params: { search: query || undefined } })
        .then(({ data }) => {
          setQuotations(data.quotations);
          setError("");
        })
        .catch((requestError) => setError(requestError.response?.data?.message || "Could not load quotation history."))
        .finally(() => setLoading(false));
    }, 180);
    return () => window.clearTimeout(timer);
  }, [query]);

  const showQuotation = async (id) => {
    try {
      const { data } = await http.get(`/quotations/${id}`);
      setSelected(data.quotation);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not open this quotation.");
    }
  };
  const closeModal = () => setSelected(null);
  const downloadPdf = async (quotation) => {
    setDownloading(quotation.id);
    setError("");
    try {
      const { data } = await http.get(`/quotations/${quotation.id}/pdf`, {
        params: { download: 1 },
        responseType: "blob",
      });
      const url = URL.createObjectURL(data);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `Quotation-${quotation.quotationNumber}.pdf`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not download this quotation.");
    } finally { setDownloading(""); }
  };

  return <div className="feature-stack">
    {error && <div className="inline-error" role="alert"><span>{error}</span><button className="icon-btn" onClick={() => setError("")} aria-label="Dismiss"><X size={15} /></button></div>}
    <section className="feature-metrics"><div className="feature-metric"><span className="metric-dot metric-dot-green" /><div><strong>{loading ? "—" : quotations.length} quotations</strong><span>Saved in this shop</span></div></div><div className="feature-metric"><span className="metric-dot metric-dot-blue" /><div><strong>Drafts stay editable later</strong><span>Numbers are unique to your shop</span></div></div></section>
    <section className="panel feature-panel">
      <div className="toolbar"><div className="toolbar-search"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search quotation number or customer…" /></div><div className="toolbar-actions"><span className="history-count">{quotations.length} {quotations.length === 1 ? "record" : "records"}</span><Link className="button button-primary" href="/quotations/new"><FilePlus2 size={16} /> New quotation</Link></div></div>
      {loading ? <div className="table-state"><span className="spinner" /> Loading quotation history…</div> : quotations.length === 0 ? <div className="empty-state empty-large"><div className="empty-icon"><FileText size={22} /></div><strong>{query ? "No quotations match your search" : "Your first quotation starts here"}</strong><span>{query ? "Try searching by a different quotation number or customer name." : "Choose a material, add customer details and save your first quotation draft."}</span>{!query && <Link className="button button-primary button-small" href="/quotations/new"><FilePlus2 size={15} /> Create a quotation</Link>}</div> : <div className="table-scroll"><table className="data-table quotation-history-table responsive-cards"><thead><tr><th>QUOTATION</th><th>DATE</th><th>CUSTOMER</th><th>TAX TYPE</th><th>TOTAL</th><th>STATUS</th><th>ACTIONS</th></tr></thead><tbody>{quotations.map((quotation) => <tr key={quotation.id}><td data-label="Quotation"><button className="document-link" onClick={() => showQuotation(quotation.id)}><span className="document-icon"><FileText size={15} /></span><strong>{quotation.quotationNumber}</strong></button></td><td data-label="Date">{displayDate(quotation.quotationDate)}</td><td data-label="Customer"><strong className="table-primary-text">{quotation.customerName}</strong></td><td data-label="Tax Type"><span className={`tax-chip ${quotation.isGst ? "tax-chip-gst" : ""}`}>{quotation.isGst ? "GST quotation" : "Non-GST"}</span></td><td data-label="Total" className="price-cell">{money.format(Number(quotation.grandTotal))}</td><td data-label="Status"><span className="status-pill status-draft"><i />Draft</span></td><td data-label="Actions"><div className="quotation-row-actions"><button className="icon-btn" aria-label={`View ${quotation.quotationNumber}`} onClick={() => showQuotation(quotation.id)}><Eye size={16} /></button><button className="icon-btn" disabled={downloading === quotation.id} aria-label={`Download PDF for ${quotation.quotationNumber}`} onClick={() => downloadPdf(quotation)}>{downloading === quotation.id ? <LoaderCircle className="spin" size={15} /> : <Download size={15} />}</button></div></td></tr>)}</tbody></table></div>}
      <div className="panel-foot"><span>Quotation totals and product details are saved as snapshots.</span><span>{quotations.length} visible <span className="foot-separator">·</span> Shop-only access</span></div>
    </section>
    {selected && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closeModal(); }}><section className="modal-card quotation-detail-modal" role="dialog" aria-modal="true" aria-labelledby="quotation-detail-title">
      <div className="modal-heading"><div><span className="section-kicker">SAVED QUOTATION · {selected.status.toUpperCase()}</span><h2 id="quotation-detail-title">{selected.quotationNumber}</h2><p>{selected.customerName} <span className="detail-dot">·</span> {displayDate(selected.quotationDate)}</p></div><button className="icon-btn" onClick={closeModal} aria-label="Close"><X size={19} /></button></div>
      <div className="detail-shop">
        <strong>{selected.shopSnapshot?.shopName}</strong>
        <span>{selected.shopSnapshot?.address || "Shop address not configured"}{selected.shopSnapshot?.mobile ? ` · ${selected.shopSnapshot.mobile}` : ""}</span>
        <span>{selected.isGst ? `GSTIN ${selected.shopSnapshot?.gstin || "—"}` : "Non-GST quotation"}</span>
      </div>
      <div className="detail-shop">
        <strong>Prepared for: {selected.customerName}</strong>
        {(selected.customerMobile || selected.customerAddress) && <span>{[selected.customerMobile && `Ph: ${selected.customerMobile}`, selected.customerAddress].filter(Boolean).join(" · ")}</span>}
        {selected.isGst && <span>Customer GSTIN: {selected.customerGstin || "Not provided"}{selected.placeOfSupply ? ` · Place of supply: ${selected.placeOfSupply}${selected.placeOfSupplyStateCode ? ` (${selected.placeOfSupplyStateCode})` : ""}` : ""}</span>}
      </div>
      <div className="table-scroll"><table className="data-table detail-items-table"><thead><tr><th>ITEM</th><th>HSN</th><th>UNIT</th><th>QTY</th><th>RATE</th>{selected.isGst && <th>GST</th>}<th>AMOUNT</th></tr></thead><tbody>{(selected.items || []).map((item) => <tr key={item.id}><td><strong className="table-primary-text">{item.materialName}</strong></td><td>{item.hsnCode || "—"}</td><td>{item.unitName}</td><td>{Number(item.quantity)}</td><td>{money.format(Number(item.unitPrice))}</td>{selected.isGst && <td>{Number(item.gstRate || 0)}% ({money.format(Number(item.gstAmount || 0))})</td>}<td className="price-cell">{money.format(Number(selected.isGst ? (item.lineTotal ?? item.lineSubtotal) : item.lineSubtotal))}</td></tr>)}</tbody></table></div>
      <div className="detail-totals"><div><span>{getSubtotalLabel(selected.items, selected.isGst)}</span><strong>{money.format(Number(selected.subtotal))}</strong></div>{Number(selected.discountAmount) > 0 && <div><span>Discount</span><strong>− {money.format(Number(selected.discountAmount))}</strong></div>}{selected.isGst && <><div><span>Taxable amount</span><strong>{money.format(Number(selected.taxableAmount))}</strong></div>{Number(selected.cgst) > 0 && <div><span>CGST</span><strong>{money.format(Number(selected.cgst))}</strong></div>}{Number(selected.sgst) > 0 && <div><span>SGST</span><strong>{money.format(Number(selected.sgst))}</strong></div>}{Number(selected.igst) > 0 && <div><span>IGST</span><strong>{money.format(Number(selected.igst))}</strong></div>}</>}<div className="detail-grand-total"><span>Grand total</span><strong>{money.format(Number(selected.grandTotal))}</strong></div></div>
      {selected.notes && <div className="detail-notes"><strong>Notes</strong><p>{selected.notes}</p></div>}
      <div className="quotation-detail-footer"><div className="quote-info"><ShieldCheck size={15} /> This saved document is a quotation, not a tax invoice.</div><button className="button button-primary" disabled={downloading === selected.id} onClick={() => downloadPdf(selected)}>{downloading === selected.id ? <LoaderCircle className="spin" size={15} /> : <Download size={15} />} Download PDF</button></div>
    </section></div>}
  </div>;
}
