const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const env = require("./config/env");
const authRoutes = require("./modules/auth/auth.routes");
const masterRoutes = require("./modules/masters/masters.routes");
const shopRoutes = require("./modules/shop/shop.routes");
const dashboardRoutes = require("./modules/dashboard/dashboard.routes");
const quotationRoutes = require("./modules/quotations/quotations.routes");
const invoiceRoutes = require("./modules/invoices/invoices.routes");
const gstRoutes = require("./modules/gst/gst.routes");
const errorHandler = require("./middleware/errorHandler");

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(helmet());
app.use(
  cors({
    origin(requestOrigin, callback) {
      if (!requestOrigin || env.frontendOrigins.includes("*")) {
        return callback(null, true);
      }
      if (env.frontendOrigins.includes(requestOrigin)) {
        return callback(null, true);
      }
      return callback(new Error("Origin not allowed by CORS."));
    },
    credentials: false,
  }),
);
app.use(express.json({ limit: "1mb" }));
app.use("/api/auth", rateLimit({ windowMs: 15 * 60 * 1000, limit: 60, standardHeaders: true, legacyHeaders: false }));
app.get("/api/health", (req, res) => res.json({ status: "ok" }));
app.use("/api/auth", authRoutes);
app.use("/api", masterRoutes);
app.use("/api/shop", shopRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/quotations", quotationRoutes);
app.use("/api/invoices", invoiceRoutes);
app.use("/api/gst", gstRoutes);
app.use((req, res) => res.status(404).json({ message: "This endpoint does not exist." }));
app.use(errorHandler);

module.exports = app;
