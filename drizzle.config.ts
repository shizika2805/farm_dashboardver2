import "dotenv/config";
import { defineConfig } from "drizzle-kit";

// Uses DATABASE_URL from .env (or the server's environment when deployed). Falls back to the local default.
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/data/db/schema.ts",
  dbCredentials: { url: process.env.DATABASE_URL || "postgresql://postgres:postgres@127.0.0.1:5432/app_db" },
});
