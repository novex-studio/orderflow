import {getLocale, getTranslations} from "next-intl/server";
import {Prisma} from "@prisma/client";
import {Users, Plus, Trash2} from "lucide-react";
import {PageHeading} from "@/components/page-heading";
import {Link} from "@/i18n/navigation";
import {prisma} from "@/lib/prisma";
import {getActiveWorkspace} from "@/lib/workspace-access";
import {createCustomer, updateCustomer, deleteCustomer} from "@/app/actions/customers";

type Props = {searchParams: Promise<{error?: string;q?:string;page?:string}>};

function buildCustomersPageUrl(q:string,page:number){const params=new URLSearchParams();if(q)params.set("q",q);params.set("page",String(page));return `?${params.toString()}`;}

export default async function CustomersPage({searchParams}: Props) {
  const [t, locale, workspace, query] = await Promise.all([getTranslations(),getLocale(),getActiveWorkspace("VIEWER"),searchParams]);
  const ru=locale==="ru",q=query.q?.trim()??"",requestedPage=Math.max(1,Math.min(10000,Number.parseInt(query.page??"1",10)||1));
  if(!workspace) return <><PageHeading title={t("customers.title")} subtitle={t("customers.subtitle")}/><div className="surface rounded-2xl p-8 text-center"><h2 className="font-semibold">{ru?"Сначала создайте компанию":"Create a workspace first"}</h2><Link href="/workspaces/new" className="mt-5 inline-flex rounded-lg bg-accent px-4 py-2 text-sm font-semibold">{ru?"Создать компанию":"Create workspace"}</Link></div></>;
  const customerWhere:Prisma.CustomerWhereInput={organizationId:workspace.organization.id,...(q?{OR:[{name:{contains:q,mode:"insensitive"}},{email:{contains:q,mode:"insensitive"}},{phone:{contains:q,mode:"insensitive"}},{telegramUsername:{contains:q,mode:"insensitive"}}]}:{})};
  const totalCustomers=await prisma.customer.count({where:customerWhere});
  const totalPages=Math.max(1,Math.ceil(totalCustomers/50));
  const page=Math.min(requestedPage,totalPages);
  const customers=await prisma.customer.findMany({where:customerWhere,orderBy:{createdAt:"desc"},skip:(page-1)*50,take:50});
  const canWrite=["OWNER","ADMIN","MANAGER"].includes(workspace.membership.role);
  const canDelete=["OWNER","ADMIN"].includes(workspace.membership.role);
  const errors:Record<string,string>={forbidden:ru?"Недостаточно прав.":"You don't have permission.",invalid:ru?"Проверьте имя и email.":"Check the name and email.",notfound:ru?"Клиент не найден.":"Customer not found.",used:ru?"Нельзя удалить клиента с историей заказов.":"Customers with order history cannot be deleted."};
  return <>
    <PageHeading title={t("customers.title")} subtitle={t("customers.subtitle")}/>
    {query.error&&<p role="alert" className="mb-5 rounded-xl border border-red-500/20 bg-red-500/5 px-4 py-3 text-sm text-red-300">{errors[query.error]??query.error}</p>}
    <div className="mb-6 flex items-center justify-between"><div><p className="text-sm font-medium">{workspace.organization.name}</p><p className="text-xs text-zinc-500">{totalCustomers} {ru?"клиентов":"customers"}</p></div><span className="rounded-full border border-line px-3 py-1 text-[10px] uppercase tracking-wider text-zinc-500">{workspace.membership.role}</span></div>
    {canWrite&&<section className="surface mb-6 rounded-2xl p-5 md:p-6"><div className="mb-4 flex items-center gap-2"><Plus size={16} className="text-accent"/><h2 className="text-sm font-semibold">{ru?"Добавить клиента":"Add customer"}</h2></div><form action={createCustomer} className="grid gap-3 md:grid-cols-2">
      <input type="hidden" name="locale" value={locale}/><input type="hidden" name="organizationId" value={workspace.organization.id}/>
      <label className="text-xs text-zinc-400">{ru?"Имя":"Name"}<input name="name" required minLength={2} maxLength={120} className="mt-1.5 w-full rounded-lg border border-line bg-[#0b0b0e] px-3 py-2.5 text-sm text-white outline-none focus:border-accent"/></label>
      <label className="text-xs text-zinc-400">Email<input type="email" name="email" maxLength={254} className="mt-1.5 w-full rounded-lg border border-line bg-[#0b0b0e] px-3 py-2.5 text-sm text-white outline-none focus:border-accent"/></label>
      <label className="text-xs text-zinc-400">{ru?"Телефон":"Phone"}<input name="phone" maxLength={40} className="mt-1.5 w-full rounded-lg border border-line bg-[#0b0b0e] px-3 py-2.5 text-sm text-white outline-none focus:border-accent"/></label>
      <label className="text-xs text-zinc-400">{ru?"Заметки":"Notes"}<input name="notes" maxLength={1000} className="mt-1.5 w-full rounded-lg border border-line bg-[#0b0b0e] px-3 py-2.5 text-sm text-white outline-none focus:border-accent"/></label>
      <div className="md:col-span-2 flex justify-end"><button className="rounded-lg bg-accent px-4 py-2.5 text-xs font-semibold text-white">{ru?"Добавить клиента":"Add customer"}</button></div>
    </form></section>}
    <section className="surface overflow-hidden rounded-2xl"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4"><h2 className="text-sm font-semibold">{ru?"Клиентская база":"Customer directory"}</h2><form method="get" className="flex gap-2"><input name="q" defaultValue={q} placeholder={ru?"Имя, email, телефон или Telegram":"Name, email, phone or Telegram"} className="w-48 rounded-lg border border-line bg-[#0b0b0e] px-3 py-2 text-xs text-white"/><button className="rounded-lg border border-line px-3 py-2 text-xs text-zinc-300">{ru?"Найти":"Search"}</button></form></div>
      {customers.length===0?<div className="px-5 py-14 text-center"><Users className="mx-auto mb-3 text-zinc-600" size={24}/><p className="text-sm text-zinc-400">{ru?"Клиенты не найдены":"No matching customers"}</p></div>:
      <div className="divide-y divide-line">{customers.map(customer=><div key={customer.id} className="grid gap-3 px-5 py-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
        {canWrite?<form action={updateCustomer} className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4"><input type="hidden" name="locale" value={locale}/><input type="hidden" name="organizationId" value={workspace.organization.id}/><input type="hidden" name="id" value={customer.id}/>
          <input aria-label={ru?"Имя":"Name"} name="name" required defaultValue={customer.name} className="min-w-0 rounded-lg border border-line bg-[#0b0b0e] px-2.5 py-2 text-xs text-white"/>
          <input aria-label="Email" name="email" type="email" defaultValue={customer.email??""} className="min-w-0 rounded-lg border border-line bg-[#0b0b0e] px-2.5 py-2 text-xs text-white"/>
          <input aria-label={ru?"Телефон":"Phone"} name="phone" defaultValue={customer.phone??""} className="min-w-0 rounded-lg border border-line bg-[#0b0b0e] px-2.5 py-2 text-xs text-white"/>
          <div className="flex gap-2"><input aria-label={ru?"Заметки":"Notes"} name="notes" defaultValue={customer.notes??""} className="min-w-0 flex-1 rounded-lg border border-line bg-[#0b0b0e] px-2.5 py-2 text-xs text-white"/><button className="rounded-lg border border-line px-3 py-2 text-[11px] text-zinc-300 hover:border-accent">{ru?"Сохранить":"Save"}</button></div>{customer.telegramUsername&&<p className="sm:col-span-2 lg:col-span-4 text-[11px] text-sky-300">Telegram: @{customer.telegramUsername}</p>}
        </form>:<div><p className="text-sm font-medium">{customer.name}</p><p className="mt-1 text-xs text-zinc-500">{customer.email??"—"} · {customer.phone??"—"}</p>{customer.telegramUsername&&<p className="mt-1 text-xs text-sky-300">Telegram: @{customer.telegramUsername}</p>}</div>}
        {canDelete&&<form action={deleteCustomer} className="flex justify-end"><input type="hidden" name="locale" value={locale}/><input type="hidden" name="organizationId" value={workspace.organization.id}/><input type="hidden" name="id" value={customer.id}/><button aria-label={ru?"Удалить клиента":"Delete customer"} className="rounded-lg border border-line p-2 text-zinc-500 hover:border-red-500/40 hover:text-red-300"><Trash2 size={14}/></button></form>}
      </div>)}</div>}
      <div className="flex items-center justify-between border-t border-line px-5 py-4 text-xs text-zinc-400"><span>{ru?`Страница ${page} из ${totalPages}`:`Page ${page} of ${totalPages}`}</span><div className="flex gap-2">{page>1&&<a href={buildCustomersPageUrl(q,page-1)} className="rounded-lg border border-line px-3 py-2 hover:text-white">{ru?"Назад":"Previous"}</a>}{page<totalPages&&<a href={buildCustomersPageUrl(q,page+1)} className="rounded-lg border border-line px-3 py-2 hover:text-white">{ru?"Далее":"Next"}</a>}</div></div>
    </section>
  </>;
}
