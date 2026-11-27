import { defineConfig } from "drizzle-kit";

// Load .env when present (Node ≥ 21.7). In Docker the variables come from compose instead.
try {
  process.loadEnvFile(".env");
} catch {
  // no .env file: rely on the real environment
}

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: { url: process.env.DATABASE_URL ?? "" },
  strict: true,
});
