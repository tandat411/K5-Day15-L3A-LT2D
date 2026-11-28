// Server-side environment, validated once with Zod. Import only from server code.
import { z } from "zod";

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().url(),
  BETTER_AUTH_SECRET: z.string().min(32, "BETTER_AUTH_SECRET phải dài ≥ 32 ký tự"),
  BETTER_AUTH_URL: z.string().url().default("http://localhost:3000"),

  // Storage: "local" writes to ./uploads (no Docker needed); "s3" uses MinIO / R2 / S3.
  STORAGE_DRIVER: z.enum(["local", "s3"]).default("local"),
  LOCAL_UPLOAD_DIR: z.string().default("./uploads"),
  S3_ENDPOINT: z.string().url().optional(),
  S3_REGION: z.string().default("us-east-1"),
  S3_BUCKET: z.string().default("vinuni-schedule"),
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),
  S3_FORCE_PATH_STYLE: z
    .enum(["true", "false"])
    .default("true")
    .transform((v) => v === "true"),

  // Encrypts integration OAuth tokens at rest (32 bytes, base64: `npm run secret`).
  INTEGRATION_TOKEN_KEY: z.string().optional(),
  // Integrations (empty = shown as "chưa cấu hình" on /admin/integrations)
  MICROSOFT_CLIENT_ID: z.string().optional(),
  MICROSOFT_CLIENT_SECRET: z.string().optional(),
  MICROSOFT_TENANT_ID: z.string().default("common"),
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  DISCORD_BOT_TOKEN: z.string().optional(),
  DISCORD_GUILD_ID: z.string().optional(),
  // Web push (server side). The browser config lives in NEXT_PUBLIC_FIREBASE_*.
  FIREBASE_SERVICE_ACCOUNT_JSON: z.string().optional(),
  // Schedule assistant ("Hỏi lịch"). fake = no API call, the code-built answer is used.
  MODEL_PROVIDER: z.enum(["fake", "gemini", "openai", "anthropic"]).default("fake"),
  MODEL_NAME: z.string().optional(),
  MODEL_API_KEY: z.string().optional(),
  // Gateway for pre-class lessons (preclass-online.com via Make / Zapier / Apps Script). Empty = gateway off.
  PRECLASS_WEBHOOK_SECRET: z.string().min(16, "PRECLASS_WEBHOOK_SECRET cần ≥ 16 ký tự").optional().or(z.literal("")),
  ASSISTANT_DAILY_LIMIT: z.coerce.number().int().min(1).max(500).default(20),
});

export type Env = z.infer<typeof schema>;

export function parseEnv(source: Record<string, string | undefined>): Env {
  const parsed = schema.safeParse(source);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`).join("\n");
    throw new Error(`Biến môi trường không hợp lệ (xem .env.example):\n${issues}`);
  }
  const env = parsed.data;
  if (env.STORAGE_DRIVER === "s3" && (!env.S3_ENDPOINT || !env.S3_ACCESS_KEY_ID || !env.S3_SECRET_ACCESS_KEY)) {
    throw new Error("STORAGE_DRIVER=s3 cần S3_ENDPOINT, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY");
  }
  return env;
}

let cached: Env | undefined;
export function env(): Env {
  cached ??= parseEnv(process.env);
  return cached;
}
