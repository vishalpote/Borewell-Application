const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const app = require("../src/app");

test("unknown API paths return a not-found response", async () => {
  const server = app.listen(0, "127.0.0.1");
  try {
    await new Promise((resolve, reject) => {
      server.once("listening", resolve);
      server.once("error", reject);
    });
    const response = await new Promise((resolve, reject) => {
      const request = http.get(`http://127.0.0.1:${server.address().port}/not-a-route`, resolve);
      request.on("error", reject);
    });
    const body = await new Promise((resolve, reject) => {
      let value = "";
      response.setEncoding("utf8");
      response.on("data", (chunk) => { value += chunk; });
      response.on("end", () => resolve(value));
      response.on("error", reject);
    });
    assert.equal(response.statusCode, 404);
    assert.deepEqual(JSON.parse(body), { message: "This endpoint does not exist." });
  } finally {
    if (server.listening) {
      await new Promise((resolve) => server.close(resolve));
    }
  }
});
