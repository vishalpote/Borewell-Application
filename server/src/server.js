const env = require("./config/env");
const app = require("./app");
const { sequelize } = require("./database/models");
const migrate = require("./database/migrate");

async function start() {
  await sequelize.authenticate();
  await migrate();
  const server = app.listen(env.port, "0.0.0.0", () => {
    console.log(`Borewell Shop API listening on http://0.0.0.0:${env.port}`);
  });
  const shutdown = async () => {
    server.close(async () => {
      await sequelize.close();
      process.exit(0);
    });
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

start().catch((error) => {
  console.error("Unable to start the API:", error.message);
  process.exitCode = 1;
});
