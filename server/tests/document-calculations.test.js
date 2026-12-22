const test = require("node:test");
const assert = require("node:assert/strict");
const calculateQuotation = require("../src/services/document-calculations/calculateQuotation");
const { QuotationValidationError } = calculateQuotation;

const shop = { gstRegistered: true, gstin: "27ABCDE1234F1Z5", stateCode: "27" };
function material(overrides = {}) {
  return {
    id: "material-1",
    name: "Borewell cable",
    specification: {},
    hsnCode: "8544",
    gstRate: "18.00",
    sellingPrice: "100.00",
    priceIncludesGst: false,
    Unit: { name: "Meter" },
    ...overrides,
  };
}

test("calculates a single-line intra-state quotation with a proportional discount", () => {
  const result = calculateQuotation({
    shop,
    items: [{ material: material(), quantity: 2 }],
    isGst: true,
    discountAmount: "10.00",
    placeOfSupplyStateCode: "27",
  });

  assert.equal(result.subtotal, "200.00");
  assert.equal(result.taxableAmount, "190.00");
  assert.equal(result.cgst, "17.10");
  assert.equal(result.sgst, "17.10");
  assert.equal(result.igst, "0.00");
  assert.equal(result.grandTotal, "224.20");
  assert.equal(result.items[0].discountAllocated, "10.00");
});

test("uses the same configured GST calculation for direct invoices", () => {
  const result = calculateQuotation({
    shop,
    items: [{ material: material(), quantity: 2 }],
    isGst: true,
    discountAmount: "0",
    placeOfSupplyStateCode: "29",
    documentType: "invoice",
  });

  assert.equal(result.igst, "36.00");
  assert.equal(result.cgst, "0.00");
  assert.equal(result.grandTotal, "236.00");
});

test("uses invoice-specific GST setup guidance", () => {
  assert.throws(() => calculateQuotation({
    shop: { ...shop, gstRegistered: false },
    items: [{ material: material(), quantity: 1 }],
    isGst: true,
    discountAmount: 0,
    placeOfSupplyStateCode: "27",
    documentType: "invoice",
  }), /GST invoice/);
});

test("requires configured HSN and GST rates for GST invoice items", () => {
  assert.throws(() => calculateQuotation({
    shop,
    items: [{ material: material({ hsnCode: null }), quantity: 3 }],
    isGst: true,
    discountAmount: 0,
    placeOfSupplyStateCode: "27",
    documentType: "invoice",
  }), /before adding it to this GST invoice/);
});

test("handles mixed GST rates and GST-inclusive pricing for an inter-state quote", () => {
  const result = calculateQuotation({
    shop,
    items: [
      { material: material({ sellingPrice: "118.00", priceIncludesGst: true }), quantity: 1 },
      { material: material({ id: "material-2", name: "Pipe", sellingPrice: "100.00", gstRate: "5.00" }), quantity: 1 },
    ],
    isGst: true,
    discountAmount: "0",
    placeOfSupplyStateCode: "29",
  });

  assert.equal(result.subtotal, "218.00");
  assert.equal(result.taxableAmount, "200.00");
  assert.equal(result.igst, "23.00");
  assert.equal(result.cgst, "0.00");
  assert.equal(result.sgst, "0.00");
  assert.equal(result.grandTotal, "223.00");
  assert.equal(result.items[0].taxableAmount, "100.00");
  assert.equal(result.items[0].lineTotal, "118.00");
});

test("rejects GST quotations when owner-configured HSN details are missing", () => {
  assert.throws(() => calculateQuotation({
    shop,
    items: [{ material: material({ hsnCode: null }), quantity: 1 }],
    isGst: true,
    discountAmount: 0,
    placeOfSupplyStateCode: "27",
  }), QuotationValidationError);
});

test("rejects discounts greater than the material subtotal", () => {
  assert.throws(() => calculateQuotation({
    shop,
    items: [{ material: material(), quantity: 1 }],
    isGst: false,
    discountAmount: "100.01",
  }), /Discount cannot be greater/);
});

test("allocates rounded discounts without over-discounting small lines", () => {
  const items = Array.from({ length: 100 }, (_, index) => ({
    material: material({ id: `material-${index}`, sellingPrice: "0.01" }),
    quantity: 1,
  }));
  const result = calculateQuotation({
    shop,
    items,
    isGst: false,
    discountAmount: "0.50",
  });

  assert.equal(result.items.reduce((total, item) => total + Number(item.discountAllocated), 0).toFixed(2), "0.50");
  assert.ok(result.items.every((item) => Number(item.discountAllocated) >= 0));
  assert.equal(result.grandTotal, "0.50");
});

test("keeps a zero-priced non-GST line at zero without producing invalid totals", () => {
  const result = calculateQuotation({
    shop,
    items: [{ material: material({ sellingPrice: "0.00" }), quantity: 1 }],
    isGst: false,
    discountAmount: "0",
  });

  assert.equal(result.subtotal, "0.00");
  assert.equal(result.grandTotal, "0.00");
  assert.equal(result.items[0].discountAllocated, "0.00");
});

test("adds GST on top of 10000 when priceIncludesGst is false or overridden per line", () => {
  const exclusive = calculateQuotation({
    shop,
    items: [{ material: material({ sellingPrice: "10000.00", gstRate: "18.00", priceIncludesGst: false }), quantity: 1 }],
    isGst: true,
    discountAmount: "0",
    placeOfSupplyStateCode: "27",
  });
  assert.equal(exclusive.taxableAmount, "10000.00");
  assert.equal(exclusive.cgst, "900.00");
  assert.equal(exclusive.sgst, "900.00");
  assert.equal(exclusive.totalGst, "1800.00");
  assert.equal(exclusive.grandTotal, "11800.00");

  const overridden = calculateQuotation({
    shop,
    items: [{
      material: material({ sellingPrice: "10000.00", gstRate: "18.00", priceIncludesGst: true }),
      quantity: 1,
      priceIncludesGst: false,
    }],
    isGst: true,
    discountAmount: "0",
    placeOfSupplyStateCode: "27",
  });
  assert.equal(overridden.taxableAmount, "10000.00");
  assert.equal(overridden.totalGst, "1800.00");
  assert.equal(overridden.grandTotal, "11800.00");
  assert.equal(overridden.items[0].priceIncludesGst, false);
});
