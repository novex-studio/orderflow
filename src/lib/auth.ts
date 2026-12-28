import {betterAuth} from "better-auth";
import {prismaAdapter} from "better-auth/adapters/prisma";
import {nextCookies} from "better-auth/next-js";
import {prisma} from "@/lib/prisma";
import {isEmailConfigured, sendEmail} from "@/lib/email";

const isConfigured = Boolean(process.env.BETTER_AUTH_SECRET);
const emailConfigured = isEmailConfigured();

export const auth = betterAuth({
  appName: "OrderFlow",
  baseURL: process.env.BETTER_AUTH_URL || "http://localhost:3000",
  secret: process.env.BETTER_AUTH_SECRET || "orderflow-local-development-secret-change-before-deploy",
  database: prismaAdapter(prisma, {provider: "postgresql"}),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 10,
    maxPasswordLength: 128,
    requireEmailVerification: emailConfigured
  },
  emailVerification: {
    sendVerificationEmail: async ({user, url}) => {
      await sendEmail({
        to: user.email,
        subject: "Verify your OrderFlow email",
        text: `Verify your email address to activate your OrderFlow account:\n\n${url}\n\nThis link expires in one hour. If you did not create an account, you can ignore this message.`
      });
    },
    sendOnSignUp: emailConfigured,
    sendOnSignIn: emailConfigured,
    autoSignInAfterVerification: true,
    expiresIn: 60 * 60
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

export {isEmailConfigured};
