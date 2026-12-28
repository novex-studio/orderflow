"use server";

import {revalidatePath} from "next/cache";
import {redirect} from "next/navigation";
import {z} from "zod";
import {Prisma} from "@prisma/client";
import {prisma} from "@/lib/prisma";
import {getWorkspaceForOrganization,getLocaleValue,parseMinorUnits} from "@/lib/workspace-access";
import {writeAuditLogInTransaction} from "@/lib/audit";

const productSchema=z.object({
  name:z.string().trim().min(2).max(120),
  description:z.string().trim().max(1000).optional(),
  sku:z.string().trim().max(64).optional(),
  categoryId:z.string().optional(),
  active:z.boolean()
});
function back(locale:string,error?:string):never {redirect(`/${locale}/products${error?`?error=${error}`:""}`);}

export async function createProduct(formData:FormData) {
  const locale=getLocaleValue(formData.get("locale"));
  const workspace=await getWorkspaceForOrganization(String(formData.get("organizationId") ?? ""), "MANAGER");
  if(!workspace) back(locale,"forbidden");
  const parsed=productSchema.safeParse({name:formData.get("name"),description:formData.get("description")||undefined,sku:formData.get("sku")||undefined,categoryId:formData.get("categoryId")||undefined,active:formData.get("active")==="on"});
  const priceAmount=parseMinorUnits(formData.get("price"));
  if(!parsed.success||priceAmount===null||priceAmount<=0) back(locale,"invalid");
  if(parsed.data.categoryId) {
    const category=await prisma.category.findFirst({where:{id:parsed.data.categoryId,organizationId:workspace.organization.id},select:{id:true}});
    if(!category) back(locale,"category");
  }
  try {
    await prisma.$transaction(async tx => {
      const created=await tx.product.create({data:{organizationId:workspace.organization.id,name:parsed.data.name,description:parsed.data.description||null,sku:parsed.data.sku||null,categoryId:parsed.data.categoryId||null,priceAmount,currency:workspace.organization.currency,active:parsed.data.active}});
      await writeAuditLogInTransaction(tx,{organizationId:workspace.organization.id,actor:{id:workspace.session.user.id,name:workspace.session.user.name,email:workspace.session.user.email},action:"PRODUCT_CREATED",entityType:"PRODUCT",entityId:created.id,summary:`Created product ${created.name}`});
    });
  } catch(error) {if(error instanceof Prisma.PrismaClientKnownRequestError&&error.code==="P2002") back(locale,"duplicate");throw error;}
  revalidatePath(`/${locale}/products`); back(locale);
}

export async function updateProduct(formData:FormData) {
  const locale=getLocaleValue(formData.get("locale"));
  const workspace=await getWorkspaceForOrganization(String(formData.get("organizationId") ?? ""), "MANAGER");
  if(!workspace) back(locale,"forbidden");
  const id=String(formData.get("id")??"");
  const parsed=productSchema.safeParse({name:formData.get("name"),description:formData.get("description")||undefined,sku:formData.get("sku")||undefined,categoryId:formData.get("categoryId")||undefined,active:formData.get("active")==="on"});
  const priceAmount=parseMinorUnits(formData.get("price"));
  if(!id||!parsed.success||priceAmount===null||priceAmount<=0) back(locale,"invalid");
  if(parsed.data.categoryId) {
    const category=await prisma.category.findFirst({where:{id:parsed.data.categoryId,organizationId:workspace.organization.id},select:{id:true}});
    if(!category) back(locale,"category");
  }
  let updatedCount=0;
  try {
    updatedCount=await prisma.$transaction(async tx => {
      const result=await tx.product.updateMany({where:{id,organizationId:workspace.organization.id},data:{name:parsed.data.name,description:parsed.data.description||null,sku:parsed.data.sku||null,categoryId:parsed.data.categoryId||null,priceAmount,active:parsed.data.active}});
      if(result.count!==1) return result.count;
      await writeAuditLogInTransaction(tx,{organizationId:workspace.organization.id,actor:{id:workspace.session.user.id,name:workspace.session.user.name,email:workspace.session.user.email},action:"PRODUCT_UPDATED",entityType:"PRODUCT",entityId:id,summary:"Updated product"});
      return result.count;
    });
  } catch(error) {if(error instanceof Prisma.PrismaClientKnownRequestError&&error.code==="P2002") back(locale,"duplicate");throw error;}
  if(updatedCount!==1) back(locale,"notfound");
  revalidatePath(`/${locale}/products`); back(locale);
}

export async function deleteProduct(formData:FormData) {
  const locale=getLocaleValue(formData.get("locale"));
  const workspace=await getWorkspaceForOrganization(String(formData.get("organizationId") ?? ""), "ADMIN");
  if(!workspace) back(locale,"forbidden");
  const id=String(formData.get("id")??"");
  if(!id) back(locale,"invalid");
  let deletedCount=0;
  try {
    deletedCount=await prisma.$transaction(async tx => {
      const result=await tx.product.deleteMany({where:{id,organizationId:workspace.organization.id}});
      if(result.count!==1) return result.count;
      await writeAuditLogInTransaction(tx,{organizationId:workspace.organization.id,actor:{id:workspace.session.user.id,name:workspace.session.user.name,email:workspace.session.user.email},action:"PRODUCT_DELETED",entityType:"PRODUCT",entityId:id,summary:"Deleted product"});
      return result.count;
    });
  } catch(error) {if(error instanceof Prisma.PrismaClientKnownRequestError&&error.code==="P2003") back(locale,"used");throw error;}
  if(deletedCount!==1) back(locale,"notfound");
  revalidatePath(`/${locale}/products`); back(locale);
}
