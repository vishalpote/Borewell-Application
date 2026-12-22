const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { Op } = require("sequelize");
const { z } = require("zod");
const { Shop, User, Category, Unit, sequelize } = require("../../database/models");
const authenticate = require("../../middleware/authenticate");
const validate = require("../../middleware/validate");
const { jwtSecret } = require("../../config/env");
const { allocateNextUserCode } = require("../../utils/userCode");

const router = express.Router();

const usernameRule = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, "Username must be at least 3 characters.")
  .max(50, "Username cannot exceed 50 characters.")
  .regex(/^[a-z0-9._-]+$/, "Username may contain only letters, numbers, dots, underscores, and hyphens.");

const optionalEmailRule = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? null : value),
  z.string().trim().email("Enter a valid email address.").max(254).transform((value) => value.toLowerCase()).nullable(),
).optional();

const signupSchema = z.object({
  shopName: z.string().trim().min(2, "Shop name must be at least 2 characters.").max(160),
  name: z.string().trim().min(2, "Your name must be at least 2 characters.").max(120),
  username: usernameRule,
  email: optionalEmailRule,
  password: z.string().min(6, "Password must be at least 6 characters.").max(128),
});

const legacySetupSchema = z.object({
  shopName: z.string().trim().min(2).max(160),
  name: z.string().trim().min(2).max(120),
  username: usernameRule.optional(),
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  password: z.string().min(6).max(128),
});

const loginSchema = z.object({
  username: z.string().trim().max(254).optional(),
  email: z.string().trim().max(254).optional(),
  identifier: z.string().trim().max(254).optional(),
  password: z.string().min(1, "Enter your password.").max(128),
}).transform((data, ctx) => {
  const loginId = (data.username || data.identifier || data.email || "").trim().toLowerCase();
  if (!loginId) {
    ctx.addIssue({ code: "custom", path: ["username"], message: "Enter your username or email." });
    return z.NEVER;
  }
  return { loginId, password: data.password };
});

const defaultCategories = [
  "Cable",
  "PVC Pipe",
  "Column Pipe",
  "Casing Pipe",
  "Submersible Motor",
  "Borewell Pump",
  "Fittings",
  "Electrical Accessories",
  "Pump Accessories",
  "Other Materials",
];
const defaultUnits = ["Piece", "Meter", "Feet", "Roll", "Kg", "Set", "Box", "Packet"];

function makeToken(user) {
  return jwt.sign(
    { shopId: user.shopId, role: user.role, userCode: user.userCode, username: user.username },
    jwtSecret,
    { subject: user.id, expiresIn: "12h" },
  );
}

function publicUser(user, shop) {
  return {
    id: user.id,
    name: user.name,
    username: user.username,
    userCode: user.userCode,
    email: user.email || null,
    role: user.role,
    shopId: user.shopId,
    shopName: shop.shopName,
  };
}

function deriveFallbackUsername(email) {
  const raw = String(email || "").split("@")[0].toLowerCase().replace(/[^a-z0-9._-]/g, "");
  return raw.length >= 3 ? raw.slice(0, 50) : `${raw || "user"}`.padEnd(3, "0");
}

async function createUserAndShop({ shopName, name, username, email, password, transaction }) {
  const existingUsername = await User.findOne({
    where: sequelize.where(sequelize.fn("LOWER", sequelize.col("username")), username),
    transaction,
  });
  if (existingUsername) {
    return { conflict: "That username is already taken. Choose another username." };
  }

  if (email) {
    const existingEmail = await User.findOne({
      where: sequelize.where(sequelize.fn("LOWER", sequelize.col("email")), email),
      transaction,
    });
    if (existingEmail) {
      return { conflict: "An account with this email already exists. Please sign in." };
    }
  }

  const userCode = await allocateNextUserCode({ sequelize, User, transaction });
  const shop = await Shop.create(
    { shopName, ownerName: name, email: email || null, userCode },
    { transaction },
  );
  const user = await User.create(
    {
      shopId: shop.id,
      name,
      username,
      userCode,
      email: email || null,
      passwordHash: await bcrypt.hash(password, 12),
    },
    { transaction },
  );
  await shop.update({ userId: user.id }, { transaction });
  await Category.bulkCreate(
    defaultCategories.map((categoryName) => ({
      shopId: shop.id,
      userId: user.id,
      userCode,
      name: categoryName,
    })),
    { transaction },
  );
  await Unit.bulkCreate(
    defaultUnits.map((unitName) => ({
      shopId: shop.id,
      userId: user.id,
      userCode,
      name: unitName,
    })),
    { transaction },
  );

  return { user, shop };
}

router.get("/status", async (req, res, next) => {
  try {
    res.json({ setupRequired: (await User.count()) === 0, signupEnabled: true });
  } catch (error) {
    next(error);
  }
});

router.post("/signup", validate(signupSchema), async (req, res, next) => {
  let transaction;
  try {
    transaction = await sequelize.transaction();
    await sequelize.query("SELECT pg_advisory_xact_lock(88421017)", { transaction });
    const { shopName, name, username, email, password } = req.validatedBody;
    const result = await createUserAndShop({ shopName, name, username, email, password, transaction });
    if (result.conflict) {
      await transaction.rollback();
      return res.status(409).json({ message: result.conflict });
    }
    await transaction.commit();
    return res.status(201).json({ token: makeToken(result.user), user: publicUser(result.user, result.shop) });
  } catch (error) {
    if (transaction && !transaction.finished) await transaction.rollback();
    return next(error);
  }
});

router.post("/setup", validate(legacySetupSchema), async (req, res, next) => {
  let transaction;
  try {
    transaction = await sequelize.transaction();
    await sequelize.query("SELECT pg_advisory_xact_lock(88421017)", { transaction });
    if (await User.count({ transaction })) {
      await transaction.rollback();
      return res.status(409).json({ message: "The initial workspace is already created. Use Sign Up or Sign In." });
    }
    const { shopName, name, email, password } = req.validatedBody;
    const username = req.validatedBody.username || deriveFallbackUsername(email);
    const result = await createUserAndShop({ shopName, name, username, email, password, transaction });
    if (result.conflict) {
      await transaction.rollback();
      return res.status(409).json({ message: result.conflict });
    }
    await transaction.commit();
    return res.status(201).json({ token: makeToken(result.user), user: publicUser(result.user, result.shop) });
  } catch (error) {
    if (transaction && !transaction.finished) await transaction.rollback();
    return next(error);
  }
});

router.post("/login", validate(loginSchema), async (req, res, next) => {
  try {
    const { loginId, password } = req.validatedBody;
    const user = await User.findOne({
      where: {
        active: true,
        [Op.or]: [
          sequelize.where(sequelize.fn("LOWER", sequelize.col("User.username")), loginId),
          sequelize.where(sequelize.fn("LOWER", sequelize.col("User.email")), loginId),
          sequelize.where(sequelize.fn("LOWER", sequelize.col("User.user_code")), loginId),
        ],
      },
      include: [{ model: Shop }],
    });
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ message: "Username or password is incorrect." });
    }
    return res.json({ token: makeToken(user), user: publicUser(user, user.Shop) });
  } catch (error) {
    return next(error);
  }
});

router.get("/me", authenticate, async (req, res, next) => {
  try {
    const user = await User.findOne({
      where: { id: req.user.id, shopId: req.user.shopId, userCode: req.user.userCode, active: true },
      include: [{ model: Shop }],
    });
    if (!user) return res.status(401).json({ message: "Your account is no longer active." });
    return res.json({ user: publicUser(user, user.Shop) });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
