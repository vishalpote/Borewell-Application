const Decimal = require("decimal.js");

Decimal.set({ precision: 28, rounding: Decimal.ROUND_HALF_UP });

class QuotationValidationError extends Error {}

const money = (value) => new Decimal(value || 0).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
const fixed = (value) => money(value).toFixed(2);

function calculateQuotation({
  shop, items, isGst, discountAmount, placeOfSupplyStateCode, documentType = "quotation",
}) {
  const documentLabel = documentType.toLowerCase();
  if (!items.length) throw new QuotationValidationError(`Add at least one material to the ${documentLabel}.`);
  if (isGst) {
    if (!shop.gstRegistered || !shop.gstin) {
      throw new QuotationValidationError(`Enable GST and add the shop GSTIN in Shop Profile before creating a GST ${documentLabel}.`);
    }
    if (!/^\d{2}$/.test(String(shop.stateCode || ""))) {
      throw new QuotationValidationError(`Add the shop's two-digit state code in Shop Profile before creating a GST ${documentLabel}.`);
    }
    if (!/^\d{2}$/.test(String(placeOfSupplyStateCode || ""))) {
      throw new QuotationValidationError(`Enter the two-digit place-of-supply state code for a GST ${documentLabel}.`);
    }
    const missingTaxDetails = items.find(({ material }) => material.gstRate === null || material.gstRate === undefined || !material.hsnCode);
    if (missingTaxDetails) {
      throw new QuotationValidationError(`Set a GST rate and HSN code for "${missingTaxDetails.material.name}" before adding it to this GST ${documentLabel}.`);
    }
  }

  const lines = items.map(({ material, quantity, priceIncludesGst }) => {
    const qty = new Decimal(quantity);
    if (!qty.isFinite() || qty.lte(0)) throw new QuotationValidationError("Every material quantity must be greater than zero.");
    const unitPrice = new Decimal(material.sellingPrice);
    const lineSubtotal = money(qty.times(unitPrice));
    return {
      material,
      priceIncludesGst: priceIncludesGst !== undefined ? Boolean(priceIncludesGst) : Boolean(material.priceIncludesGst),
      quantity: qty,
      unitPrice,
      lineSubtotal,
      discountAllocated: new Decimal(0),
    };
  });

  const subtotal = lines.reduce((total, line) => total.plus(line.lineSubtotal), new Decimal(0));
  const discount = money(discountAmount);
  if (!discount.isFinite() || discount.isNegative()) throw new QuotationValidationError("Discount cannot be negative.");
  if (discount.gt(subtotal)) throw new QuotationValidationError(`Discount cannot be greater than the material subtotal for this ${documentLabel}.`);
  if (subtotal.isZero() && discount.gt(0)) throw new QuotationValidationError(`A discount cannot be applied to a zero-value ${documentLabel}.`);

  if (discount.gt(0)) {
    let discountRemaining = discount;
    const discountShares = lines.map((line, index) => {
      const exactShare = discount.times(line.lineSubtotal).dividedBy(subtotal);
      line.discountAllocated = Decimal.min(
        exactShare.toDecimalPlaces(2, Decimal.ROUND_DOWN),
        line.lineSubtotal,
      );
      discountRemaining = discountRemaining.minus(line.discountAllocated);
      return { line, index, fraction: exactShare.minus(exactShare.toDecimalPlaces(2, Decimal.ROUND_DOWN)) };
    });
    discountShares.sort((left, right) => right.fraction.comparedTo(left.fraction) || left.index - right.index);
    for (const { line } of discountShares) {
      if (discountRemaining.isZero()) break;
      const available = line.lineSubtotal.minus(line.discountAllocated);
      const extra = Decimal.min(available, discountRemaining);
      line.discountAllocated = line.discountAllocated.plus(extra);
      discountRemaining = discountRemaining.minus(extra);
    }
  }

  const rateGroups = new Map();
  for (const line of lines) {
    const { material } = line;
    const rate = isGst ? new Decimal(material.gstRate) : new Decimal(0);
    const afterDiscount = line.lineSubtotal.minus(line.discountAllocated);
    let taxableAmount = afterDiscount;
    let gstAmount = new Decimal(0);

    if (isGst) {
      if (line.priceIncludesGst && rate.gt(0)) {
        taxableAmount = money(afterDiscount.dividedBy(new Decimal(1).plus(rate.dividedBy(100))));
        gstAmount = afterDiscount.minus(taxableAmount);
      } else {
        gstAmount = money(taxableAmount.times(rate).dividedBy(100));
      }
    }

    line.taxableAmount = money(taxableAmount);
    line.gstAmount = money(gstAmount);
    line.lineTotal = line.priceIncludesGst && isGst
      ? money(afterDiscount)
      : money(line.taxableAmount.plus(line.gstAmount));

    if (isGst) {
      const rateKey = rate.toFixed(2);
      const group = rateGroups.get(rateKey) || { rate, taxableAmount: new Decimal(0), gstAmount: new Decimal(0) };
      group.taxableAmount = group.taxableAmount.plus(line.taxableAmount);
      group.gstAmount = group.gstAmount.plus(line.gstAmount);
      rateGroups.set(rateKey, group);
    }
  }

  const intraState = isGst && String(shop.stateCode || "").trim() === String(placeOfSupplyStateCode || "").trim();
  let cgst = new Decimal(0);
  let sgst = new Decimal(0);
  let igst = new Decimal(0);
  const taxBreakdown = {};

  for (const [rate, group] of rateGroups) {
    const tax = money(group.gstAmount);
    const splitCgst = intraState ? money(tax.dividedBy(2)) : new Decimal(0);
    const splitSgst = intraState ? tax.minus(splitCgst) : new Decimal(0);
    const splitIgst = intraState ? new Decimal(0) : tax;
    cgst = cgst.plus(splitCgst);
    sgst = sgst.plus(splitSgst);
    igst = igst.plus(splitIgst);
    taxBreakdown[rate] = {
      taxableAmount: fixed(group.taxableAmount),
      cgst: fixed(splitCgst),
      sgst: fixed(splitSgst),
      igst: fixed(splitIgst),
    };
  }

  const taxableAmount = money(lines.reduce((total, line) => total.plus(line.taxableAmount), new Decimal(0)));
  const totalGst = money(cgst.plus(sgst).plus(igst));
  const grandTotal = money(lines.reduce((total, line) => total.plus(line.lineTotal), new Decimal(0)));

  return {
    subtotal: fixed(subtotal),
    discountAmount: fixed(discount),
    taxableAmount: fixed(taxableAmount),
    totalGst: fixed(totalGst),
    cgst: fixed(cgst),
    sgst: fixed(sgst),
    igst: fixed(igst),
    grandTotal: fixed(grandTotal),
    taxBreakdown,
    items: lines.map((line, index) => ({
      lineNumber: index + 1,
      materialId: line.material.id,
      materialName: line.material.name,
      specification: line.material.specification || {},
      hsnCode: line.material.hsnCode,
      unitName: line.material.Unit.name,
      quantity: line.quantity.toFixed(3),
      unitPrice: fixed(line.unitPrice),
      gstRate: line.material.gstRate,
      priceIncludesGst: line.priceIncludesGst,
      lineSubtotal: fixed(line.lineSubtotal),
      discountAllocated: fixed(line.discountAllocated),
      taxableAmount: fixed(line.taxableAmount),
      gstAmount: fixed(line.gstAmount),
      lineTotal: fixed(line.lineTotal),
    })),
  };
}

module.exports = calculateQuotation;
module.exports.QuotationValidationError = QuotationValidationError;
