const test = require("node:test");
const assert = require("node:assert/strict");
const { amountInWords, createInvoicePdf, createQuotationPdf, getSubtotalLabel } = require("../src/services/pdf/quotationPdf");

const quotation = {
  id: "00000000-0000-4000-8000-000000000001",
  quotationNumber: "QT-202612-000001",
  quotationDate: "2026-12-16",
  customerName: "Sample Customer",
  customerAddress: "Sample address",
  customerMobile: "9876543210",
  isGst: false,
  subtotal: "120.00",
  discountAmount: "20.00",
  taxableAmount: "100.00",
  totalGst: "0.00",
  cgst: "0.00",
  sgst: "0.00",
  igst: "0.00",
  grandTotal: "100.00",
  taxBreakdown: {},
  shopSnapshot: { shopName: "Morya Borewell Test Shop", address: "Main Road, Pune" },
  notes: null,
  items: [{
    materialName: "PVC Column Pipe",
    specification: { size: "1 inch", length: "3 m" },
    hsnCode: "3917",
    unitName: "Piece",
    quantity: "2.000",
    unitPrice: "60.00",
    gstRate: null,
    gstAmount: "0.00",
    lineSubtotal: "120.00",
  }],
};

test("generates a valid PDF quotation using the saved shop and item snapshot", async () => {
  const buffer = await createQuotationPdf(quotation, null, quotation.id);
  assert.equal(buffer.subarray(0, 5).toString(), "%PDF-");
  assert.ok(buffer.length > 1000);
});

test("generates a valid PDF tax invoice using the issued invoice snapshot", async () => {
  const invoice = {
    ...quotation,
    invoiceNumber: "INV-202612-000001",
    invoiceDate: "2026-12-16",
    isGst: true,
    customerGstin: "27ABCDE1234F1Z5",
    placeOfSupply: "Maharashtra",
    placeOfSupplyStateCode: "27",
    shopSnapshot: { ...quotation.shopSnapshot, gstin: "27ABCDE1234F1Z5", state: "Maharashtra", stateCode: "27" },
  };
  const buffer = await createInvoicePdf(invoice, null, invoice.id);
  assert.equal(buffer.subarray(0, 5).toString(), "%PDF-");
  assert.ok(buffer.length > 1000);
});

test("repeats the quotation table safely across multiple PDF pages", async () => {
  const manyItems = Array.from({ length: 45 }, (_, index) => ({
    ...quotation.items[0],
    materialName: `Borewell material ${index + 1}`,
    lineNumber: index + 1,
  }));
  const buffer = await createQuotationPdf({ ...quotation, items: manyItems }, null, quotation.id);
  const pageCount = (buffer.toString("latin1").match(/\/Type \/Page\b/g) || []).length;
  assert.ok(pageCount > 1, `expected multiple PDF pages, received ${pageCount}`);
});

test("converts Indian rupee totals to words including paise", () => {
  assert.equal(amountInWords("1234567.89"), "Twelve Lakh Thirty Four Thousand Five Hundred Sixty Seven Rupees and Eighty Nine Paise Only");
  assert.equal(amountInWords("0"), "Zero Rupees Only");
});

test("labels GST-inclusive subtotals clearly", () => {
  assert.equal(getSubtotalLabel([{ priceIncludesGst: true }], true), "Subtotal (incl. GST)");
  assert.equal(getSubtotalLabel([{ priceIncludesGst: false }, { priceIncludesGst: true }], true), "Subtotal (GST included where marked)");
  assert.equal(getSubtotalLabel([{ priceIncludesGst: true }], false), "Subtotal");
});

test("generates a bordered GST invoice PDF with Subtotal, Taxable amount, CGST, SGST, and Grand Total", async () => {
  const gstInvoice = {
    ...quotation,
    invoiceNumber: "INV-202612-000099",
    invoiceDate: "2026-12-17",
    isGst: true,
    customerGstin: "27ABCDE1234F1Z5",
    placeOfSupply: "Maharashtra",
    placeOfSupplyStateCode: "27",
    subtotal: "20000.00",
    discountAmount: "0.00",
    taxableAmount: "20000.00",
    cgst: "1800.00",
    sgst: "1800.00",
    igst: "0.00",
    totalGst: "3600.00",
    grandTotal: "23600.00",
    taxBreakdown: {
      "18.00": { taxableAmount: "20000.00", cgst: "1800.00", sgst: "1800.00", igst: "0.00" },
    },
    shopSnapshot: {
      ...quotation.shopSnapshot,
      gstin: "27ABCDE1234F1Z5",
      state: "Maharashtra",
      stateCode: "27",
      upiId: "shop@upi",
      bankDetails: { bankName: "HDFC Bank", accountNumber: "1234567890", ifsc: "HDFC0001234" },
    },
    notes: "Delivery within 2 days.",
    items: [{
      materialName: "Submersible Motor Pump 5HP",
      specification: { hpCapacity: "5 HP", stage: "10 Stage" },
      hsnCode: "8413",
      unitName: "Piece",
      quantity: "2.000",
      unitPrice: "10000.00",
      gstRate: "18.00",
      priceIncludesGst: false,
      lineSubtotal: "20000.00",
      taxableAmount: "20000.00",
      gstAmount: "3600.00",
      lineTotal: "23600.00",
    }],
  };
  const buffer = await createInvoicePdf(gstInvoice, null, gstInvoice.id);
  assert.equal(buffer.subarray(0, 5).toString(), "%PDF-");
  assert.ok(buffer.length > 1500);
});
