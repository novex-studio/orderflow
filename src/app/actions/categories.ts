"use server";

import {randomUUID} from "node:crypto";
import {revalidatePath} from "next/cache";
import {redirect} from "next/navigation";
import {z} from "zod";
import {Prisma} from "@prisma/client";
import {prisma} from "@/lib/prisma";
import {getActiveWorkspace,getLocaleValue} from "@/lib/workspace-access";

const schema=z.object({name:z.string().trim().min(2).max(80)});
function back(locale:string,error?:string):never {redirect(`/${locale}/products${error?`?error=${error}`:""}`);}
function slugify(value:string) {return value.normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,60);}

export async function createCategory(formData:FormData) {
  const locale=getLocaleValue(formData.get("locale"));
  const workspace=await getActiveWorkspace("MANAGER");
  if(!workspace) back(locale,"forbidden");
  const parsed=schema.safeParse({name:formData.get("name")});
  if(!parsed.success) back(locale,"invalid-category");
  const base=slugify(parsed.data.name)||"category";
  try {await prisma.category.create({data:{organizationId:workspace.organization.id,name:parsed.data.name,slug:`${base}-${randomUUID().slice(0,6)}`}});}
  catch(error) {if(error instanceof Prisma.PrismaClientKnownRequestError&&error.code==="P2002") back(locale,"duplicate-category");throw error;}
  revalidatePath(`/${locale}/products`); back(locale);
}

export async function deleteCategory(formData:FormData) {
  const locale=getLocaleValue(formData.get("locale"));
  const workspace=await getActiveWorkspace("ADMIN");
  if(!workspace) back(locale,"forbidden");
  const id=String(formData.get("id")??"");
  if(!id) back(locale,"invalid-category");
  try {const result=await prisma.category.deleteMany({where:{id,organizationId:workspace.organization.id}});if(result.count!==1) back(locale,"notfound");}
  catch(error) {if(error instanceof Prisma.PrismaClientKnownRequestError&&error.code==="P2003") back(locale,"category-used");throw error;}
  revalidatePath(`/${locale}/products`); back(locale);
}
