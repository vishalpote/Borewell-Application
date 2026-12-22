const test = require("node:test");
const assert = require("node:assert/strict");
const { parseLogoPath } = require("../src/services/storage/logoStorage");

test("parses canonical shop logo paths into object storage keys", () => {
  const shopId = "4932884c-15b0-479c-9099-16af930a3a77";
  const filename = "logo-fc9831d3-74aa-4e44-a79e-202a723a2e65.png";
  const parsed = parseLogoPath(`/uploads/shops/${shopId}/${filename}`, shopId);

  assert.deepEqual(parsed, {
    shopId,
    filename,
    objectKey: `shops/${shopId}/${filename}`,
    contentType: "image/png",
  });

  assert.equal(parseLogoPath(`/uploads/shops/${shopId}/${filename}`, "00000000-0000-0000-0000-000000000000"), null);
  assert.equal(parseLogoPath("/uploads/shops/not-a-uuid/logo.png", shopId), null);
});
