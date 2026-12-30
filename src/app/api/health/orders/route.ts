import {NextResponse} from "next/server";
import {prisma} from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function errorCode(error: unknown) {
  if (error && typeof error === "object" && "code" in error && typeof error.code === "string") {
    return error.code;
  }
  if (error instanceof Error) return error.name;
  return "UNKNOWN_ERROR";
}

export async function GET() {
  const checks: Array<{name: string; ok: boolean; code?: string}> = [];
  const run = async (name: string, operation: () => Promise<unknown>) => {
    try {
      await operation();
      checks.push({name, ok: true});
    } catch (error) {
      checks.push({name, ok: false, code: errorCode(error)});
    }
  };

  await run("database.ping", () => prisma.$queryRaw`SELECT 1`);

  try {
    const columns = await prisma.$queryRaw<Array<{table_name: string; column_name: string}>>`
      SELECT table_name, column_name
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND (
          (table_name = 'Order' AND column_name = 'completedAt')
          OR (table_name = 'OrderEvent' AND column_name = 'telegramUpdateId')
          OR (table_name = 'Customer' AND column_name IN ('telegramUserId', 'telegramUsername'))
        )
    `;
    const present = new Set(columns.map((column) => `${column.table_name}.${column.column_name}`));
    const expected = ["Order.completedAt", "OrderEvent.telegramUpdateId", "Customer.telegramUserId", "Customer.telegramUsername"];
    const missingColumns = expected.filter((column) => !present.has(column));
    checks.push({name: "schema.required_columns", ok: missingColumns.length === 0, ...(missingColumns.length ? {code: `MISSING:${missingColumns.join(",")}`} : {})});
  } catch (error) {
    checks.push({name: "schema.required_columns", ok: false, code: errorCode(error)});
  }

  let organizations: Array<{id: string}> = [];
  await run("organization.list", async () => {
    organizations = await prisma.organization.findMany({select: {id: true}, take: 100});
  });
  await run("membership.withOrganization", () => prisma.membership.findMany({take: 1, include: {organization: true}}));

  for (const organization of organizations) {
    const organizationId = organization.id;
    await run("orders.count", () => prisma.order.count({where: {organizationId}}));
    await run("orders.list", () => prisma.order.findMany({
      where: {organizationId},
      include: {customer: true, items: true},
      orderBy: {createdAt: "desc"},
      take: 1
    }));
    await run("products.list", () => prisma.product.findMany({
      where: {organizationId, active: true},
      orderBy: {name: "asc"},
      take: 1
    }));
    await run("customers.list", () => prisma.customer.findMany({
      where: {organizationId},
      orderBy: {name: "asc"},
      take: 1
    }));
  }

  const failed = checks.filter((check) => !check.ok);
  return NextResponse.json(
    {status: failed.length ? "error" : "ok", organizationsChecked: organizations.length, checks},
    {status: failed.length ? 503 : 200, headers: {"Cache-Control": "no-store"}}
  );
}
