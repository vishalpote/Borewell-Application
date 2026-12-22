const express = require("express");
const { z } = require("zod");
const multer = require("multer");
const { Shop } = require("../../database/models");
const authenticate = require("../../middleware/authenticate");
const { readLogo, saveLogo } = require("../../services/storage/logoStorage");

const router = express.Router();
router.use(authenticate);

const logoUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024, files: 1 },
  fileFilter(req, file, callback) {
    if (!["image/png", "image/jpeg"].includes(file.mimetype)) {
      return callback(new Error("Upload a PNG or JPEG shop logo (maximum 2 MB)."));
    }
    return callback(null, true);
  },
});

function isValidImageSignature(buffer, mimetype) {
  if (!Buffer.isBuffer(buffer)) return false;
  if (mimetype === "image/png") {
    return buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  }
  return mimetype === "image/jpeg"
    && buffer.length >= 3
    && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
}

const profileSchema = z.object({
  shopName: z.string().trim().min(2).max(160),
  ownerName: z.string().trim().min(2).max(120),
  address: z.string().trim().max(2000).nullable().optional(),
  mobile: z.string().trim().max(20).nullable().optional(),
  alternateMobile: z.string().trim().max(20).nullable().optional(),
  email: z.preprocess((value) => value === "" ? null : value, z.string().email().max(254).nullable()).optional(),
  gstRegistered: z.boolean(),
  gstin: z.string().trim().max(15).nullable().optional(),
  state: z.string().trim().max(100).nullable().optional(),
  stateCode: z.string().trim().max(2).nullable().optional(),
  panNumber: z.string().trim().max(10).nullable().optional(),
  upiId: z.string().trim().max(100).nullable().optional(),
  bankDetails: z.record(z.string(), z.string().trim().max(120)).optional(),
  terms: z.string().trim().max(4000).nullable().optional(),
  invoiceFooter: z.string().trim().max(1000).nullable().optional(),
});

router.get("/", async (req, res, next) => {
  try {
    const shop = await Shop.findOne({ where: { id: req.user.shopId, userCode: req.user.userCode } });
    if (!shop) return res.status(404).json({ message: "Shop profile not found." });
    return res.json({ shop });
  } catch (error) { return next(error); }
});

router.get("/logo", async (req, res, next) => {
  try {
    const shop = await Shop.findOne({ where: { id: req.user.shopId, userCode: req.user.userCode }, attributes: ["id", "logoUrl"] });
    if (!shop) return res.status(404).json({ message: "Shop profile not found." });
    const file = await readLogo({ logoUrl: shop.logoUrl, shopId: req.user.shopId });
    if (!file) return res.status(404).json({ message: "No shop logo has been uploaded." });
    res.set({
      "Content-Type": file.contentType,
      "Content-Length": file.buffer.length,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    });
    return res.send(file.buffer);
  } catch (error) { return next(error); }
});

router.post("/logo", (req, res, next) => {
  logoUpload.single("logo")(req, res, async (uploadError) => {
    if (uploadError) return res.status(400).json({ message: uploadError.message });
    if (!req.file) return res.status(400).json({ message: "Choose a PNG or JPEG logo to upload." });
    try {
      if (!isValidImageSignature(req.file.buffer, req.file.mimetype)) {
        return res.status(400).json({ message: "The uploaded file is not a valid PNG or JPEG image." });
      }
      const shop = await Shop.findOne({ where: { id: req.user.shopId, userCode: req.user.userCode } });
      if (!shop) {
        return res.status(404).json({ message: "Shop profile not found." });
      }
      const { logoUrl } = await saveLogo({
        shopId: req.user.shopId,
        mimetype: req.file.mimetype,
        buffer: req.file.buffer,
        previousLogoUrl: shop.logoUrl,
      });
      await shop.update({ logoUrl });
      return res.status(201).json({ logoUrl });
    } catch (error) {
      return next(error);
    }
  });
});

router.patch("/", async (req, res, next) => {
  const parsed = profileSchema.partial().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0].message });
  try {
    const shop = await Shop.findOne({ where: { id: req.user.shopId, userCode: req.user.userCode } });
    if (!shop) return res.status(404).json({ message: "Shop profile not found." });
    const update = { ...parsed.data };
    const nextProfile = { ...shop.get({ plain: true }), ...update };
    if (nextProfile.gstRegistered) {
      const gstin = String(nextProfile.gstin || "").trim().toUpperCase();
      const stateCode = String(nextProfile.stateCode || "").trim();
      if (!/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/.test(gstin)) {
        return res.status(400).json({ message: "Enter a valid 15-character GSTIN before enabling GST invoices." });
      }
      if (!String(nextProfile.state || "").trim()) {
        return res.status(400).json({ message: "Enter the registered state before enabling GST invoices." });
      }
      if (!/^\d{2}$/.test(stateCode)) {
        return res.status(400).json({ message: "Enter the two-digit registered state code before enabling GST invoices." });
      }
      if (gstin.slice(0, 2) !== stateCode) {
        return res.status(400).json({ message: "The GSTIN state prefix must match the registered state code." });
      }
      update.gstin = gstin;
      update.stateCode = stateCode;
    }
    await shop.update(update);
    return res.json({ shop });
  } catch (error) { return next(error); }
});

module.exports = router;
