"use client";

import {useMemo,useState} from "react";
import {createOrder} from "@/app/actions/orders";

function formatMoney(amount:number,currency:string,locale:string) {return new Intl.NumberFormat(locale==="ru"?"ru-RU":"en-US",{style:"currency",currency,minimumFractionDigits:2,maximumFractionDigits:2}).format(amount/100);}

type ProductOption={id:string;name:string;priceAmount:number;currency:string};
type CustomerOption={id:string;name:string};

export function OrderCreateForm({locale,ru,organizationId,idempotencyKey,products,customers}:{locale:string;ru:boolean;organizationId:string;idempotencyKey:string;products:ProductOption[];customers:CustomerOption[]}) {
  const [lines,setLines]=useState([{productId:products[0]?.id??"",quantity:1}]);
  const total=useMemo(()=>lines.reduce((sum,line)=>sum+(products.find(product=>product.id===line.productId)?.priceAmount??0)*line.quantity,0),[lines,products]);
  const currency=products[0]?.currency??"USD";
  function updateLine(index:number,patch:Partial<(typeof lines)[number]>) {setLines(current=>current.map((line,i)=>i===index?{...line,...patch}:line));}
  return <form action={createOrder} className="grid gap-3 md:grid-cols-2">
    <input type="hidden" name="locale" value={locale}/><input type="hidden" name="organizationId" value={organizationId}/><input type="hidden" name="idempotencyKey" value={idempotencyKey}/><input type="hidden" name="items" value={JSON.stringify(lines)}/>
    <div className="space-y-3 md:col-span-2">
      {lines.map((line,index)=><div key={index} className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_110px_auto]">
        <label className="text-xs text-zinc-400">{ru?"Товар":"Product"}<select value={line.productId} onChange={event=>updateLine(index,{productId:event.target.value})} required className="mt-1.5 w-full rounded-lg border border-line bg-[#0b0b0e] px-3 py-2.5 text-sm text-white">{products.map(product=><option key={product.id} value={product.id}>{product.name} · {formatMoney(product.priceAmount,product.currency,locale)}</option>)}</select></label>
        <label className="text-xs text-zinc-400">{ru?"Количество":"Quantity"}<input type="number" min="1" max="10000" value={line.quantity} onChange={event=>updateLine(index,{quantity:Math.max(1,Math.min(10000,Number(event.target.value)||1))})} required className="mt-1.5 w-full rounded-lg border border-line bg-[#0b0b0e] px-3 py-2.5 text-sm text-white"/></label>
        <button type="button" disabled={lines.length===1} onClick={()=>setLines(current=>current.filter((_,i)=>i!==index))} className="self-end rounded-lg border border-line px-3 py-2.5 text-xs text-zinc-400 disabled:opacity-30">{ru?"Убрать":"Remove"}</button>
      </div>)}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" disabled={lines.length>=30||products.length<=lines.length} onClick={()=>setLines(current=>[...current,{productId:products.find(p=>!current.some(line=>line.productId===p.id))?.id??products[0].id,quantity:1}])} className="rounded-lg border border-line px-3 py-2 text-xs text-zinc-300 disabled:opacity-40">+ {ru?"Добавить позицию":"Add item"}</button>
        <p className="text-sm font-semibold text-white">{ru?"Итого":"Total"}: {formatMoney(total,currency,locale)}</p>
      </div>
    </div>
    <label className="text-xs text-zinc-400">{ru?"Клиент":"Customer"}<select name="customerId" className="mt-1.5 w-full rounded-lg border border-line bg-[#0b0b0e] px-3 py-2.5 text-sm text-white"><option value="">{ru?"Без клиента":"No customer"}</option>{customers.map(customer=><option key={customer.id} value={customer.id}>{customer.name}</option>)}</select></label>
    <label className="text-xs text-zinc-400">{ru?"Комментарий":"Note"}<input name="note" maxLength={1000} className="mt-1.5 w-full rounded-lg border border-line bg-[#0b0b0e] px-3 py-2.5 text-sm text-white"/></label>
    <div className="md:col-span-2 flex justify-end"><button className="rounded-lg bg-accent px-4 py-2.5 text-xs font-semibold text-white">{ru?"Создать заказ":"Create order"}</button></div>
  </form>;
}
