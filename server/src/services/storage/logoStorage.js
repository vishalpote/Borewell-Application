const fs = require("node:fs");
const fsp = require("node:fs/promises");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} = require("@aws-sdk/client-s3");
const env = require("../../config/env");

const LOCAL_UPLOAD_ROOT = path.resolve(__dirname, "../../../uploads/shops");

let cachedS3Client = null;
function getS3Client() {
  if (!env.storage.s3Endpoint || !env.storage.s3AccessKeyId || !env.storage.s3SecretAccessKey) {
    throw new Error("S3 storage requires AWS_ENDPOINT_URL_S3, AWS_ACCESS_KEY_ID, and AWS_SECRET_ACCESS_KEY.");
  }
  if (!cachedS3Client) {
    cachedS3Client = new S3Client({
      region: env.storage.s3Region || "us-east-1",
      endpoint: env.storage.s3Endpoint,
      credentials: {
        accessKeyId: env.storage.s3AccessKeyId,
        secretAccessKey: env.storage.s3SecretAccessKey,
      },
      forcePathStyle: true,
    });
  }
  return cachedS3Client;
}

function parseLogoPath(logoUrl, shopId) {
  const match = /^\/uploads\/shops\/([0-9a-f-]{36})\/(logo(?:-[0-9a-f-]{36})?\.(?:png|jpe?g))$/i.exec(logoUrl || "");
  if (!match || (shopId && match[1] !== shopId)) return null;
  return {
    shopId: match[1],
    filename: match[2],
    objectKey: `shops/${match[1]}/${match[2]}`,
    contentType: match[2].toLowerCase().endsWith(".png") ? "image/png" : "image/jpeg",
  };
}

function encodeObjectKey(objectKey) {
  return objectKey.split("/").map(encodeURIComponent).join("/");
}

function assertSupabaseConfigured() {
  if (!env.storage.supabaseUrl || !env.storage.supabaseServiceRoleKey) {
    throw new Error("Persistent storage requires SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.");
  }
}

function supabaseHeaders(extra = {}) {
  return {
    Authorization: `Bearer ${env.storage.supabaseServiceRoleKey}`,
    apikey: env.storage.supabaseServiceRoleKey,
    ...extra,
  };
}

async function uploadToS3({ objectKey, buffer, contentType }) {
  const client = getS3Client();
  await client.send(
    new PutObjectCommand({
      Bucket: env.storage.s3Bucket,
      Key: objectKey,
      Body: buffer,
      ContentType: contentType,
      CacheControl: "private, max-age=0",
    }),
  );
}

async function downloadFromS3({ objectKey }) {
  const client = getS3Client();
  try {
    const response = await client.send(
      new GetObjectCommand({
        Bucket: env.storage.s3Bucket,
        Key: objectKey,
      }),
    );
    const bytes = await response.Body.transformToByteArray();
    return Buffer.from(bytes);
  } catch (error) {
    if (error?.name === "NoSuchKey" || error?.$metadata?.httpStatusCode === 404) {
      return null;
    }
    throw error;
  }
}

async function deleteFromS3({ objectKey }) {
  const client = getS3Client();
  await client.send(
    new DeleteObjectCommand({
      Bucket: env.storage.s3Bucket,
      Key: objectKey,
    }),
  ).catch(() => {});
}

async function uploadToSupabase({ objectKey, buffer, contentType }) {
  assertSupabaseConfigured();
  const bucket = encodeURIComponent(env.storage.supabaseBucket);
  const url = `${env.storage.supabaseUrl}/storage/v1/object/${bucket}/${encodeObjectKey(objectKey)}`;
  const response = await fetch(url, {
    method: "POST",
    headers: supabaseHeaders({
      "Content-Type": contentType,
      "x-upsert": "true",
      "Cache-Control": "private, max-age=0",
    }),
    body: buffer,
  });
  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(`Object storage upload failed (${response.status}): ${text.slice(0, 200)}`);
  }
}

async function downloadFromSupabase({ objectKey }) {
  assertSupabaseConfigured();
  const bucket = encodeURIComponent(env.storage.supabaseBucket);
  const url = `${env.storage.supabaseUrl}/storage/v1/object/authenticated/${bucket}/${encodeObjectKey(objectKey)}`;
  const response = await fetch(url, {
    method: "GET",
    headers: supabaseHeaders(),
  });
  if (response.status === 404 || response.status === 400) {
    return null;
  }
  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(`Object storage read failed (${response.status}): ${text.slice(0, 200)}`);
  }
  const arrayBuffer = await response.arrayBuffer();
  return Buffer.from(arrayBuffer);
}

async function deleteFromSupabase({ objectKey }) {
  assertSupabaseConfigured();
  const bucket = encodeURIComponent(env.storage.supabaseBucket);
  const url = `${env.storage.supabaseUrl}/storage/v1/object/${bucket}`;
  await fetch(url, {
    method: "DELETE",
    headers: supabaseHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ prefixes: [objectKey] }),
  }).catch(() => {});
}

async function saveLogo({ shopId, mimetype, buffer, previousLogoUrl }) {
  const extension = mimetype === "image/png" ? "png" : "jpg";
  const contentType = mimetype === "image/png" ? "image/png" : "image/jpeg";
  const filename = `logo-${randomUUID()}.${extension}`;
  const logoUrl = `/uploads/shops/${shopId}/${filename}`;
  const objectKey = `shops/${shopId}/${filename}`;

  if (env.storage.provider === "s3") {
    await uploadToS3({ objectKey, buffer, contentType });
    const prev = parseLogoPath(previousLogoUrl, shopId);
    if (prev && prev.objectKey !== objectKey) {
      await deleteFromS3({ objectKey: prev.objectKey });
    }
    return { logoUrl, objectKey };
  }

  if (env.storage.provider === "supabase") {
    await uploadToSupabase({ objectKey, buffer, contentType });
    const prev = parseLogoPath(previousLogoUrl, shopId);
    if (prev && prev.objectKey !== objectKey) {
      await deleteFromSupabase({ objectKey: prev.objectKey });
    }
    return { logoUrl, objectKey };
  }

  const directory = path.join(LOCAL_UPLOAD_ROOT, shopId);
  await fsp.mkdir(directory, { recursive: true });
  await fsp.writeFile(path.join(directory, filename), buffer);
  const prev = parseLogoPath(previousLogoUrl, shopId);
  if (prev && prev.filename !== filename) {
    await fsp.unlink(path.join(LOCAL_UPLOAD_ROOT, shopId, prev.filename)).catch(() => {});
  }
  return { logoUrl, objectKey };
}

async function readLogo({ logoUrl, shopId }) {
  const parsed = parseLogoPath(logoUrl, shopId);
  if (!parsed) return null;

  if (env.storage.provider === "s3") {
    const buffer = await downloadFromS3({ objectKey: parsed.objectKey });
    if (buffer) return { buffer, contentType: parsed.contentType };
  }

  if (env.storage.provider === "supabase") {
    const buffer = await downloadFromSupabase({ objectKey: parsed.objectKey });
    if (buffer) return { buffer, contentType: parsed.contentType };
  }

  const localPath = path.join(LOCAL_UPLOAD_ROOT, parsed.shopId, parsed.filename);
  if (!fs.existsSync(localPath)) return null;
  const buffer = await fsp.readFile(localPath);
  return { buffer, contentType: parsed.contentType };
}

module.exports = {
  LOCAL_UPLOAD_ROOT,
  parseLogoPath,
  uploadToS3,
  downloadFromS3,
  uploadToSupabase,
  saveLogo,
  readLogo,
};
