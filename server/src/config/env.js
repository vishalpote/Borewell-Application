require("dotenv").config();

const required = ["DATABASE_URL", "JWT_SECRET"];
const missing = required.filter((key) => !process.env[key]);
if (missing.length) {
  throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
}
if (process.env.JWT_SECRET.length < 32) {
  throw new Error("JWT_SECRET must contain at least 32 characters.");
}

const frontendOrigins = String(process.env.FRONTEND_ORIGIN || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const supabaseUrl = String(process.env.SUPABASE_URL || "").trim().replace(/\/+$/, "");
const supabaseServiceRoleKey = String(process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
const storageProvider = String(
  process.env.STORAGE_PROVIDER || (supabaseUrl && supabaseServiceRoleKey ? "supabase" : "local"),
).trim().toLowerCase();

module.exports = {
  nodeEnv: process.env.NODE_ENV || "development",
  port: Number(process.env.PORT) || 6000,
  databaseUrl: process.env.DATABASE_URL,
  dbSsl: process.env.DB_SSL,
  dbSslRejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== "false",
  jwtSecret: process.env.JWT_SECRET,
  frontendOrigin: frontendOrigins[0] || "http://localhost:5173",
  frontendOrigins,
  storage: {
    provider: storageProvider,
    supabaseUrl,
    supabaseServiceRoleKey,
    supabaseBucket: String(process.env.SUPABASE_STORAGE_BUCKET || "shop-assets").trim(),
  },
};
