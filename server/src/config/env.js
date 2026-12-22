require("dotenv").config();

function stripQuotes(raw) {
  let val = String(raw || "").trim();
  while (
    val.length >= 2 &&
    ((val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'")))
  ) {
    val = val.slice(1, -1).trim();
  }
  return val;
}

function cleanDatabaseUrl(raw) {
  let val = stripQuotes(raw);
  if (/^DATABASE_URL\s*=/i.test(val)) {
    val = stripQuotes(val.replace(/^DATABASE_URL\s*=/i, ""));
  }
  if (/^psql\s+/i.test(val)) {
    val = stripQuotes(val.replace(/^psql\s+/i, ""));
  }
  return val;
}

const rawDatabaseUrl = cleanDatabaseUrl(process.env.DATABASE_URL);
const jwtSecret = stripQuotes(process.env.JWT_SECRET);

const missing = [];
if (!rawDatabaseUrl) missing.push("DATABASE_URL");
if (!jwtSecret) missing.push("JWT_SECRET");
if (missing.length) {
  throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
}

let parsedDbUrl;
try {
  parsedDbUrl = new URL(rawDatabaseUrl);
} catch {
  throw new Error("DATABASE_URL must be a valid postgres:// or postgresql:// connection URL (without quotes or psql prefix).");
}
if (!/^postgres(ql)?:$/i.test(parsedDbUrl.protocol)) {
  throw new Error(`DATABASE_URL must start with postgres:// or postgresql:// (received ${parsedDbUrl.protocol || "none"}).`);
}

if (jwtSecret.length < 32) {
  throw new Error("JWT_SECRET must contain at least 32 characters.");
}

const frontendOrigins = stripQuotes(process.env.FRONTEND_ORIGIN || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const supabaseUrl = stripQuotes(process.env.SUPABASE_URL || "").replace(/\/+$/, "");
const supabaseServiceRoleKey = stripQuotes(process.env.SUPABASE_SERVICE_ROLE_KEY || "");

const s3Endpoint = stripQuotes(process.env.S3_ENDPOINT || process.env.AWS_ENDPOINT_URL_S3 || "").replace(/\/+$/, "");
const s3Region = stripQuotes(process.env.S3_REGION || process.env.AWS_REGION || "us-east-1");
const s3AccessKeyId = stripQuotes(process.env.S3_ACCESS_KEY_ID || process.env.AWS_ACCESS_KEY_ID || "");
const s3SecretAccessKey = stripQuotes(process.env.S3_SECRET_ACCESS_KEY || process.env.AWS_SECRET_ACCESS_KEY || "");
const s3Bucket = stripQuotes(process.env.S3_BUCKET || "uploads");

let defaultStorageProvider = "local";
if (s3Endpoint && s3AccessKeyId && s3SecretAccessKey) {
  defaultStorageProvider = "s3";
} else if (supabaseUrl && supabaseServiceRoleKey) {
  defaultStorageProvider = "supabase";
}

const storageProvider = stripQuotes(process.env.STORAGE_PROVIDER || defaultStorageProvider).toLowerCase();

module.exports = {
  nodeEnv: stripQuotes(process.env.NODE_ENV || "development"),
  port: Number(stripQuotes(process.env.PORT)) || 6000,
  databaseUrl: rawDatabaseUrl,
  dbSsl: stripQuotes(process.env.DB_SSL || ""),
  dbSslRejectUnauthorized: stripQuotes(process.env.DB_SSL_REJECT_UNAUTHORIZED || "") !== "false",
  jwtSecret,
  frontendOrigin: frontendOrigins[0] || "http://localhost:5173",
  frontendOrigins,
  storage: {
    provider: storageProvider,
    supabaseUrl,
    supabaseServiceRoleKey,
    supabaseBucket: stripQuotes(process.env.SUPABASE_STORAGE_BUCKET || "shop-assets"),
    s3Endpoint,
    s3Region,
    s3AccessKeyId,
    s3SecretAccessKey,
    s3Bucket,
  },
  _helpers: { stripQuotes, cleanDatabaseUrl },
};
