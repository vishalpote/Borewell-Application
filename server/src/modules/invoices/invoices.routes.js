const express = require("express");
const { z } = require("zod");
const { Op } = require("sequelize");
const {
  sequelize, Shop, Material, Unit, Invoice, InvoiceItem,
} = require("../../database/models");
const authenticate = require("../../middleware/authenticate");
const calculateQuotation = require("../../services/document-calculations/calculateQuotation");
const { QuotationValidationError } = calculateQuotation;
const { createInvoicePdf } = require("../../services/pdf/quotationPdf");

const router = express.Router();
router.use(authenticate);

const itemSchema = z.object({
  materialId: z.string().uuid(),
  quantity: z.coerce.number().finite().min(0.001).max(999999)
    .refine((value) => Math.abs(value * 1000 - Math.round(value * 1000)) < 1e-8, "Quantity supports up to three decimal places."),
  priceIncludesGst: z.boolean().optional(),
});
const invoiceBaseSchema = z.object({
  customerName: z.string().trim().min(2).max(160),
  customerMobile: z.string().trim().max(20).nullable().optional(),
  customerAddress: z.string().trim().max(2000).nullable().optional(),
  customerGstin: z.preprocess(
    (value) => typeof value === "string" && value.trim() ? value.trim().toUpperCase() : null,
    z.string().regex(/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/, "Enter a valid GSTIN format.").nullable(),
  ).optional(),
  placeOfSupply: z.string().trim().max(100).nullable().optional(),
  placeOfSupplyStateCode: z.string().trim().max(2).nullable().optional(),
  isGst: z.boolean().default(false),
  discountAmount: z.coerce.number().finite().min(0).max(9999999999.99).default(0),
  notes: z.string().trim().max(2000).nullable().optional(),
  items: z.array(itemSchema).min(1, "Add at least one material.").max(100),
});
const validateInvoiceFields = (data, context) => {
  const ids = data.items.map((item) => item.materialId);
  if (new Set(ids).size !== ids.length) {
    context.addIssue({ code: "custom", path: ["items"], message: "Add each material once; change its quantity on the existing row." });
  }
  if (data.isGst && !data.placeOfSupply?.trim()) {
    context.addIssue({ code: "custom", path: ["placeOfSupply"], message: "Enter the place of supply for a GST invoice." });
  }
};
const invoiceFieldsSchema = invoiceBaseSchema.superRefine(validateInvoiceFields);
const invoicePreviewSchema = invoiceBaseSchema.extend({
  customerName: z.string().trim().min(2).max(160).optional(),
}).superRefine(validateInvoiceFields);

function validate(schema) {
  return (req, res, next) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0].message });
    req.data = parsed.data;
    return next();
  };
}

async function loadContext(data, authUser, transaction) {
  const shop = await Shop.findOne({
    where: { id: authUser.shopId, userCode: authUser.userCode },
    transaction,
  });
  if (!shop) throw new QuotationValidationError("Shop profile was not found.");
  const ids = data.items.map((item) => item.materialId);
  const materials = await Material.findAll({
    where: { shopId: authUser.shopId, userCode: authUser.userCode, id: { [Op.in]: ids }, active: true },
    include: [{ model: Unit, attributes: ["id", "name"] }],
    transaction,
  });
  if (materials.length !== ids.length) {
    throw new QuotationValidationError("One or more selected materials are inactive or do not belong to this shop.");
  }
  const byId = new Map(materials.map((material) => [material.id, material]));
  const calculation = calculateQuotation({
    shop,
    items: data.items.map((item) => ({
      material: byId.get(item.materialId),
      quantity: item.quantity,
      priceIncludesGst: item.priceIncludesGst,
    })),
    isGst: data.isGst,
    discountAmount: data.discountAmount,
    placeOfSupplyStateCode: data.placeOfSupplyStateCode,
    documentType: "invoice",
  });
  return { shop, calculation };
}

router.post("/preview", validate(invoicePreviewSchema), async (req, res, next) => {
  try {
    const { calculation } = await loadContext(req.data, req.user);
    return res.json({ calculation });
  } catch (error) {
    if (error instanceof QuotationValidationError) return res.status(400).json({ message: error.message });
    return next(error);
  }
});

router.post("/", validate(invoiceFieldsSchema), async (req, res, next) => {
  let transaction;
  try {
    transaction = await sequelize.transaction();
    await sequelize.query("SELECT pg_advisory_xact_lock(hashtextextended(:shopId, 0))", {
      replacements: { shopId: req.user.shopId },
      transaction,
    });
    const { shop, calculation } = await loadContext(req.data, req.user, transaction);
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const prefix = `INV-${year}${month}-`;
    const last = await Invoice.findOne({
      where: { shopId: req.user.shopId, userCode: req.user.userCode, invoiceNumber: { [Op.like]: `${prefix}%` } },
      order: [["invoiceNumber", "DESC"]],
      transaction,
    });
    const nextNumber = last ? Number(last.invoiceNumber.slice(prefix.length)) + 1 : 1;
    if (nextNumber > 999999) throw new QuotationValidationError("This month's invoice number limit has been reached.");
    const invoiceNumber = `${prefix}${String(nextNumber).padStart(6, "0")}`;
    const shopSnapshot = {
      userCode: req.user.userCode,
      shopName: shop.shopName,
      ownerName: shop.ownerName,
      address: shop.address,
      mobile: shop.mobile,
      alternateMobile: shop.alternateMobile,
      email: shop.email,
      gstin: shop.gstin,
      state: shop.state,
      stateCode: shop.stateCode,
      logoUrl: shop.logoUrl,
      panNumber: shop.panNumber,
      bankDetails: shop.bankDetails,
      upiId: shop.upiId,
      terms: shop.terms,
      invoiceFooter: shop.invoiceFooter,
    };
    const invoice = await Invoice.create({
      shopId: req.user.shopId,
      userId: req.user.id,
      userCode: req.user.userCode,
      invoiceNumber,
      invoiceDate: `${year}-${month}-${String(now.getDate()).padStart(2, "0")}`,
      status: "issued",
      customerName: req.data.customerName,
      customerMobile: req.data.customerMobile || null,
      customerAddress: req.data.customerAddress || null,
      customerGstin: req.data.customerGstin || null,
      placeOfSupply: req.data.placeOfSupply || null,
      placeOfSupplyStateCode: req.data.placeOfSupplyStateCode || null,
      isGst: req.data.isGst,
      subtotal: calculation.subtotal,
      discountAmount: calculation.discountAmount,
      taxableAmount: calculation.taxableAmount,
      totalGst: calculation.totalGst,
      cgst: calculation.cgst,
      sgst: calculation.sgst,
      igst: calculation.igst,
      grandTotal: calculation.grandTotal,
      taxBreakdown: calculation.taxBreakdown,
      shopSnapshot,
      notes: req.data.notes || null,
    }, { transaction });
    await InvoiceItem.bulkCreate(calculation.items.map((item) => ({
      ...item,
      shopId: req.user.shopId,
      userId: req.user.id,
      userCode: req.user.userCode,
      invoiceId: invoice.id,
    })), { transaction });
    const saved = await Invoice.findOne({
      where: { id: invoice.id, shopId: req.user.shopId, userCode: req.user.userCode },
      include: [{ model: InvoiceItem, as: "items" }],
      order: [[{ model: InvoiceItem, as: "items" }, "lineNumber", "ASC"]],
      transaction,
    });
    await transaction.commit();
    return res.status(201).json({ invoice: saved });
  } catch (error) {
    if (transaction && !transaction.finished) await transaction.rollback();
    if (error instanceof QuotationValidationError) return res.status(400).json({ message: error.message });
    return next(error);
  }
});

router.get("/", async (req, res, next) => {
  try {
    const where = { shopId: req.user.shopId, userCode: req.user.userCode };
    if (req.query.search) {
      const search = req.query.search.trim();
      where[Op.or] = [
        { invoiceNumber: { [Op.iLike]: `%${search}%` } },
        { customerName: { [Op.iLike]: `%${search}%` } },
      ];
    }
    const invoices = await Invoice.findAll({
      where,
      attributes: ["id", "userCode", "invoiceNumber", "invoiceDate", "customerName", "grandTotal", "isGst", "status"],
      order: [["createdAt", "DESC"]],
      limit: 100,
    });
    return res.json({ invoices });
  } catch (error) { return next(error); }
});

router.get("/:id/pdf", async (req, res, next) => {
  try {
    const invoice = await Invoice.findOne({
      where: { id: req.params.id, shopId: req.user.shopId, userCode: req.user.userCode },
      include: [{ model: InvoiceItem, as: "items" }],
    });
    if (!invoice) return res.status(404).json({ message: "Invoice not found." });
    const pdf = await createInvoicePdf(invoice, null, req.user.shopId);
    const safeNumber = invoice.invoiceNumber.replace(/[^A-Za-z0-9-]/g, "-");
    const disposition = req.query.download === "1" ? "attachment" : "inline";
    res.set({
      "Content-Type": "application/pdf",
      "Content-Length": pdf.length,
      "Content-Disposition": `${disposition}; filename="Invoice-${safeNumber}.pdf"`,
      "Cache-Control": "private, no-store",
    });
    return res.send(pdf);
  } catch (error) { return next(error); }
});

router.get("/:id", async (req, res, next) => {
  try {
    const invoice = await Invoice.findOne({
      where: { id: req.params.id, shopId: req.user.shopId, userCode: req.user.userCode },
      include: [{ model: InvoiceItem, as: "items", order: [["lineNumber", "ASC"]] }],
    });
    if (!invoice) return res.status(404).json({ message: "Invoice not found." });
    return res.json({ invoice });
  } catch (error) { return next(error); }
});

module.exports = router;
