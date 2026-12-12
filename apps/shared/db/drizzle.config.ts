import { existsSync } from "node:fs";
import { defineConfig } from "drizzle-kit";

// single root env
if (existsSync("../../../.env")) process.loadEnvFile("../../../.env");

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/schema.ts",
  out: "./drizzle",
  dbCredentials: { url: process.env.DATABASE_URL! },
});
