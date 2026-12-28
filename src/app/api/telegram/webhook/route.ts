import {NextRequest,NextResponse} from "next/server";
import {prisma} from "@/lib/prisma";

export const runtime = "nodejs";

type TelegramMessage = {
  text?: string;
  chat?: {id:number};
  from?: {id:number;username?:string};
};
type TelegramUpdate = {message?:TelegramMessage};

async function telegram(method:string,payload:Record<string,unknown>) {
  const token=process.env.TELEGRAM_BOT_TOKEN;
  if(!token) throw new Error("TELEGRAM_NOT_CONFIGURED");
  const response=await fetch(`https://api.telegram.org/bot${token}/${method}`,{
    method:"POST",
    headers:{"content-type":"application/json"},
    body:JSON.stringify(payload),
    cache:"no-store"
  });
  const result=await response.json().catch(()=>null) as {ok?:boolean;error_code?:number;description?:string}|null;
  if(!response.ok || !result?.ok) {
    console.error("[telegram-webhook] Telegram API rejected request", {
      method,
      status:response.status,
      errorCode:result?.error_code??null,
      description:result?.description??"Invalid Telegram API response"
    });
    throw new Error(`TELEGRAM_API_ERROR_${result?.error_code??response.status}`);
  }
  return result;
}

async function reply(chatId:number,text:string) {
  return telegram("sendMessage",{chat_id:chatId,text,disable_web_page_preview:true});
}

export async function POST(request:NextRequest) {
  const secret=process.env.TELEGRAM_WEBHOOK_SECRET;
  if(!secret) return NextResponse.json({error:"Webhook is not configured"},{status:503});
  if(request.headers.get("x-telegram-bot-api-secret-token")!==secret) {
    return NextResponse.json({error:"Unauthorized"},{status:401});
  }

  let update:TelegramUpdate;
  try { update=await request.json() as TelegramUpdate; }
  catch { return NextResponse.json({ok:true}); }

  const message=update.message;
  const chatId=message?.chat?.id;
  const telegramUserId=message?.from?.id;
  const text=message?.text?.trim()??"";
  if(!chatId||!telegramUserId||!text) return NextResponse.json({ok:true});

  try {
    const [command,...args]=text.split(/\s+/);
    const normalized=command.split("@")[0].toLowerCase();

    if(normalized==="/start") {
      const payload=args[0]??"";
      const match=payload.match(/^shop_([a-z0-9][a-z0-9-]{1,60})$/i);
      if(!match) {
        await reply(chatId,"Welcome to OrderFlow. Open a company's Telegram link to view its catalog.");
        return NextResponse.json({ok:true});
      }
      const organization=await prisma.organization.findUnique({
        where:{slug:match[1]},
        select:{id:true,name:true,slug:true}
      });
      if(!organization) {
        await reply(chatId,"This company link is invalid or no longer active.");
        return NextResponse.json({ok:true});
      }
      await prisma.telegramIdentity.upsert({
        where:{organizationId_telegramUserId:{organizationId:organization.id,telegramUserId:String(telegramUserId)}},
        create:{organizationId:organization.id,telegramUserId:String(telegramUserId),chatId:String(chatId),username:message?.from?.username??null},
        update:{chatId:String(chatId),username:message?.from?.username??null,linkedAt:new Date()}
      });
      await reply(chatId,`You are connected to ${organization.name}. Send /catalog to browse available products.`);
      return NextResponse.json({ok:true});
    }

    if(normalized==="/catalog") {
      const identity=await prisma.telegramIdentity.findFirst({
        where:{telegramUserId:String(telegramUserId),chatId:String(chatId)},
        orderBy:{linkedAt:"desc"},
        include:{organization:{select:{name:true,currency:true,locale:true}}}
      });
      if(!identity) {
        await reply(chatId,"First open your company's OrderFlow link to connect: t.me/YourBot?start=shop_your-company");
        return NextResponse.json({ok:true});
      }
      const products=await prisma.product.findMany({
        where:{organizationId:identity.organizationId,active:true},
        select:{name:true,description:true,priceAmount:true,currency:true},
        orderBy:{name:"asc"},
        take:30
      });
      if(products.length===0) {
        await reply(chatId,`${identity.organization.name}: the catalog is empty for now.`);
        return NextResponse.json({ok:true});
      }
      const lines=products.map(product=>{
        const price=new Intl.NumberFormat(identity.organization.locale==="ru"?"ru-RU":"en-US",{style:"currency",currency:product.currency}).format(product.priceAmount/100);
        return `• ${product.name} — ${price}${product.description?`\n  ${product.description.slice(0,120)}`:""}`;
      });
      const chunks:string[]=[];
      let chunk=`${identity.organization.name} — catalog\n\n`;
      for(const line of lines) {
        if((chunk+line+"\n").length>3500) {chunks.push(chunk);chunk="";}
        chunk+=line+"\n";
      }
      if(chunk) chunks.push(chunk);
      for(const part of chunks) await reply(chatId,part);
      return NextResponse.json({ok:true});
    }

    if(normalized==="/help") {
      await reply(chatId,"Commands:\n/catalog — browse the connected company's active catalog\n/start — connect using a company link");
      return NextResponse.json({ok:true});
    }

    await reply(chatId,"Unknown command. Send /help to see available commands.");
  } catch (error) {
    // Log a sanitized diagnostic; never log bot tokens, webhook secrets, or update payloads.
    console.error("[telegram-webhook] Update failed", {
      error: error instanceof Error ? error.message : "UNKNOWN_ERROR"
    });
    return NextResponse.json({ok:false},{status:500});
  }
  return NextResponse.json({ok:true});
}
