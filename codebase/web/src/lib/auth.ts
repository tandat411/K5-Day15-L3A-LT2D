// Better Auth (server). Email + password only in the MVP; public sign-up is disabled —
// accounts are created by an admin (or by the seed script in local development).
import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { db, schema } from "@/db";
import { env } from "@/lib/env";
import { writeAudit } from "@/lib/audit";

export const auth = betterAuth({
  secret: env().BETTER_AUTH_SECRET,
  baseURL: env().BETTER_AUTH_URL,
  database: drizzleAdapter(db, {
    provider: "pg",
    usePlural: true, // tables: users, sessions, accounts, verifications
    schema: {
      users: schema.users,
      sessions: schema.sessions,
      accounts: schema.accounts,
      verifications: schema.verifications,
    },
  }),
  advanced: { database: { generateId: "uuid" } },
  emailAndPassword: { enabled: true, disableSignUp: true, minPasswordLength: 10 },
  session: { expiresIn: 60 * 60 * 24 * 7, updateAge: 60 * 60 * 24 }, // 7 days, refreshed daily
  rateLimit: { enabled: true, window: 60, max: 30 },
  databaseHooks: {
    session: {
      create: {
        after: async (session) => {
          await writeAudit({
            actorUserId: session.userId,
            action: "auth.login",
            entityType: "session",
            entityId: session.id,
            ipAddress: session.ipAddress ?? null,
          });
        },
      },
    },
  },
  plugins: [nextCookies()], // must stay last: lets Server Actions set auth cookies
});
