const test = require("node:test");
const assert = require("node:assert/strict");
const {
  formatUserCode,
  isValidUserCode,
  allocateNextUserCode,
} = require("../src/utils/userCode");

test("formats sequential 4-character X-prefixed user codes", () => {
  assert.equal(formatUserCode(1), "X001");
  assert.equal(formatUserCode(2), "X002");
  assert.equal(formatUserCode(15), "X015");
  assert.equal(formatUserCode(999), "X999");
  assert.equal(formatUserCode(1000), "X1000");
  assert.throws(() => formatUserCode(0));
});

test("validates sequential user code format", () => {
  assert.equal(isValidUserCode("X001"), true);
  assert.equal(isValidUserCode("x002"), true);
  assert.equal(isValidUserCode("X1000"), true);
  assert.equal(isValidUserCode("X01"), false);
  assert.equal(isValidUserCode("A001"), false);
  assert.equal(isValidUserCode(""), false);
});

test("allocates monotonically increasing sequential user code without collisions", async () => {
  let setvalArgs = null;
  const fakeSequelize = {
    where: (fn, val) => ({ fn, val }),
    fn: (name, col) => ({ name, col }),
    col: (name) => name,
    async query(sql, options) {
      if (sql.includes("nextval")) {
        return [[{ next_num: 2 }]];
      }
      if (sql.includes("MAX(SUBSTRING")) {
        return [[{ max_num: 2 }]];
      }
      if (sql.includes("setval")) {
        setvalArgs = options?.replacements;
        return [[{ setval: options?.replacements?.num }]];
      }
      return [[]];
    },
  };

  const taken = new Set(["x003"]);
  const fakeUserModel = {
    async findOne({ where }) {
      return taken.has(where.val) ? { id: "existing" } : null;
    },
  };

  const code = await allocateNextUserCode({
    sequelize: fakeSequelize,
    User: fakeUserModel,
    transaction: {},
  });

  assert.equal(code, "X004");
  assert.deepEqual(setvalArgs, { num: 4 });
});
