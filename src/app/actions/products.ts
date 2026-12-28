"use server";

import {revalidatePath} from "next/cache";
import {redirect} from "next/navigation";
import {z} from "zod";
import {Prisma} from "@prisma/client";
import {prisma} from "@/lib/prisma";
import {getWorkspaceForOrganization,getLocaleValue,parseMinorUnits} from "@/lib/workspace-access";
import {writeAuditLog} from "@/lib/audit";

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
    const created=await prisma.product.create({data:{organizationId:workspace.organization.id,name:parsed.data.name,description:parsed.data.description||null,sku:parsed.data.sku||null,categoryId:parsed.data.categoryId||null,priceAmount,currency:workspace.organization.currency,active:parsed.data.active}});
    await writeAuditLog({organizationId:workspace.organization.id,actor:{id:workspace.session.user.id,name:workspace.session.user.name,email:workspace.session.user.email},action:"PRODUCT_CREATED",entityType:"PRODUCT",entityId:created.id,summary:`Created product ${created.name}`});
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
  let result:Prisma.BatchPayload;
  try {
    result=await prisma.product.updateMany({where:{id,organizationId:workspace.organization.id},data:{name:parsed.data.name,description:parsed.data.description||null,sku:parsed.data.sku||null,categoryId:parsed.data.categoryId||null,priceAmount,active:parsed.data.active}});
  } catch(error) {if(error instanceof Prisma.PrismaClientKnownRequestError&&error.code==="P2002") back(locale,"duplicate");throw error;}
  if(result.count!==1) back(locale,"notfound");
  await writeAuditLog({organizationId:workspace.organization.id,actor:{id:workspace.session.user.id,name:workspace.session.user.name,email:workspace.session.user.email},action:"PRODUCT_UPDATED",entityType:"PRODUCT",entityId:id,summary:"Updated product"});
  revalidatePath(`/${locale}/products`); back(locale);
}

export async function deleteProduct(formData:FormData) {
  const locale=getLocaleValue(formData.get("locale"));
  const workspace=await getWorkspaceForOrganization(String(formData.get("organizationId") ?? ""), "ADMIN");
  if(!workspace) back(locale,"forbidden");
  const id=String(formData.get("id")??"");
  if(!id) back(locale,"invalid");
  let result:Prisma.BatchPayload;
  try {result=await prisma.product.deleteMany({where:{id,organizationId:workspace.organization.id}});}
  catch(error) {if(error instanceof Prisma.PrismaClientKnownRequestError&&error.code==="P2003") back(locale,"used");throw error;}
  if(result.count!==1) back(locale,"notfound");
  await writeAuditLog({organizationId:workspace.organization.id,actor:{id:workspace.session.user.id,name:workspace.session.user.name,email:workspace.session.user.email},action:"PRODUCT_DELETED",entityType:"PRODUCT",entityId:id,summary:"Deleted product"});
  revalidatePath(`/${locale}/products`); back(locale);
}
