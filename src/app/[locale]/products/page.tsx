import {getLocale, getTranslations} from "next-intl/server";
import {Package, Plus, Trash2} from "lucide-react";
import {PageHeading} from "@/components/page-heading";
import {Link} from "@/i18n/navigation";
import {prisma} from "@/lib/prisma";
import {getActiveWorkspace, formatMoney} from "@/lib/workspace-access";
import {createProduct, updateProduct, deleteProduct} from "@/app/actions/products";

type Props = {searchParams: Promise<{error?: string}>};

export default async function ProductsPage({searchParams}: Props) {
  const [t, locale, workspace, query] = await Promise.all([getTranslations(), getLocale(), getActiveWorkspace("VIEWER"), searchParams]);
  const ru = locale === "ru";
  if (!workspace) return <><PageHeading title={t("products.title")} subtitle={t("products.subtitle")}/><div className="surface rounded-2xl p-8 text-center"><h2 className="font-semibold">{ru ? "Сначала создайте компанию" : "Create a workspace first"}</h2><p className="mt-2 text-sm text-zinc-500">{ru ? "Товары будут храниться отдельно для каждой компании." : "Products are isolated for each company."}</p><Link href="/workspaces/new" className="mt-5 inline-flex rounded-lg bg-accent px-4 py-2 text-sm font-semibold">{ru ? "Создать компанию" : "Create workspace"}</Link></div></>;
  const products = await prisma.product.findMany({where:{organizationId:workspace.organization.id},orderBy:{createdAt:"desc"}});
  const canWrite = ["OWNER","ADMIN","MANAGER"].includes(workspace.membership.role);
  const canDelete = ["OWNER","ADMIN"].includes(workspace.membership.role);
  const errors: Record<string,string> = {forbidden: ru ? "Недостаточно прав для этого действия." : "You don't have permission to do that.",invalid: ru ? "Проверьте название и цену." : "Check the product name and price.",notfound: ru ? "Товар не найден." : "Product not found.",duplicate: ru ? "Такой SKU уже используется в этой компании." : "That SKU is already used in this workspace.",used: ru ? "Нельзя удалить товар, который есть в заказах. Деактивируйте его." : "This product is used in orders. Deactivate it instead."};
  return <>
    <PageHeading title={t("products.title")} subtitle={t("products.subtitle")}/>
    {query.error && <p role="alert" className="mb-5 rounded-xl border border-red-500/20 bg-red-500/5 px-4 py-3 text-sm text-red-300">{errors[query.error] ?? query.error}</p>}
    <div className="mb-6 flex items-center justify-between gap-3"><div><p className="text-sm font-medium">{workspace.organization.name}</p><p className="text-xs text-zinc-500">{products.length} {ru ? "товаров" : "products"}</p></div><span className="rounded-full border border-line px-3 py-1 text-[10px] uppercase tracking-wider text-zinc-500">{workspace.membership.role}</span></div>
    {canWrite && <section className="surface mb-6 rounded-2xl p-5 md:p-6"><div className="mb-4 flex items-center gap-2"><Plus size={16} className="text-accent"/><h2 className="text-sm font-semibold">{ru ? "Добавить товар" : "Add product"}</h2></div><form action={createProduct} className="grid gap-3 md:grid-cols-2">
      <input type="hidden" name="locale" value={locale}/>
      <label className="text-xs text-zinc-400">{ru ? "Название" : "Name"}<input name="name" required minLength={2} maxLength={120} placeholder={ru ? "Например, Консультация" : "e.g. Consultation"} className="mt-1.5 w-full rounded-lg border border-line bg-[#0b0b0e] px-3 py-2.5 text-sm text-white outline-none focus:border-accent"/></label>
      <label className="text-xs text-zinc-400">{ru ? "Цена" : "Price"} ({workspace.organization.currency})<input name="price" required inputMode="decimal" pattern="(?:0|[1-9][0-9]{0,7})(?:\\.[0-9]{1,2})?" placeholder="19.90" className="mt-1.5 w-full rounded-lg border border-line bg-[#0b0b0e] px-3 py-2.5 text-sm text-white outline-none focus:border-accent"/></label>
      <label className="text-xs text-zinc-400">SKU<input name="sku" maxLength={64} placeholder="SKU-001" className="mt-1.5 w-full rounded-lg border border-line bg-[#0b0b0e] px-3 py-2.5 text-sm text-white outline-none focus:border-accent"/></label>
      <label className="text-xs text-zinc-400">{ru ? "Описание" : "Description"}<input name="description" maxLength={1000} placeholder={ru ? "Краткое описание" : "Short description"} className="mt-1.5 w-full rounded-lg border border-line bg-[#0b0b0e] px-3 py-2.5 text-sm text-white outline-none focus:border-accent"/></label>
      <label className="flex items-center gap-2 text-xs text-zinc-400"><input type="checkbox" name="active" defaultChecked className="accent-violet-500"/>{ru ? "Доступен для заказа" : "Available for ordering"}</label>
      <div className="flex justify-end"><button className="rounded-lg bg-accent px-4 py-2.5 text-xs font-semibold text-white hover:bg-accent/90">{ru ? "Добавить товар" : "Add product"}</button></div>
    </form></section>}
    <section className="surface overflow-hidden rounded-2xl"><div className="border-b border-line px-5 py-4"><h2 className="text-sm font-semibold">{ru ? "Каталог" : "Catalog"}</h2></div>
      {products.length === 0 ? <div className="px-5 py-14 text-center"><Package className="mx-auto mb-3 text-zinc-600" size={24}/><p className="text-sm text-zinc-400">{ru ? "Пока нет товаров" : "No products yet"}</p></div> :
      <div className="divide-y divide-line">{products.map(product=><div key={product.id} className="grid gap-3 px-5 py-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
        {canWrite ? <form action={updateProduct} className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <input type="hidden" name="locale" value={locale}/><input type="hidden" name="id" value={product.id}/>
          <input aria-label={ru ? "Название" : "Name"} name="name" required defaultValue={product.name} className="min-w-0 rounded-lg border border-line bg-[#0b0b0e] px-2.5 py-2 text-xs text-white"/>
          <input aria-label="SKU" name="sku" defaultValue={product.sku ?? ""} placeholder="SKU" className="min-w-0 rounded-lg border border-line bg-[#0b0b0e] px-2.5 py-2 text-xs text-white"/>
          <input aria-label={ru ? "Цена" : "Price"} name="price" required inputMode="decimal" defaultValue={(product.priceAmount/100).toFixed(2)} className="min-w-0 rounded-lg border border-line bg-[#0b0b0e] px-2.5 py-2 text-xs text-white"/>
          <div className="flex items-center gap-2"><label className="flex items-center gap-1.5 text-[11px] text-zinc-400"><input type="checkbox" name="active" defaultChecked={product.active} className="accent-violet-500"/>{ru ? "Активен" : "Active"}</label><button className="ml-auto rounded-lg border border-line px-3 py-2 text-[11px] text-zinc-300 hover:border-accent">{ru ? "Сохранить" : "Save"}</button></div>
          <input name="description" defaultValue={product.description ?? ""} maxLength={1000} placeholder={ru ? "Описание" : "Description"} className="sm:col-span-2 lg:col-span-4 min-w-0 rounded-lg border border-line bg-[#0b0b0e] px-2.5 py-2 text-xs text-zinc-400"/>
        </form> : <div><p className="text-sm font-medium">{product.name}</p><p className="mt-1 text-xs text-zinc-500">{product.sku ?? "—"} · {product.active ? (ru ? "Активен" : "Active") : (ru ? "Неактивен" : "Inactive")}</p></div>}
        <div className="flex items-center justify-between gap-3 md:justify-end"><span className="text-sm font-semibold tabular-nums">{formatMoney(product.priceAmount,product.currency,locale)}</span>{canDelete && <form action={deleteProduct}><input type="hidden" name="locale" value={locale}/><input type="hidden" name="id" value={product.id}/><button aria-label={ru ? "Удалить товар" : "Delete product"} className="rounded-lg border border-line p-2 text-zinc-500 hover:border-red-500/40 hover:text-red-300"><Trash2 size={14}/></button></form>}</div>
      </div>)}</div>}
    </section>
  </>;
}
