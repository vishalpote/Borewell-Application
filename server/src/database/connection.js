const { Sequelize } = require("sequelize");
const env = require("../config/env");

function shouldUseSsl() {
  if (env.dbSsl === "true") return true;
  if (env.dbSsl === "false") return false;
  const isLocal = /@(localhost|127\.0\.0\.1)(:|\/)/i.test(env.databaseUrl);
  if (isLocal) return false;
  return (
    /sslmode=(require|verify-ca|verify-full)/i.test(env.databaseUrl)
    || /\.neon\.tech/i.test(env.databaseUrl)
    || env.nodeEnv === "production"
  );
}

const useSsl = shouldUseSsl();

const sequelize = new Sequelize(env.databaseUrl, {
  dialect: "postgres",
  logging: false,
  define: {
    underscored: true,
    timestamps: true,
  },
  ...(useSsl
    ? {
        dialectOptions: {
          ssl: {
            require: true,
            rejectUnauthorized: env.dbSslRejectUnauthorized,
          },
        },
      }
    : {}),
  pool: { max: 10, min: 0, acquire: 30000, idle: 10000 },
});

module.exports = sequelize;
