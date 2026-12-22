const express = require("express");
const { Category, Unit, Material } = require("../../database/models");
const authenticate = require("../../middleware/authenticate");

const router = express.Router();
router.get("/", authenticate, async (req, res, next) => {
  try {
    const scope = { shopId: req.user.shopId, userCode: req.user.userCode };
    const [categories, units, materialCount, activeMaterials, recentMaterials] = await Promise.all([
      Category.count({ where: { ...scope, active: true } }),
      Unit.count({ where: { ...scope, active: true } }),
      Material.count({ where: scope }),
      Material.count({ where: { ...scope, active: true } }),
      Material.findAll({ where: scope, include: [{ model: Category, attributes: ["name"] }], order: [["createdAt", "DESC"]], limit: 6 }),
    ]);
    return res.json({
      userCode: req.user.userCode,
      summary: { categories, units, materials: materialCount, activeMaterials },
      recentMaterials,
    });
  } catch (error) { return next(error); }
});

module.exports = router;
