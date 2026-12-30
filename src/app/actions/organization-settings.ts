"use server";

import {revalidatePath} from "next/cache";
import {z} from "zod";
import {prisma} from "@/lib/prisma";
import {getActiveWorkspace} from "@/lib/workspace-access";
import {isSupportedTwoDecimalCurrency, isValidTimeZone} from "@/lib/organization-settings";

const settingsSchema = z.object({
  locale: z.enum(["en", "ru"]),
  currency: z.string().refine(isSupportedTwoDecimalCurrency, "UNSUPPORTED_CURRENCY"),
  timezone: z.string().refine(isValidTimeZone, "INVALID_TIMEZONE")
});

export async function updateOrganizationSettings(input: unknown) {
  const parsed = settingsSchema.safeParse(input);
  if (!parsed.success) return {ok: false as const, error: "INVALID_INPUT"};

  const workspace = await getActiveWorkspace("ADMIN");
  if (!workspace) return {ok: false as const, error: "FORBIDDEN"};

  try {
    await prisma.organization.update({
      where: {id: workspace.organization.id},
      data: parsed.data
    });
    revalidatePath("/ru/settings");
    revalidatePath("/en/settings");
    revalidatePath("/ru");
    revalidatePath("/en");
    return {ok: true as const};
  } catch (error) {
    console.error("[updateOrganizationSettings] failed", error);
    return {ok: false as const, error: "UPDATE_FAILED"};
  }
}
