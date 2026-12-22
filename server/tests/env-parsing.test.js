const test = require("node:test");
const assert = require("node:assert/strict");
const { _helpers } = require("../src/config/env");

test("normalizes quoted and prefixed DATABASE_URL strings safely", () => {
  const expected = "postgresql://user:pass@ep-demo.ap-southeast-1.aws.neon.tech/neondb?sslmode=require";
  assert.equal(_helpers.cleanDatabaseUrl(`"${expected}"`), expected);
  assert.equal(_helpers.cleanDatabaseUrl(`'${expected}'`), expected);
  assert.equal(_helpers.cleanDatabaseUrl(`DATABASE_URL="${expected}"`), expected);
  assert.equal(_helpers.cleanDatabaseUrl(`psql '${expected}'`), expected);
  assert.equal(_helpers.stripQuotes('  "us-east-1"  '), "us-east-1");
});
