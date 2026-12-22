const express = require("express");
const { z } = require("zod");
const { Op } = require("sequelize");
const { Category, Unit, Material } = require("../../database/models");
const authenticate = require("../../middleware/authenticate");

const router = express.Router();
router.use(authenticate);

function validate(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) return res.status(400).json({ message: result.error.issues[0].message });
    req.data = result.data;
    return next();
  };
}

const labelSchema = z.object({ name: z.string().trim().min(1).max(100), active: z.boolean().optional() });
const materialSchema = z.object({
  name: z.string().trim().min(1).max(180),
  type: z.enum(["cable", "pipe", "motor", "fitting", "other"]).default("other"),
  categoryId: z.string().uuid(),
  unitId: z.string().uuid(),
  brand: z.string().trim().max(100).nullable().optional(),
  specification: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).default({}),
  description: z.string().trim().max(2000).nullable().optional(),
  sellingPrice: z.coerce.number().finite().min(0).max(9999999999.99),
  gstRate: z.coerce.number().finite().min(0).max(100).nullable().optional(),
  hsnCode: z.string().trim().max(20).nullable().optional(),
  priceIncludesGst: z.boolean().default(false),
  active: z.boolean().default(true),
});

function createCrud(path, Model, schema, includes) {
  router.get(path, async (req, res, next) => {
    try {
      const where = { shopId: req.user.shopId, userCode: req.user.userCode };
      if (req.query.active === "true") where.active = true;
      if (req.query.search) where.name = { [Op.iLike]: `%${req.query.search.trim()}%` };
      const rows = await Model.findAll({ where, include: includes, order: [["name", "ASC"]] });
      return res.json({ items: rows });
    } catch (error) { return next(error); }
  });
  router.post(path, validate(schema), async (req, res, next) => {
    try {
      const item = await Model.create({
        ...req.data,
        shopId: req.user.shopId,
        userId: req.user.id,
        userCode: req.user.userCode,
      });
      return res.status(201).json({ item });
    } catch (error) { return next(error); }
  });
  router.patch(`${path}/:id`, validate(schema.partial()), async (req, res, next) => {
    try {
      const item = await Model.findOne({ where: { id: req.params.id, shopId: req.user.shopId, userCode: req.user.userCode } });
      if (!item) return res.status(404).json({ message: "Record not found." });
      await item.update(req.data);
      return res.json({ item });
    } catch (error) { return next(error); }
  });
  router.delete(`${path}/:id`, async (req, res, next) => {
    try {
      const item = await Model.findOne({ where: { id: req.params.id, shopId: req.user.shopId, userCode: req.user.userCode } });
      if (!item) return res.status(404).json({ message: "Record not found." });
      await item.update({ active: false });
      return res.status(204).end();
    } catch (error) { return next(error); }
  });
}

createCrud("/categories", Category, labelSchema);
createCrud("/units", Unit, labelSchema);

router.get("/materials", async (req, res, next) => {
  try {
    const where = { shopId: req.user.shopId, userCode: req.user.userCode };
    if (req.query.active === "true") where.active = true;
    if (req.query.type && req.query.type !== "all") where.type = req.query.type;
    if (req.query.search) where[Op.or] = [
      { name: { [Op.iLike]: `%${req.query.search.trim()}%` } },
      { brand: { [Op.iLike]: `%${req.query.search.trim()}%` } },
    ];
    const items = await Material.findAll({
      where,
      include: [
        { model: Category, attributes: ["id", "name"] },
        { model: Unit, attributes: ["id", "name"] },
      ],
      order: [["updatedAt", "DESC"]],
    });
    return res.json({ items });
  } catch (error) { return next(error); }
});
router.post("/materials", validate(materialSchema), async (req, res, next) => {
  try {
    const [category, unit] = await Promise.all([
      Category.findOne({ where: { id: req.data.categoryId, shopId: req.user.shopId, userCode: req.user.userCode, active: true } }),
      Unit.findOne({ where: { id: req.data.unitId, shopId: req.user.shopId, userCode: req.user.userCode, active: true } }),
    ]);
    if (!category || !unit) return res.status(400).json({ message: "Choose an active category and unit from your shop." });
    const item = await Material.create({
      ...req.data,
      shopId: req.user.shopId,
      userId: req.user.id,
      userCode: req.user.userCode,
    });
    return res.status(201).json({ item });
  } catch (error) { return next(error); }
});
router.patch("/materials/:id", validate(materialSchema.partial()), async (req, res, next) => {
  try {
    const item = await Material.findOne({ where: { id: req.params.id, shopId: req.user.shopId, userCode: req.user.userCode } });
    if (!item) return res.status(404).json({ message: "Material not found." });
    if (req.data.categoryId && !(await Category.findOne({ where: { id: req.data.categoryId, shopId: req.user.shopId, userCode: req.user.userCode } }))) {
      return res.status(400).json({ message: "Choose a category from your shop." });
    }
    if (req.data.unitId && !(await Unit.findOne({ where: { id: req.data.unitId, shopId: req.user.shopId, userCode: req.user.userCode } }))) {
      return res.status(400).json({ message: "Choose a unit from your shop." });
    }
    await item.update(req.data);
    return res.json({ item });
  } catch (error) { return next(error); }
});
router.delete("/materials/:id", async (req, res, next) => {
  try {
    const item = await Material.findOne({ where: { id: req.params.id, shopId: req.user.shopId, userCode: req.user.userCode } });
    if (!item) return res.status(404).json({ message: "Material not found." });
    await item.update({ active: false });
    return res.status(204).end();
  } catch (error) { return next(error); }
});

module.exports = router;
