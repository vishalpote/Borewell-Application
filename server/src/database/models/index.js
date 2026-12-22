const { DataTypes } = require("sequelize");
const sequelize = require("../connection");

const Shop = sequelize.define("Shop", {
  id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
  userId: { type: DataTypes.UUID, allowNull: true },
  userCode: { type: DataTypes.STRING(32), allowNull: true },
  shopName: { type: DataTypes.STRING(160), allowNull: false },
  ownerName: { type: DataTypes.STRING(120), allowNull: false },
  address: { type: DataTypes.TEXT, allowNull: true },
  mobile: { type: DataTypes.STRING(20), allowNull: true },
  alternateMobile: { type: DataTypes.STRING(20), allowNull: true },
  email: { type: DataTypes.STRING(254), allowNull: true },
  gstRegistered: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  gstin: { type: DataTypes.STRING(15), allowNull: true },
  state: { type: DataTypes.STRING(100), allowNull: true },
  stateCode: { type: DataTypes.STRING(2), allowNull: true },
  logoUrl: { type: DataTypes.STRING(500), allowNull: true },
  panNumber: { type: DataTypes.STRING(10), allowNull: true },
  bankDetails: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
  upiId: { type: DataTypes.STRING(100), allowNull: true },
  terms: { type: DataTypes.TEXT, allowNull: true },
  invoiceFooter: { type: DataTypes.TEXT, allowNull: true },
}, { tableName: "shops" });

const User = sequelize.define("User", {
  id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
  shopId: { type: DataTypes.UUID, allowNull: false },
  name: { type: DataTypes.STRING(120), allowNull: false },
  username: { type: DataTypes.STRING(60), allowNull: false },
  userCode: { type: DataTypes.STRING(32), allowNull: false },
  email: { type: DataTypes.STRING(254), allowNull: true },
  passwordHash: { type: DataTypes.STRING(100), allowNull: false },
  role: { type: DataTypes.STRING(20), allowNull: false, defaultValue: "owner" },
  active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
}, { tableName: "users" });

const Category = sequelize.define("Category", {
  id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
  shopId: { type: DataTypes.UUID, allowNull: false },
  userId: { type: DataTypes.UUID, allowNull: false },
  userCode: { type: DataTypes.STRING(32), allowNull: false },
  name: { type: DataTypes.STRING(100), allowNull: false },
  active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
}, { tableName: "categories", indexes: [{ unique: true, fields: ["shop_id", "name"] }] });

const Unit = sequelize.define("Unit", {
  id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
  shopId: { type: DataTypes.UUID, allowNull: false },
  userId: { type: DataTypes.UUID, allowNull: false },
  userCode: { type: DataTypes.STRING(32), allowNull: false },
  name: { type: DataTypes.STRING(40), allowNull: false },
  active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
}, { tableName: "units", indexes: [{ unique: true, fields: ["shop_id", "name"] }] });

const Material = sequelize.define("Material", {
  id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
  shopId: { type: DataTypes.UUID, allowNull: false },
  userId: { type: DataTypes.UUID, allowNull: false },
  userCode: { type: DataTypes.STRING(32), allowNull: false },
  categoryId: { type: DataTypes.UUID, allowNull: false },
  unitId: { type: DataTypes.UUID, allowNull: false },
  name: { type: DataTypes.STRING(180), allowNull: false },
  type: { type: DataTypes.STRING(40), allowNull: false, defaultValue: "other" },
  brand: { type: DataTypes.STRING(100), allowNull: true },
  specification: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
  description: { type: DataTypes.TEXT, allowNull: true },
  sellingPrice: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
  gstRate: { type: DataTypes.DECIMAL(5, 2), allowNull: true },
  hsnCode: { type: DataTypes.STRING(20), allowNull: true },
  priceIncludesGst: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
}, {
  tableName: "materials",
  indexes: [
    { fields: ["shop_id", "category_id", "active"] },
    { fields: ["shop_id", "name"] },
  ],
  validate: {
    validPrice() {
      if (Number(this.sellingPrice) < 0) throw new Error("Selling price cannot be negative.");
    },
    validGstRate() {
      if (this.gstRate !== null && (Number(this.gstRate) < 0 || Number(this.gstRate) > 100)) throw new Error("GST rate must be between 0 and 100.");
    },
  },
});

const Quotation = sequelize.define("Quotation", {
  id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
  shopId: { type: DataTypes.UUID, allowNull: false },
  userId: { type: DataTypes.UUID, allowNull: false },
  userCode: { type: DataTypes.STRING(32), allowNull: false },
  quotationNumber: { type: DataTypes.STRING(32), allowNull: false },
  quotationDate: { type: DataTypes.DATEONLY, allowNull: false },
  status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: "draft" },
  customerName: { type: DataTypes.STRING(160), allowNull: false },
  customerMobile: { type: DataTypes.STRING(20), allowNull: true },
  customerAddress: { type: DataTypes.TEXT, allowNull: true },
  customerGstin: { type: DataTypes.STRING(15), allowNull: true },
  placeOfSupply: { type: DataTypes.STRING(100), allowNull: true },
  placeOfSupplyStateCode: { type: DataTypes.STRING(2), allowNull: true },
  isGst: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  subtotal: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
  discountAmount: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
  taxableAmount: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
  totalGst: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
  cgst: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
  sgst: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
  igst: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
  grandTotal: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
  taxBreakdown: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
  shopSnapshot: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
  notes: { type: DataTypes.TEXT, allowNull: true },
}, {
  tableName: "quotations",
  indexes: [
    { unique: true, fields: ["shop_id", "quotation_number"] },
    { fields: ["shop_id", "quotation_date"] },
    { fields: ["shop_id", "customer_name"] },
  ],
});

const QuotationItem = sequelize.define("QuotationItem", {
  id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
  shopId: { type: DataTypes.UUID, allowNull: false },
  userId: { type: DataTypes.UUID, allowNull: false },
  userCode: { type: DataTypes.STRING(32), allowNull: false },
  quotationId: { type: DataTypes.UUID, allowNull: false },
  materialId: { type: DataTypes.UUID, allowNull: false },
  lineNumber: { type: DataTypes.INTEGER, allowNull: false },
  materialName: { type: DataTypes.STRING(180), allowNull: false },
  specification: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
  hsnCode: { type: DataTypes.STRING(20), allowNull: true },
  unitName: { type: DataTypes.STRING(40), allowNull: false },
  quantity: { type: DataTypes.DECIMAL(12, 3), allowNull: false },
  unitPrice: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
  gstRate: { type: DataTypes.DECIMAL(5, 2), allowNull: true },
  priceIncludesGst: { type: DataTypes.BOOLEAN, allowNull: false },
  lineSubtotal: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
  discountAllocated: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
  taxableAmount: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
  gstAmount: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
  lineTotal: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
}, {
  tableName: "quotation_items",
  indexes: [{ fields: ["shop_id", "quotation_id"] }],
});

const Invoice = sequelize.define("Invoice", {
  id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
  shopId: { type: DataTypes.UUID, allowNull: false },
  userId: { type: DataTypes.UUID, allowNull: false },
  userCode: { type: DataTypes.STRING(32), allowNull: false },
  invoiceNumber: { type: DataTypes.STRING(32), allowNull: false },
  invoiceDate: { type: DataTypes.DATEONLY, allowNull: false },
  status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: "issued" },
  customerName: { type: DataTypes.STRING(160), allowNull: false },
  customerMobile: { type: DataTypes.STRING(20), allowNull: true },
  customerAddress: { type: DataTypes.TEXT, allowNull: true },
  customerGstin: { type: DataTypes.STRING(15), allowNull: true },
  placeOfSupply: { type: DataTypes.STRING(100), allowNull: true },
  placeOfSupplyStateCode: { type: DataTypes.STRING(2), allowNull: true },
  isGst: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  subtotal: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
  discountAmount: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
  taxableAmount: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
  totalGst: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
  cgst: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
  sgst: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
  igst: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
  grandTotal: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
  taxBreakdown: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
  shopSnapshot: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
  notes: { type: DataTypes.TEXT, allowNull: true },
}, {
  tableName: "invoices",
  indexes: [
    { unique: true, fields: ["shop_id", "invoice_number"] },
    { fields: ["shop_id", "invoice_date"] },
    { fields: ["shop_id", "customer_name"] },
  ],
});

const InvoiceItem = sequelize.define("InvoiceItem", {
  id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
  shopId: { type: DataTypes.UUID, allowNull: false },
  userId: { type: DataTypes.UUID, allowNull: false },
  userCode: { type: DataTypes.STRING(32), allowNull: false },
  invoiceId: { type: DataTypes.UUID, allowNull: false },
  materialId: { type: DataTypes.UUID, allowNull: false },
  lineNumber: { type: DataTypes.INTEGER, allowNull: false },
  materialName: { type: DataTypes.STRING(180), allowNull: false },
  specification: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
  hsnCode: { type: DataTypes.STRING(20), allowNull: true },
  unitName: { type: DataTypes.STRING(40), allowNull: false },
  quantity: { type: DataTypes.DECIMAL(12, 3), allowNull: false },
  unitPrice: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
  gstRate: { type: DataTypes.DECIMAL(5, 2), allowNull: true },
  priceIncludesGst: { type: DataTypes.BOOLEAN, allowNull: false },
  lineSubtotal: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
  discountAllocated: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
  taxableAmount: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
  gstAmount: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
  lineTotal: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
}, {
  tableName: "invoice_items",
  indexes: [{ fields: ["shop_id", "invoice_id"] }],
});

Shop.hasMany(User, { foreignKey: "shopId", onDelete: "CASCADE" });
User.belongsTo(Shop, { foreignKey: "shopId" });
Shop.hasMany(Category, { foreignKey: "shopId", onDelete: "CASCADE" });
Category.belongsTo(Shop, { foreignKey: "shopId" });
Shop.hasMany(Unit, { foreignKey: "shopId", onDelete: "CASCADE" });
Unit.belongsTo(Shop, { foreignKey: "shopId" });
Shop.hasMany(Material, { foreignKey: "shopId", onDelete: "CASCADE" });
Material.belongsTo(Shop, { foreignKey: "shopId" });
Category.hasMany(Material, { foreignKey: "categoryId", onDelete: "RESTRICT" });
Material.belongsTo(Category, { foreignKey: "categoryId" });
Unit.hasMany(Material, { foreignKey: "unitId", onDelete: "RESTRICT" });
Material.belongsTo(Unit, { foreignKey: "unitId" });
Shop.hasMany(Quotation, { foreignKey: "shopId", onDelete: "CASCADE" });
Quotation.belongsTo(Shop, { foreignKey: "shopId" });
Quotation.hasMany(QuotationItem, { foreignKey: "quotationId", as: "items", onDelete: "CASCADE" });
QuotationItem.belongsTo(Quotation, { foreignKey: "quotationId" });
QuotationItem.belongsTo(Material, { foreignKey: "materialId" });
Shop.hasMany(Invoice, { foreignKey: "shopId", onDelete: "CASCADE" });
Invoice.belongsTo(Shop, { foreignKey: "shopId" });
Invoice.hasMany(InvoiceItem, { foreignKey: "invoiceId", as: "items", onDelete: "CASCADE" });
InvoiceItem.belongsTo(Invoice, { foreignKey: "invoiceId" });
InvoiceItem.belongsTo(Material, { foreignKey: "materialId" });

module.exports = {
  sequelize, Shop, User, Category, Unit, Material, Quotation, QuotationItem, Invoice, InvoiceItem,
};
