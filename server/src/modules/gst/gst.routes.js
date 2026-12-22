const express = require("express");
const { z } = require("zod");
const { Op } = require("sequelize");
const { sequelize, Invoice } = require("../../database/models");
const authenticate = require("../../middleware/authenticate");

const router = express.Router();
router.use(authenticate);

const dateValue = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}, "Enter a valid calendar date.");
const periodSchema = z.object({
  from: dateValue,
  to: dateValue,
}).refine(({ from, to }) => from <= to, {
  path: ["to"],
  message: "The end date must be on or after the start date.",
});

router.get("/summary", async (req, res, next) => {
  try {
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    const defaultFrom = `${today.slice(0, 8)}01`;
    const parsedPeriod = periodSchema.safeParse({
      from: req.query.from || defaultFrom,
      to: req.query.to || today,
    });
    if (!parsedPeriod.success) {
      return res.status(400).json({ message: parsedPeriod.error.issues[0].message });
    }
    const { from, to } = parsedPeriod.data;
    const where = {
      shopId: req.user.shopId,
      userCode: req.user.userCode,
      isGst: true,
      invoiceDate: { [Op.between]: [from, to] },
    };
    const totals = await Invoice.findOne({
      attributes: [
        [sequelize.fn("COUNT", sequelize.col("id")), "invoiceCount"],
        [sequelize.fn("SUM", sequelize.col("subtotal")), "subtotal"],
        [sequelize.fn("SUM", sequelize.col("discount_amount")), "discountAmount"],
        [sequelize.fn("SUM", sequelize.col("taxable_amount")), "taxableAmount"],
        [sequelize.fn("SUM", sequelize.col("total_gst")), "totalGst"],
        [sequelize.fn("SUM", sequelize.col("cgst")), "cgst"],
        [sequelize.fn("SUM", sequelize.col("sgst")), "sgst"],
        [sequelize.fn("SUM", sequelize.col("igst")), "igst"],
        [sequelize.fn("SUM", sequelize.col("grand_total")), "grandTotal"],
      ],
      where,
      raw: true,
    });
    const [rates] = await sequelize.query(`
      SELECT tax.key AS "gstRate",
        SUM(COALESCE((tax.value->>'taxableAmount')::numeric, 0)) AS "taxableAmount",
        SUM(COALESCE((tax.value->>'cgst')::numeric, 0)) AS "cgst",
        SUM(COALESCE((tax.value->>'sgst')::numeric, 0)) AS "sgst",
        SUM(COALESCE((tax.value->>'igst')::numeric, 0)) AS "igst"
      FROM invoices AS invoice
      CROSS JOIN LATERAL jsonb_each(invoice.tax_breakdown) AS tax(key, value)
      WHERE invoice.shop_id = :shopId
        AND invoice.user_code = :userCode
        AND invoice.is_gst = TRUE
        AND invoice.invoice_date BETWEEN :from AND :to
      GROUP BY tax.key
      ORDER BY tax.key::numeric
    `, { replacements: { shopId: req.user.shopId, userCode: req.user.userCode, from, to } });
    const invoices = await Invoice.findAll({
      where,
      attributes: [
        "id", "invoiceNumber", "invoiceDate", "customerName", "customerGstin",
        "placeOfSupply", "placeOfSupplyStateCode", "taxableAmount", "cgst", "sgst",
        "igst", "totalGst", "grandTotal",
      ],
      order: [["invoiceDate", "DESC"], ["invoiceNumber", "DESC"]],
      limit: 100,
    });

    return res.json({
      userCode: req.user.userCode,
      period: { from, to },
      totals: {
        invoiceCount: Number(totals.invoiceCount || 0),
        subtotal: totals.subtotal || "0.00",
        discountAmount: totals.discountAmount || "0.00",
        taxableAmount: totals.taxableAmount || "0.00",
        totalGst: totals.totalGst || "0.00",
        cgst: totals.cgst || "0.00",
        sgst: totals.sgst || "0.00",
        igst: totals.igst || "0.00",
        grandTotal: totals.grandTotal || "0.00",
      },
      rates,
      invoices,
      invoiceListLimit: 100,
    });
  } catch (error) { return next(error); }
});

module.exports = router;
