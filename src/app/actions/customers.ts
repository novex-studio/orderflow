"use server";

import {revalidatePath} from "next/cache";
import {redirect} from "next/navigation";
import {z} from "zod";
import {Prisma} from "@prisma/client";
import {prisma} from "@/lib/prisma";
import {getWorkspaceForOrganization, getLocaleValue} from "@/lib/workspace-access";
import {writeAuditLog} from "@/lib/audit";

const customerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254).optional().or(z.literal("")),
  phone: z.string().trim().max(40).optional(),
  notes: z.string().trim().max(1000).optional()
});

function back(locale: string, error?: string): never {
  redirect(`/${locale}/customers${error ? `?error=${error}` : ""}`);
}

export async function createCustomer(formData: FormData) {
  const locale = getLocaleValue(formData.get("locale"));
  const workspace = await getWorkspaceForOrganization(String(formData.get("organizationId") ?? ""), "MANAGER");
  if (!workspace) back(locale, "forbidden");
  const parsed = customerSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email") || "",
    phone: formData.get("phone") || undefined,
    notes: formData.get("notes") || undefined
  });
  if (!parsed.success) back(locale, "invalid");

  const created = await prisma.customer.create({
    data: {
      organizationId: workspace.organization.id,
      name: parsed.data.name,
      email: parsed.data.email || null,
      phone: parsed.data.phone || null,
      notes: parsed.data.notes || null
    }
  });
  await writeAuditLog({organizationId:workspace.organization.id,actor:{id:workspace.session.user.id,name:workspace.session.user.name,email:workspace.session.user.email},action:"CUSTOMER_CREATED",entityType:"CUSTOMER",entityId:created.id,summary:`Created customer ${created.name}`});
  revalidatePath(`/${locale}/customers`);
  back(locale);
}

export async function updateCustomer(formData: FormData) {
  const locale = getLocaleValue(formData.get("locale"));
  const workspace = await getWorkspaceForOrganization(String(formData.get("organizationId") ?? ""), "MANAGER");
  if (!workspace) back(locale, "forbidden");
  const id = String(formData.get("id") ?? "");
  const parsed = customerSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email") || "",
    phone: formData.get("phone") || undefined,
    notes: formData.get("notes") || undefined
  });
  if (!id || !parsed.success) back(locale, "invalid");

  const result = await prisma.customer.updateMany({
    where: {id, organizationId: workspace.organization.id},
    data: {
      name: parsed.data.name,
      email: parsed.data.email || null,
      phone: parsed.data.phone || null,
      notes: parsed.data.notes || null
    }
  });
  if (result.count !== 1) back(locale, "notfound");
  await writeAuditLog({organizationId:workspace.organization.id,actor:{id:workspace.session.user.id,name:workspace.session.user.name,email:workspace.session.user.email},action:"CUSTOMER_UPDATED",entityType:"CUSTOMER",entityId:id,summary:"Updated customer"});
  revalidatePath(`/${locale}/customers`);
  back(locale);
}

export async function deleteCustomer(formData: FormData) {
  const locale = getLocaleValue(formData.get("locale"));
  const workspace = await getWorkspaceForOrganization(String(formData.get("organizationId") ?? ""), "ADMIN");
  if (!workspace) back(locale, "forbidden");
  const id = String(formData.get("id") ?? "");
  if (!id) back(locale, "invalid");
  let result: Prisma.BatchPayload;
  try {
    result = await prisma.customer.deleteMany({where: {id, organizationId: workspace.organization.id}});
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") back(locale, "used");
    throw error;
  }
  if (result.count !== 1) back(locale, "notfound");
  await writeAuditLog({organizationId:workspace.organization.id,actor:{id:workspace.session.user.id,name:workspace.session.user.name,email:workspace.session.user.email},action:"CUSTOMER_DELETED",entityType:"CUSTOMER",entityId:id,summary:"Deleted customer"});
  revalidatePath(`/${locale}/customers`);
  back(locale);
}
