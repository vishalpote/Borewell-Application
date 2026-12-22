const express = require("express");
const fs = require("node:fs");
const fsp = require("node:fs/promises");
const { randomUUID } = require("node:crypto");
const path = require("node:path");
const { z } = require("zod");
const multer = require("multer");
const { Shop } = require("../../database/models");
const authenticate = require("../../middleware/authenticate");

const router = express.Router();
router.use(authenticate);
const uploadRoot = path.resolve(__dirname, "../../../uploads/shops");
const logoUpload = multer({
  storage: multer.diskStorage({
    destination(req, file, callback) {
      const directory = path.join(uploadRoot, req.user.shopId);
      fs.mkdir(directory, { recursive: true }, (error) => callback(error, directory));
    },
    filename(req, file, callback) {
      const extension = file.mimetype === "image/png" ? "png" : "jpg";
      callback(null, `logo-${randomUUID()}.${extension}`);
    },
  }),
  limits: { fileSize: 2 * 1024 * 1024, files: 1 },
  fileFilter(req, file, callback) {
    if (!["image/png", "image/jpeg"].includes(file.mimetype)) {
      return callback(new Error("Upload a PNG or JPEG shop logo (maximum 2 MB)."));
    }
    return callback(null, true);
  },
});

function isValidImageSignature(buffer, mimetype) {
  if (mimetype === "image/png") {
    return buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  }
  return mimetype === "image/jpeg"
    && buffer.length >= 3
    && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
}

function removeUploadedFile(filePath) {
  return fsp.unlink(filePath).catch((error) => {
    if (error.code !== "ENOENT") throw error;
  });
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
    const match = new RegExp(`^/uploads/shops/${req.user.shopId}/logo(?:-[0-9a-f-]{36})?\\.(?:png|jpe?g)$`, "i").exec(shop.logoUrl || "");
    if (!match) return res.status(404).json({ message: "No shop logo has been uploaded." });
    const logoPath = path.join(uploadRoot, req.user.shopId, path.basename(shop.logoUrl));
    return res.sendFile(logoPath, { headers: { "Cache-Control": "private, no-store" } }, (error) => {
      if (error && !res.headersSent) next(error);
    });
  } catch (error) { return next(error); }
});
router.post("/logo", (req, res, next) => {
  logoUpload.single("logo")(req, res, async (uploadError) => {
    if (uploadError) return res.status(400).json({ message: uploadError.message });
    if (!req.file) return res.status(400).json({ message: "Choose a PNG or JPEG logo to upload." });
    try {
      const handle = await fsp.open(req.file.path, "r");
      const signature = Buffer.alloc(8);
      await handle.read(signature, 0, signature.length, 0);
      await handle.close();
      if (!isValidImageSignature(signature, req.file.mimetype)) {
        await removeUploadedFile(req.file.path);
        return res.status(400).json({ message: "The uploaded file is not a valid PNG or JPEG image." });
      }
      const shop = await Shop.findOne({ where: { id: req.user.shopId, userCode: req.user.userCode } });
      if (!shop) {
        await removeUploadedFile(req.file.path);
        return res.status(404).json({ message: "Shop profile not found." });
      }
      const extension = req.file.mimetype === "image/png" ? "png" : "jpg";
      const logoUrl = `/uploads/shops/${req.user.shopId}/${path.basename(req.file.path)}`;
      await shop.update({ logoUrl });
      return res.status(201).json({ logoUrl });
    } catch (error) {
      await removeUploadedFile(req.file.path);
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
