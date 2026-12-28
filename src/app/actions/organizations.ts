"use server";

import {randomUUID} from "node:crypto";
import {z} from "zod";
import {auth} from "@/lib/auth";
import {prisma} from "@/lib/prisma";
import {cookies, headers} from "next/headers";
import {ACTIVE_WORKSPACE_COOKIE} from "@/lib/workspace-context";
import {isSupportedTwoDecimalCurrency, isValidTimeZone} from "@/lib/organization-settings";

const createOrganizationSchema = z.object({
  name: z.string().trim().min(2).max(80),
  locale: z.enum(["en", "ru"]).default("en"),
  currency: z.string().refine(isSupportedTwoDecimalCurrency, "Unsupported currency or minor-unit precision").default("USD"),
  timezone: z.string().refine(isValidTimeZone, "Invalid IANA time zone").default("UTC")
});

export async function createOrganization(input: unknown) {
  const parsed = createOrganizationSchema.safeParse(input);
  if (!parsed.success) {
    return {ok: false as const, error: "INVALID_INPUT"};
  }

  const session = await auth.api.getSession({headers: await headers()});
  if (!session) return {ok: false as const, error: "UNAUTHORIZED"};

  const name = parsed.data.name;
  const baseSlug = name
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48) || "workspace";
  const slug = `${baseSlug}-${randomUUID().slice(0, 8)}`;

  const organization = await prisma.$transaction(async (tx) => {
    const created = await tx.organization.create({
      data: {
        name,
        slug,
        locale: parsed.data.locale,
        currency: parsed.data.currency,
        timezone: parsed.data.timezone
      }
    });

    await tx.membership.create({
      data: {
        organizationId: created.id,
        userId: session.user.id,
        role: "OWNER"
      }
    });

    return created;
  });

  const cookieStore = await cookies();
  cookieStore.set(ACTIVE_WORKSPACE_COOKIE, organization.id, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30
  });

  return {ok: true as const, organization: {id: organization.id, name: organization.name, slug: organization.slug}};
}
