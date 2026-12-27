import {betterAuth} from "better-auth";
import {prismaAdapter} from "better-auth/adapters/prisma";
import {nextCookies} from "better-auth/next-js";
import {prisma} from "@/lib/prisma";

const isConfigured = Boolean(process.env.BETTER_AUTH_SECRET);

export const auth = betterAuth({
  appName: "OrderFlow",
  baseURL: process.env.BETTER_AUTH_URL || "http://localhost:3000",
  secret: process.env.BETTER_AUTH_SECRET || "orderflow-local-development-secret-change-before-deploy",
  database: prismaAdapter(prisma, {provider: "postgresql"}),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 10,
    maxPasswordLength: 128,
    requireEmailVerification: false
  },
  session: {
    expiresIn: 60 * 60 * 24 * 14,
    updateAge: 60 * 60 * 24
  },
  trustedOrigins: process.env.BETTER_AUTH_TRUSTED_ORIGINS
    ? process.env.BETTER_AUTH_TRUSTED_ORIGINS.split(",").map((origin) => origin.trim())
    : [],
  plugins: [nextCookies()]
});

export function isAuthConfigured() {
  return isConfigured && Boolean(process.env.DATABASE_URL);
}
