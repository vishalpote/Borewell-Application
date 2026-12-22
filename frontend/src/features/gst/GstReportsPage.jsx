import { useEffect, useState } from "react";
import { Download, FileText, ShieldCheck } from "lucide-react";
import { Link } from "wouter";
import http from "../../shared/api/httpClient";

const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2 });
const localDate = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const today = localDate(new Date());
const currentMonth = `${today.slice(0, 8)}01`;
const displayDate = (date) => new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(`${date}T00:00:00`));

function csvCell(value) {
  return `"${String(value ?? "").replace(/"/g, '""')}"`;
}

export default function GstReportsPage() {
  const [draftPeriod, setDraftPeriod] = useState({ from: currentMonth, to: today });
  const [period, setPeriod] = useState({ from: currentMonth, to: today });
  const [report, setReport] = useState(null);
  const [shop, setShop] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      http.get("/gst/summary", { params: period }),
      http.get("/shop"),
    ])
      .then(([reportResponse, shopResponse]) => {
        if (!active) return;
        setReport(reportResponse.data);
        setShop(shopResponse.data.shop);
        setError("");
      })
      .catch((requestError) => {
        if (!active) return;
        setError(requestError.response?.data?.message || "Could not load the GST sales report.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [period]);

  const loadReport = (event) => {
    event.preventDefault();
    setLoading(true);
    setReport(null);
    setError("");
    setPeriod({ ...draftPeriod });
  };
  const exportCsv = () => {
    if (!report?.invoices?.length) return;
    const header = ["Invoice number", "Date", "Customer", "Customer GSTIN", "Place of supply", "Taxable amount", "CGST", "SGST", "IGST", "Total GST", "Invoice total"];
    const rows = report.invoices.map((invoice) => [
      invoice.invoiceNumber,
      invoice.invoiceDate,
      invoice.customerName,
      invoice.customerGstin,
      `${invoice.placeOfSupply || ""} ${invoice.placeOfSupplyStateCode || ""}`.trim(),
      invoice.taxableAmount,
      invoice.cgst,
      invoice.sgst,
      invoice.igst,
      invoice.totalGst,
      invoice.grandTotal,
    ]);
    const content = [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
    const blob = new Blob([`\uFEFF${content}`], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `GST-Sales-Register-${report.period.from}-to-${report.period.to}.csv`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return <div className="feature-stack">
    {error && <div className="inline-error" role="alert">{error}</div>}
    <section className="panel gst-profile-banner">
      <div className="gst-profile-icon"><ShieldCheck size={18} /></div>
      <div><strong>{shop?.gstRegistered ? "GST registration configured" : "GST registration not configured"}</strong><span>{shop?.gstRegistered ? `${shop.gstin || "GSTIN missing"} · ${shop.state || "State missing"}${shop.stateCode ? ` (${shop.stateCode})` : ""}` : "Set your GSTIN and registered state before issuing GST invoices."}</span></div>
      <Link className="button button-quiet" href="/shop">Manage tax profile</Link>
    </section>

    <section className="panel gst-report-panel">
      <form className="gst-report-toolbar" onSubmit={loadReport}>
        <div><span className="section-kicker">OUTPUT TAX REPORT</span><h2>GST sales register</h2><p>GST collected on issued invoices. This report does not file GST returns.</p></div>
        <div className="gst-period-fields">
          <label className="field-label">From<input type="date" required value={draftPeriod.from} max={draftPeriod.to || today} onChange={(event) => setDraftPeriod((current) => ({ ...current, from: event.target.value }))} /></label>
          <label className="field-label">To<input type="date" required value={draftPeriod.to} min={draftPeriod.from} max={today} onChange={(event) => setDraftPeriod((current) => ({ ...current, to: event.target.value }))} /></label>
          <button className="button button-primary" disabled={loading || !draftPeriod.from || !draftPeriod.to}>View report</button>
        </div>
      </form>

      {loading ? <div className="table-state"><span className="spinner" /> Calculating GST totals…</div> : report && <>
        <div className="gst-report-grid">
          <div className="gst-report-metric"><span>GST invoices</span><strong>{report.totals.invoiceCount}</strong></div>
          <div className="gst-report-metric"><span>Taxable value</span><strong>{money.format(Number(report.totals.taxableAmount))}</strong></div>
          <div className="gst-report-metric gst-report-highlight"><span>Output GST collected</span><strong>{money.format(Number(report.totals.totalGst))}</strong></div>
          <div className="gst-report-metric"><span>Invoice value</span><strong>{money.format(Number(report.totals.grandTotal))}</strong></div>
        </div>

        <div className="gst-tax-splits">
          <div><span>CGST</span><strong>{money.format(Number(report.totals.cgst))}</strong></div>
          <div><span>SGST</span><strong>{money.format(Number(report.totals.sgst))}</strong></div>
          <div><span>IGST</span><strong>{money.format(Number(report.totals.igst))}</strong></div>
          <div><span>Period</span><strong>{displayDate(report.period.from)} – {displayDate(report.period.to)}</strong></div>
        </div>

        <div className="gst-subsection-heading"><div><h3>Rate-wise tax summary</h3><span>Grouped from issued invoice tax snapshots</span></div></div>
        {report.rates.length ? <div className="table-scroll"><table className="data-table responsive-cards"><thead><tr><th>GST RATE</th><th>TAXABLE VALUE</th><th>CGST</th><th>SGST</th><th>IGST</th></tr></thead><tbody>{report.rates.map((rate) => <tr key={rate.gstRate}><td data-label="GST Rate"><span className="tax-chip tax-chip-gst">{rate.gstRate}%</span></td><td data-label="Taxable Value" className="price-cell">{money.format(Number(rate.taxableAmount))}</td><td data-label="CGST">{money.format(Number(rate.cgst))}</td><td data-label="SGST">{money.format(Number(rate.sgst))}</td><td data-label="IGST">{money.format(Number(rate.igst))}</td></tr>)}</tbody></table></div> : <div className="gst-empty-state">No GST-rated invoice items in this date range.</div>}

        <div className="gst-subsection-heading gst-register-heading"><div><h3>Issued GST invoices</h3><span>{report.invoices.length} shown · totals include the full date range</span></div><button type="button" className="button button-quiet" disabled={!report.invoices.length} onClick={exportCsv}><Download size={15} /> Export visible CSV</button></div>
        {Number(report.totals.invoiceCount) > report.invoiceListLimit && <p className="gst-report-note">Showing the latest {report.invoiceListLimit} invoices. Summary totals include all matching invoices.</p>}
        {report.invoices.length ? <div className="table-scroll"><table className="data-table responsive-cards"><thead><tr><th>INVOICE</th><th>DATE</th><th>CUSTOMER</th><th>PLACE OF SUPPLY</th><th>TAXABLE</th><th>GST</th><th>TOTAL</th></tr></thead><tbody>{report.invoices.map((invoice) => <tr key={invoice.id}><td data-label="Invoice"><span className="document-link"><span className="document-icon"><FileText size={14} /></span><strong>{invoice.invoiceNumber}</strong></span></td><td data-label="Date">{displayDate(invoice.invoiceDate)}</td><td data-label="Customer"><div><strong className="table-primary-text">{invoice.customerName}</strong>{invoice.customerGstin && <small className="gst-customer-id">{invoice.customerGstin}</small>}</div></td><td data-label="Place of Supply">{invoice.placeOfSupply || "—"}{invoice.placeOfSupplyStateCode ? ` (${invoice.placeOfSupplyStateCode})` : ""}</td><td data-label="Taxable" className="price-cell">{money.format(Number(invoice.taxableAmount))}</td><td data-label="GST" className="price-cell">{money.format(Number(invoice.totalGst))}</td><td data-label="Total" className="price-cell">{money.format(Number(invoice.grandTotal))}</td></tr>)}</tbody></table></div> : <div className="gst-empty-state">No GST invoices were issued during this period.</div>}
      </>}
    </section>
  </div>;
}
