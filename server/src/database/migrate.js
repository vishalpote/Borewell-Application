const fs = require("node:fs/promises");
const path = require("node:path");
const sequelize = require("./connection");

async function migrate() {
  await sequelize.query(
    "CREATE TABLE IF NOT EXISTS schema_migrations (name VARCHAR(255) PRIMARY KEY, run_at TIMESTAMPTZ NOT NULL DEFAULT NOW())",
  );
  const migrationDirectory = path.join(__dirname, "migrations");
  const migrations = (await fs.readdir(migrationDirectory))
    .filter((name) => name.endsWith(".sql"))
    .sort();

  for (const migrationName of migrations) {
    const sql = await fs.readFile(path.join(migrationDirectory, migrationName), "utf8");
    const statements = sql.split(";").map((statement) => statement.trim()).filter(Boolean);
    const transaction = await sequelize.transaction();
    try {
      await sequelize.query("SELECT pg_advisory_xact_lock(88421017)", { transaction });
      const [applied] = await sequelize.query(
        "SELECT name FROM schema_migrations WHERE name = :name",
        { replacements: { name: migrationName }, transaction },
      );
      if (applied.length) {
        await transaction.commit();
        continue;
      }
      for (const statement of statements) {
        await sequelize.query(statement, { transaction });
      }
      await sequelize.query(
        "INSERT INTO schema_migrations (name) VALUES (:name)",
        { replacements: { name: migrationName }, transaction },
      );
      await transaction.commit();
      console.log(`Applied database migration ${migrationName}`);
    } catch (error) {
      if (!transaction.finished) await transaction.rollback();
      throw error;
    }
  }
}

if (require.main === module) {
  migrate()
    .then(() => sequelize.close())
    .catch(async (error) => {
      console.error("Database migration failed:", error.message);
      await sequelize.close();
      process.exitCode = 1;
    });
}

module.exports = migrate;
