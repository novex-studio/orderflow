import {after} from "next/server";
import {betterAuth} from "better-auth";
import {prismaAdapter} from "better-auth/adapters/prisma";
import {nextCookies} from "better-auth/next-js";
import {prisma} from "@/lib/prisma";
import {isEmailConfigured, sendEmail} from "@/lib/email";
import {authSecondaryStorage} from "@/lib/auth-secondary-storage";

const authSecret = process.env.BETTER_AUTH_SECRET;
if (process.env.NODE_ENV === "production" && process.env.NEXT_PHASE !== "phase-production-build" && !authSecret) {
  throw new Error("BETTER_AUTH_SECRET must be configured in production");
}
if (process.env.VERCEL_ENV === "production" && process.env.NEXT_PHASE !== "phase-production-build" && !authSecondaryStorage) {
  throw new Error("Upstash Redis must be configured in Vercel Production for shared authentication rate limits");
}
const isConfigured = Boolean(authSecret);
const emailConfigured = isEmailConfigured();
// Preview deployments are test environments: do not block QA accounts on a
// sender-domain verification step. Production keeps verification enabled
// whenever a real email sender is configured.
const emailDeliveryEnabled = emailConfigured && process.env.VERCEL_ENV === "production";

export const auth = betterAuth({
  appName: "OrderFlow",
  baseURL: process.env.BETTER_AUTH_URL || "http://localhost:3000",
  secret: authSecret || "orderflow-local-development-secret-change-before-deploy",
  database: prismaAdapter(prisma, {provider: "postgresql"}),
  ...(authSecondaryStorage ? {secondaryStorage: authSecondaryStorage} : {}),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 10,
    maxPasswordLength: 128,
    requireEmailVerification: emailDeliveryEnabled,
    resetPasswordTokenExpiresIn: 60 * 60,
    revokeSessionsOnPasswordReset: true,
    ...(emailDeliveryEnabled ? {
      sendResetPassword: async ({user, url}: {user: {email: string}; url: string}) => {
        after(async () => {
          try {
            await sendEmail({
              to: user.email,
              subject: "Reset your OrderFlow password",
              text: `We received a request to reset your OrderFlow password. Open this one-time link within one hour:\\n\\n${url}\\n\\nIf you did not request this, you can ignore this email.`
            });
          } catch {
            // Do not expose provider details or account existence through the auth response.
          }
        });
      }
    } : {})
  },
  rateLimit: {
    enabled: true,
    window: 60,
    max: 100,
    storage: authSecondaryStorage ? "secondary-storage" : "memory",
    customRules: {
      "/sign-in/email": {window: 60, max: 5},
      "/sign-up/email": {window: 3600, max: 5},
      "/request-password-reset": {window: 3600, max: 3},
      "/reset-password": {window: 3600, max: 5},
      "/send-verification-email": {window: 3600, max: 3}
    }
  },
  emailVerification: {
    sendVerificationEmail: async ({user, url}) => {
      await sendEmail({
        to: user.email,
        subject: "Verify your OrderFlow email",
        text: `Verify your email address to activate your OrderFlow account:\\n\\n${url}\\n\\nThis link expires in one hour. If you did not create an account, you can ignore this message.`
      });
    },
    sendOnSignUp: emailDeliveryEnabled,
    sendOnSignIn: emailDeliveryEnabled,
    autoSignInAfterVerification: false,
    expiresIn: 60 * 60
  },
  session: {
    expiresIn: 60 * 60 * 24 * 14,
    updateAge: 60 * 60 * 24,
    ...(authSecondaryStorage ? {storeSessionInDatabase: true} : {})
  },
  trustedOrigins: [
    ...(process.env.BETTER_AUTH_TRUSTED_ORIGINS
      ? process.env.BETTER_AUTH_TRUSTED_ORIGINS.split(",").map((origin) => origin.trim()).filter(Boolean)
      : []),
    ...(process.env.BETTER_AUTH_URL ? [new URL(process.env.BETTER_AUTH_URL).origin] : []),
    ...(process.env.VERCEL_ENV === "preview" && process.env.VERCEL_URL
      ? [`https://${process.env.VERCEL_URL}`]
      : []),
  ],
  plugins: [nextCookies()]
});

export function isAuthConfigured() {
  return isConfigured && Boolean(process.env.DATABASE_URL);
}

export {isEmailConfigured};
