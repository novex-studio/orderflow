"use server";

import {revalidatePath} from "next/cache";
import {redirect} from "next/navigation";
import {getWorkspaceForOrganization,getLocaleValue} from "@/lib/workspace-access";
import {prisma} from "@/lib/prisma";

export async function markNotificationRead(formData:FormData) {
  const locale=getLocaleValue(formData.get("locale"));
  const workspace=await getWorkspaceForOrganization(String(formData.get("organizationId") ?? ""), "VIEWER");
  if(!workspace) redirect(`/${locale}/login`);
  const id=String(formData.get("id")??"");
  if(!id) redirect(`/${locale}/notifications`);
  await prisma.notification.updateMany({
    where:{id,organizationId:workspace.organization.id,recipientMembershipId:workspace.membership.id},
    data:{readAt:new Date()}
  });
  revalidatePath(`/${locale}/notifications`);
  redirect(`/${locale}/notifications`);
}

export async function markAllNotificationsRead(formData:FormData) {
  const locale=getLocaleValue(formData.get("locale"));
  const workspace=await getWorkspaceForOrganization(String(formData.get("organizationId") ?? ""), "VIEWER");
  if(!workspace) redirect(`/${locale}/login`);
  await prisma.notification.updateMany({
    where:{organizationId:workspace.organization.id,recipientMembershipId:workspace.membership.id,readAt:null},
    data:{readAt:new Date()}
  });
  revalidatePath(`/${locale}/notifications`);
  redirect(`/${locale}/notifications`);
}
