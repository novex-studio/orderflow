"use server";

import {randomUUID} from "node:crypto";
import {revalidatePath} from "next/cache";
import {redirect} from "next/navigation";
import {z} from "zod";
import {Prisma} from "@prisma/client";
import {prisma} from "@/lib/prisma";
import {getWorkspaceForOrganization,getLocaleValue} from "@/lib/workspace-access";
import {writeAuditLogInTransaction} from "@/lib/audit";

const schema=z.object({name:z.string().trim().min(2).max(80)});
function back(locale:string,error?:string):never {redirect(`/${locale}/products${error?`?error=${error}`:""}`);}
function slugify(value:string) {return value.normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,60);}

export async function createCategory(formData:FormData) {
  const locale=getLocaleValue(formData.get("locale"));
  const workspace=await getWorkspaceForOrganization(String(formData.get("organizationId") ?? ""), "MANAGER");
  if(!workspace) back(locale,"forbidden");
  const parsed=schema.safeParse({name:formData.get("name")});
  if(!parsed.success) back(locale,"invalid-category");
  const base=slugify(parsed.data.name)||"category";
  try {
    await prisma.$transaction(async tx=>{
      const created=await tx.category.create({data:{organizationId:workspace.organization.id,name:parsed.data.name,slug:`${base}-${randomUUID().slice(0,6)}`}});
      await writeAuditLogInTransaction(tx,{organizationId:workspace.organization.id,actor:{id:workspace.session.user.id,name:workspace.session.user.name,email:workspace.session.user.email},action:"CATEGORY_CREATED",entityType:"CATEGORY",entityId:created.id,summary:`Created category ${created.name}`});
    });
  } catch(error) {if(error instanceof Prisma.PrismaClientKnownRequestError&&error.code==="P2002") back(locale,"duplicate-category");throw error;}
  revalidatePath(`/${locale}/products`); back(locale);
}

export async function deleteCategory(formData:FormData) {
  const locale=getLocaleValue(formData.get("locale"));
  const workspace=await getWorkspaceForOrganization(String(formData.get("organizationId") ?? ""), "ADMIN");
  if(!workspace) back(locale,"forbidden");
  const id=String(formData.get("id")??"");
  if(!id) back(locale,"invalid-category");
  try {const deletedCount=await prisma.$transaction(async tx=>{const result=await tx.category.deleteMany({where:{id,organizationId:workspace.organization.id}});if(result.count!==1)return result.count;await writeAuditLogInTransaction(tx,{organizationId:workspace.organization.id,actor:{id:workspace.session.user.id,name:workspace.session.user.name,email:workspace.session.user.email},action:"CATEGORY_DELETED",entityType:"CATEGORY",entityId:id,summary:"Deleted category"});return result.count;});if(deletedCount!==1)back(locale,"notfound");}
  catch(error) {if(error instanceof Prisma.PrismaClientKnownRequestError&&error.code==="P2003") back(locale,"category-used");throw error;}
  revalidatePath(`/${locale}/products`); back(locale);
}
