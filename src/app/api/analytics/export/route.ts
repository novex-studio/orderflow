import {NextResponse} from "next/server";
import {getActiveWorkspace} from "@/lib/workspace-access";
import {prisma} from "@/lib/prisma";

export const runtime="nodejs";
export const dynamic="force-dynamic";

function csvCell(value:string|number|null|undefined){
  let text=String(value??"");
  if(/^[=+\-@\t\r]/.test(text)) text="'"+text;
  return `"${text.replaceAll('"','""')}"`;
}

export async function GET(){
  const workspace=await getActiveWorkspace("MANAGER");
  if(!workspace) return NextResponse.json({error:"Forbidden"},{status:403});
  const orders=await prisma.order.findMany({
    where:{organizationId:workspace.organization.id},
    orderBy:{createdAt:"desc"},
    take:10000,
    select:{
      orderNumber:true,status:true,createdAt:true,currency:true,totalAmount:true,note:true,
      customer:{select:{name:true}},
      items:{select:{nameSnapshot:true,skuSnapshot:true,quantity:true,unitPriceAmount:true,lineTotalAmount:true}}
    }
  });
  const headers=["Order number","Created at","Status","Customer","Product","SKU","Quantity","Unit price (minor units)","Line total (minor units)","Order total (minor units)","Currency","Note"];
  const rows=[headers,...orders.flatMap(order=>(order.items.length?order.items:[null]).map(item=>[
    order.orderNumber,order.createdAt.toISOString(),order.status,order.customer?.name??"",
    item?.nameSnapshot??"",item?.skuSnapshot??"",item?.quantity??"",
    item?.unitPriceAmount??"",item?.lineTotalAmount??"",order.totalAmount,order.currency,order.note??""
  ]))];
  const csv="\uFEFF"+rows.map(row=>row.map(csvCell).join(",")).join("\r\n");
  return new NextResponse(csv,{
    headers:{
      "Content-Type":"text/csv; charset=utf-8",
      "Content-Disposition":'attachment; filename="orderflow-orders.csv"',
      "Cache-Control":"private, no-store, max-age=0"
    }
  });
}
