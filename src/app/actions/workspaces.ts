"use server";

import {cookies, headers} from "next/headers";
import {redirect} from "next/navigation";
import {auth} from "@/lib/auth";
import {prisma} from "@/lib/prisma";
import {ACTIVE_WORKSPACE_COOKIE} from "@/lib/workspace-context";

export async function switchWorkspace(formData: FormData) {
  const organizationId = String(formData.get("organizationId") ?? "").trim();
  const localeValue = String(formData.get("locale") ?? "en");
  const locale = localeValue === "ru" ? "ru" : "en";

  if (!organizationId) redirect(`/${locale}/workspaces/new`);

  const session = await auth.api.getSession({headers: await headers()});
  if (!session) redirect(`/${locale}/login`);

  const membership = await prisma.membership.findUnique({
    where: {
      organizationId_userId: {
        organizationId,
        userId: session.user.id
      }
    },
    select: {id: true}
  });

  if (!membership) throw new Error("FORBIDDEN");

  const cookieStore = await cookies();
  cookieStore.set(ACTIVE_WORKSPACE_COOKIE, organizationId, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30
  });

  redirect(`/${locale}`);
}
