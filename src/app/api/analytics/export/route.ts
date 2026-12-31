import {NextResponse} from "next/server";
import {getActiveWorkspace} from "@/lib/workspace-access";
import {prisma} from "@/lib/prisma";
import {toCsv} from "@/lib/csv";

export const runtime="nodejs";
export const dynamic="force-dynamic";

export async function GET(){
  const workspace=await getActiveWorkspace("MANAGER");
  if(!workspace) return NextResponse.json({error:"Forbidden"},{status:403});
  const orders=await prisma.order.findMany({
    where:{organizationId:workspace.organization.id},
    orderBy:{createdAt:"desc"},
    take:10000,
    select:{
      orderNumber:true,status:true,createdAt:true,completedAt:true,currency:true,totalAmount:true,note:true,
      customer:{select:{name:true}},
      items:{select:{nameSnapshot:true,skuSnapshot:true,quantity:true,unitPriceAmount:true,lineTotalAmount:true}}
    }
  });
  const headers=["Order number","Created at","Completed at","Status","Customer","Product","SKU","Quantity","Unit price","Line total","Order total","Currency","Note"];
  const rows=[headers,...orders.flatMap(order=>(order.items.length?order.items:[null]).map(item=>[
    order.orderNumber,order.createdAt.toISOString(),order.completedAt?.toISOString()??"",order.status,order.customer?.name??"",
    item?.nameSnapshot??"",item?.skuSnapshot??"",item?.quantity??"",
    item ? (item.unitPriceAmount / 100).toFixed(2) : "",item ? (item.lineTotalAmount / 100).toFixed(2) : "",(order.totalAmount / 100).toFixed(2),order.currency,order.note??""
  ]))];
  const csv=toCsv(rows);
  return new NextResponse(csv,{
    headers:{
      "Content-Type":"text/csv; charset=utf-8",
      "Content-Disposition":'attachment; filename="orderflow-orders.csv"',
      "Cache-Control":"private, no-store, max-age=0"
    }
  });
}
