import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { db } from "@/lib/db";

export const auth = betterAuth({
  appName: "VinUni Campus",
  baseURL: process.env.BETTER_AUTH_URL ?? "http://localhost:3000",
  secret: process.env.BETTER_AUTH_SECRET,
  database: prismaAdapter(db, { provider: "postgresql" }),
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false,
    minPasswordLength: 10,
  },
  databaseHooks: {
    user: {
      create: {
        before: async (user) => {
          if (!user.email.toLowerCase().endsWith("@vinuni.edu.vn")) throw new APIError("BAD_REQUEST", { message: "Chỉ chấp nhận email VinUniversity." });
          return { data: user };
        },
        after: async (user) => {
          const studentRole = await db.role.findUnique({ where: { key: "student" } });
          if (studentRole) await db.userRole.upsert({ where: { userId_roleId_scopeType_scopeId: { userId: user.id, roleId: studentRole.id, scopeType: "global", scopeId: "global" } }, create: { userId: user.id, roleId: studentRole.id, scopeType: "global", scopeId: "global" }, update: {} });
        },
      },
    },
  },
  trustedOrigins: ["http://localhost:3000", "http://127.0.0.1:3000"],
  advanced: { cookiePrefix: "vinuni" },
});
