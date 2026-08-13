require("dotenv").config({ override: true });

const requiredEnv = ["DATABASE_URL", "JWT_SECRET"];

for (const key of requiredEnv) {
  if (!process.env[key]) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
}

module.exports = {
  port: Number(process.env.PORT) || 3000,
  databaseUrl: process.env.DATABASE_URL,
  jwtSecret: process.env.JWT_SECRET,
  widgetBaseUrl:
    process.env.WIDGET_BASE_URL ||
    `http://localhost:${Number(process.env.PORT) || 3000}`,
};