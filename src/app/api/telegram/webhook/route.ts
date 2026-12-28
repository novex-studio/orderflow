import {NextRequest, NextResponse} from "next/server";
import {createHash, randomUUID} from "node:crypto";
import {Prisma} from "@prisma/client";
import {prisma} from "@/lib/prisma";
import {calculateTelegramLineTotal, isPrivateTelegramChat, isValidTelegramUpdateId, parseTelegramBuyArguments} from "@/lib/telegram-order";
import {consumeRateLimit} from "@/lib/action-rate-limit";

export const runtime = "nodejs";

type TelegramMessage = {
  text?: string;
  chat?: {id: number; type?: "private" | "group" | "supergroup" | "channel"};
  from?: {id: number; username?: string};
};
type TelegramUpdate = {update_id?: number; message?: TelegramMessage};

class TelegramPermanentError extends Error {}

async function telegram(method: string, payload: Record<string, unknown>) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) throw new Error("TELEGRAM_NOT_CONFIGURED");
  const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: {"content-type": "application/json"},
    body: JSON.stringify(payload),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000)
  });
  const result = await response.json().catch(() => null) as {ok?: boolean; error_code?: number; description?: string} | null;
  if (!response.ok || !result?.ok) {
    console.error("[telegram-webhook] Telegram API rejected request", {
      method,
      status: response.status,
      errorCode: result?.error_code ?? null,
      description: result?.description ?? "Invalid Telegram API response"
    });
    const code = result?.error_code ?? response.status;
    if (code >= 400 && code < 500 && code !== 429) {
      throw new TelegramPermanentError(`TELEGRAM_API_ERROR_${code}`);
    }
    throw new Error(`TELEGRAM_API_ERROR_${code}`);
  }
  return result;
}

async function reply(chatId: number, text: string) {
  return telegram("sendMessage", {chat_id: chatId, text, disable_web_page_preview: true});
}

async function replyAfterCommit(chatId: number, text: string) {
  try {
    await reply(chatId, text);
  } catch (error) {
    // The order is already committed. Do not return 5xx and cause Telegram to replay it.
    console.error("[telegram-webhook] Order confirmation delivery failed", {
      error: error instanceof Error ? error.message : "UNKNOWN_ERROR"
    });
  }
}

function formatPrice(amount: number, currency: string, locale: string) {
  return new Intl.NumberFormat(locale === "ru" ? "ru-RU" : "en-US", {
    style: "currency", currency
  }).format(amount / 100);
}

export async function POST(request: NextRequest) {
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({error: "Webhook is not configured"}, {status: 503});
  if (request.headers.get("x-telegram-bot-api-secret-token") !== secret) {
    return NextResponse.json({error: "Unauthorized"}, {status: 401});
  }

  let update: TelegramUpdate;
  try { update = await request.json() as TelegramUpdate; }
  catch { return NextResponse.json({ok: true}); }

  const message = update.message;
  const chatId = message?.chat?.id;
  const telegramUserId = message?.from?.id;
  const text = message?.text?.trim() ?? "";
  if (chatId === undefined || telegramUserId === undefined || !text) {
    return NextResponse.json({ok: true});
  }

  try {
    const [command, ...args] = text.split(/\s+/);
    const normalized = command.split("@")[0].toLowerCase();
    if (["/start", "/catalog", "/buy"].includes(normalized) && !isPrivateTelegramChat(message?.chat?.type)) {
      // Customer catalogs and order details must never be exposed in group chats.
      return NextResponse.json({ok: true});
    }

    if (normalized === "/link") {
      if (message?.chat?.type !== "private") {
        await reply(chatId, "For account security, link staff alerts in a private chat with the bot.");
        return NextResponse.json({ok: true});
      }
      const token = args[0] ?? "";
      if (args.length !== 1 || !/^[A-Za-z0-9_-]{32}$/.test(token)) {
        await reply(chatId, "Use the one-time command copied from OrderFlow → Team.");
        return NextResponse.json({ok: true});
      }
      const tokenHash = createHash("sha256").update(token).digest("hex");
      const now = new Date();
      const linkRecord = await prisma.verification.findFirst({
        where: {identifier: `telegram_staff_link:${tokenHash}`, expiresAt: {gt: now}}
      });
      if (!linkRecord) {
        await reply(chatId, "This link code is invalid or expired. Generate a new one in OrderFlow → Team.");
        return NextResponse.json({ok: true});
      }
      let linkData: {organizationId?: unknown; membershipId?: unknown};
      try {
        linkData = JSON.parse(linkRecord.value) as {organizationId?: unknown; membershipId?: unknown};
      } catch {
        await prisma.verification.deleteMany({where: {id: linkRecord.id}});
        await reply(chatId, "This link code is invalid. Generate a new one in OrderFlow → Team.");
        return NextResponse.json({ok: true});
      }
      if (typeof linkData.organizationId !== "string" || typeof linkData.membershipId !== "string") {
        await prisma.verification.deleteMany({where: {id: linkRecord.id}});
        await reply(chatId, "This link code is invalid. Generate a new one in OrderFlow → Team.");
        return NextResponse.json({ok: true});
      }
      const membership = await prisma.membership.findFirst({
        where: {id: linkData.membershipId, organizationId: linkData.organizationId},
        include: {organization: {select: {name: true}}}
      });
      if (!membership) {
        await prisma.verification.deleteMany({where: {id: linkRecord.id}});
        await reply(chatId, "This workspace membership no longer exists. Generate a new code after checking your access.");
        return NextResponse.json({ok: true});
      }
      const connected = await prisma.$transaction(async tx => {
        const claimed = await tx.verification.deleteMany({
          where: {id: linkRecord.id, expiresAt: {gt: new Date()}}
        });
        if (claimed.count !== 1) return false;
        await tx.telegramIdentity.upsert({
          where: {
            organizationId_telegramUserId: {
              organizationId: membership.organizationId,
              telegramUserId: String(telegramUserId)
            }
          },
          create: {
            organizationId: membership.organizationId,
            membershipId: membership.id,
            telegramUserId: String(telegramUserId),
            chatId: String(chatId),
            username: message?.from?.username ?? null
          },
          update: {
            membershipId: membership.id,
            chatId: String(chatId),
            username: message?.from?.username ?? null,
            linkedAt: new Date()
          }
        });
        return true;
      });
      await reply(chatId, connected
        ? `Telegram alerts are now connected for ${membership.organization.name}. You will receive new order notifications here.`
        : "This link code has already been used. Generate a new one in OrderFlow → Team.");
      return NextResponse.json({ok: true});
    }

    if (normalized === "/start") {
      const payload = args[0] ?? "";
      const match = payload.match(/^shop_([a-z0-9][a-z0-9-]{1,60})$/i);
      if (!match) {
        await reply(chatId, "Welcome to OrderFlow. Open a company's Telegram link to view its catalog.");
        return NextResponse.json({ok: true});
      }
      const organization = await prisma.organization.findUnique({
        where: {slug: match[1]},
        select: {id: true, name: true}
      });
      if (!organization) {
        await reply(chatId, "This company link is invalid or no longer active.");
        return NextResponse.json({ok: true});
      }
      await prisma.telegramIdentity.upsert({
        where: {organizationId_telegramUserId: {organizationId: organization.id, telegramUserId: String(telegramUserId)}},
        create: {
          organizationId: organization.id,
          telegramUserId: String(telegramUserId),
          chatId: String(chatId),
          username: message?.from?.username ?? null
        },
        update: {chatId: String(chatId), username: message?.from?.username ?? null, linkedAt: new Date()}
      });
      await reply(chatId, `You are connected to ${organization.name}. Send /catalog to browse products, then /buy PRODUCT_ID [QTY] to order.`);
      return NextResponse.json({ok: true});
    }

    if (normalized === "/catalog" || normalized === "/buy") {
      const identity = await prisma.telegramIdentity.findFirst({
        where: {telegramUserId: String(telegramUserId), chatId: String(chatId)},
        orderBy: {linkedAt: "desc"},
        include: {organization: {select: {id: true, name: true, currency: true, locale: true}}}
      });
      if (!identity) {
        await reply(chatId, "First open the Telegram link provided by your company to connect.");
        return NextResponse.json({ok: true});
      }

      if (normalized === "/catalog") {
        const pageText = args[0] ?? "1";
        if (args.length > 1 || !/^\d+$/.test(pageText)) {
          await reply(chatId, "Usage: /catalog [PAGE]");
          return NextResponse.json({ok: true});
        }
        const page = Number(pageText);
        if (!Number.isSafeInteger(page) || page < 1 || page > 10000) {
          await reply(chatId, "Choose a catalog page from 1 to 10000.");
          return NextResponse.json({ok: true});
        }
        const totalProducts = await prisma.product.count({where: {organizationId: identity.organizationId, active: true}});
        if (totalProducts === 0) {
          await reply(chatId, `${identity.organization.name}: the catalog is empty for now.`);
          return NextResponse.json({ok: true});
        }
        const totalPages = Math.ceil(totalProducts / 30);
        if (page > totalPages) {
          await reply(chatId, `There are only ${totalPages} catalog page(s). Send /catalog ${totalPages}.`);
          return NextResponse.json({ok: true});
        }
        const products = await prisma.product.findMany({
          where: {organizationId: identity.organizationId, active: true},
          select: {id: true, name: true, description: true, priceAmount: true, currency: true},
          orderBy: {name: "asc"},
          skip: (page - 1) * 30,
          take: 30
        });
        const lines = products.map(product => {
          const price = formatPrice(product.priceAmount, product.currency, identity.organization.locale);
          return `${product.name} — ${price}\nID: ${product.id}${product.description ? `\n   ${product.description.slice(0, 120)}` : ""}`;
        });
        const navigation = [
          page > 1 ? `Previous: /catalog ${page - 1}` : null,
          page < totalPages ? `Next: /catalog ${page + 1}` : null
        ].filter(Boolean).join("\n");
        const header = `${identity.organization.name} — catalog (${page}/${totalPages})\nOrder with: /buy PRODUCT_ID [QTY]\n\n`;
        const chunks: string[] = [];
        let chunk = header;
        for (const line of lines) {
          if ((chunk + line + "\n").length > 3500) {
            chunks.push(chunk);
            chunk = "";
          }
          chunk += line + "\n";
        }
        if (navigation) chunk += `\n${navigation}`;
        if (chunk) chunks.push(chunk);
        for (const part of chunks) await reply(chatId, part);
        return NextResponse.json({ok: true});
      }

      const selection = parseTelegramBuyArguments(args);
      if (!selection) {
        await reply(chatId, "Usage: /buy PRODUCT_ID [QTY]\nExample: /buy clxProduct_123 2\nSend /catalog to see product IDs.");
        return NextResponse.json({ok: true});
      }
      if (!isValidTelegramUpdateId(update.update_id)) {
        return NextResponse.json({error: "Missing or invalid Telegram update ID"}, {status: 400});
      }
      const allowed = await consumeRateLimit(`telegram-buy:${identity.organizationId}:${telegramUserId}`, 5, 600);
      if (!allowed) {
        await reply(chatId, "Too many order attempts. Please try again in a few minutes.");
        return NextResponse.json({ok: true});
      }
      const {productId, quantity} = selection;
      const product = await prisma.product.findFirst({
        where: {id: productId, organizationId: identity.organizationId, active: true},
        select: {id: true, name: true, sku: true, priceAmount: true, currency: true}
      });
      if (!product) {
        await reply(chatId, "This product is no longer available. Send /catalog to get the current product list.");
        return NextResponse.json({ok: true});
      }
      const totalAmount = calculateTelegramLineTotal(product.priceAmount, quantity);
      if (totalAmount === null) {
        await reply(chatId, "This order total is invalid. Please contact the company.");
        return NextResponse.json({ok: true});
      }

      const orderNumber = `ORD-${randomUUID().replaceAll("-", "").slice(0, 16).toUpperCase()}`;
      const updateId = String(update.update_id);
      let createdOrder: {id: string; orderNumber: string};
      try {
        createdOrder = await prisma.$transaction(async tx => {
          const customer = await tx.customer.upsert({
            where: {
              organizationId_telegramUserId: {
                organizationId: identity.organizationId,
                telegramUserId: String(telegramUserId)
              }
            },
            create: {
              organizationId: identity.organizationId,
              telegramUserId: String(telegramUserId),
              telegramUsername: message?.from?.username ?? null,
              name: message?.from?.username ? `@${message.from.username}` : `Telegram customer ${telegramUserId}`
            },
            update: {
              ...(message?.from?.username ? {telegramUsername: message.from.username} : {})
            },
            select: {id: true}
          });
          const order = await tx.order.create({
            data: {
              organizationId: identity.organizationId,
              customerId: customer.id,
              orderNumber,
              status: "PENDING",
              currency: product.currency,
              subtotalAmount: totalAmount,
              totalAmount,
              note: `Telegram order from @${message?.from?.username ?? "customer"}`,
              items: {create: [{
                productId: product.id,
                nameSnapshot: product.name,
                skuSnapshot: product.sku,
                unitPriceAmount: product.priceAmount,
                quantity,
                lineTotalAmount: totalAmount
              }]}
            },
            select: {id: true, orderNumber: true}
          });
          await tx.orderEvent.create({
            data: {
              organizationId: identity.organizationId,
              orderId: order.id,
              type: "ORDER_CREATED",
              telegramUpdateId: updateId,
              payload: {
                source: "TELEGRAM",
                telegramUserId: String(telegramUserId),
                telegramUsername: message?.from?.username ?? null,
                quantity
              } as Prisma.InputJsonValue
            }
          });
          const recipients = await tx.membership.findMany({
            where: {organizationId: identity.organizationId, role: {in: ["OWNER", "ADMIN", "MANAGER"]}},
            select: {id: true}
          });
          if (recipients.length) {
            await tx.notification.createMany({
              data: recipients.map(recipient => ({
                organizationId: identity.organizationId,
                recipientMembershipId: recipient.id,
                type: "ORDER_CREATED",
                title: "New Telegram order",
                body: `${order.orderNumber} · ${quantity} × ${product.name}`
              }))
            });
          }
          return order;
        });
      } catch (error) {
        const alreadyProcessed = await prisma.orderEvent.findUnique({
          where: {telegramUpdateId: updateId},
          select: {order: {select: {orderNumber: true}}}
        });
        if (alreadyProcessed) {
          await replyAfterCommit(chatId, `This order was already received.\n${alreadyProcessed.order.orderNumber}\nNo duplicate order was created.`);
          return NextResponse.json({ok: true});
        }
        throw error;
      }

      const total = formatPrice(totalAmount, product.currency, identity.organization.locale);
      await replyAfterCommit(chatId, `Order received!\n${createdOrder.orderNumber}\n${quantity} × ${product.name}\nTotal: ${total}\nThe company will contact you to confirm the order.`);

      // Notify linked workspace staff in Telegram when a staff Telegram identity exists.
      try {
        const eligibleStaff = await prisma.membership.findMany({
          where: {organizationId: identity.organizationId, role: {in: ["OWNER", "ADMIN", "MANAGER"]}},
          select: {id: true}
        });
        const staffChats = eligibleStaff.length ? await prisma.telegramIdentity.findMany({
          where: {
            organizationId: identity.organizationId,
            membershipId: {in: eligibleStaff.map(member => member.id)},
            chatId: {not: null},
            telegramUserId: {not: String(telegramUserId)}
          },
          select: {chatId: true}
        }) : [];
        await Promise.allSettled(staffChats.flatMap(staff => staff.chatId ? [
          telegram("sendMessage", {
            chat_id: staff.chatId,
            text: `New Telegram order ${createdOrder.orderNumber}: ${quantity} × ${product.name} — ${total}`,
            disable_web_page_preview: true
          })
        ] : []));
      } catch (error) {
        // Notification delivery is best-effort; the committed order must not be replayed.
        console.error("[telegram-webhook] Staff notification lookup failed", {
          error: error instanceof Error ? error.message : "UNKNOWN_ERROR"
        });
      }
      return NextResponse.json({ok: true});
    }

    if (normalized === "/help") {
      await reply(chatId, "Commands:\n/catalog [PAGE] — browse the connected company's active catalog\n/buy PRODUCT_ID [QTY] — place an order\n/start — connect using a company link\n/link CODE — connect staff alerts from the Team page");
      return NextResponse.json({ok: true});
    }

    await reply(chatId, "Unknown command. Send /help to see available commands.");
  } catch (error) {
    console.error("[telegram-webhook] Update failed", {
      error: error instanceof Error ? error.message : "UNKNOWN_ERROR"
    });
    if (error instanceof TelegramPermanentError) return NextResponse.json({ok: true});
    return NextResponse.json({ok: false}, {status: 500});
  }
  return NextResponse.json({ok: true});
}
