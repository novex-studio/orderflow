import {NextResponse} from "next/server";
import {prisma} from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Check = {name: string; ok: boolean; code?: string};

async function check(name: string, operation: () => Promise<unknown>): Promise<Check> {
  try {
    await operation();
    return {name, ok: true};
  } catch (error) {
    const value = error as {code?: unknown; name?: unknown};
    const code = typeof value?.code === "string" ? value.code : typeof value?.name === "string" ? value.name : "UNKNOWN";
    console.error("[orders-health]", name, code);
    return {name, ok: false, code};
  }
}

export async function GET() {
  const checks: Check[] = [];
  try {
    const organizations = await prisma.organization.findMany({
      select: {id: true},
      orderBy: {createdAt: "asc"},
      take: 100
    });
    checks.push({name: "organization.list", ok: true});

    const membership = await check("membership.withOrganization", () =>
      prisma.membership.findMany({take: 1, include: {organization: true}})
    );
    checks.push(membership);

    for (let index = 0; index < organizations.length; index += 1) {
      const organizationId = organizations[index].id;
      const prefix = `tenant[${index + 1}]`;

      checks.push(await check(`${prefix}.order.count`, () =>
        prisma.order.count({where: {organizationId}})
      ));
      checks.push(await check(`${prefix}.order.findManyWithRelations`, () =>
        prisma.order.findMany({
          where: {organizationId},
          include: {customer: true, items: true},
          orderBy: {createdAt: "desc"},
          take: 1
        })
      ));
      checks.push(await check(`${prefix}.product.findMany`, () =>
        prisma.product.findMany({
          where: {organizationId, active: true},
          orderBy: {name: "asc"},
          take: 1
        })
      ));
      checks.push(await check(`${prefix}.customer.findMany`, () =>
        prisma.customer.findMany({
          where: {organizationId},
          orderBy: {name: "asc"},
          take: 1
        })
      ));
    }

    const failed = checks.filter((item) => !item.ok);
    return NextResponse.json({
      status: failed.length === 0 ? "ok" : "query_failure",
      organizationsChecked: organizations.length,
      checks
    }, {
      status: failed.length === 0 ? 200 : 503,
      headers: {"Cache-Control": "no-store"}
    });
  } catch (error) {
    const value = error as {code?: unknown; name?: unknown};
    const code = typeof value?.code === "string" ? value.code : typeof value?.name === "string" ? value.name : "UNKNOWN";
    console.error("[orders-health] bootstrap", code);
    return NextResponse.json({status: "error", code}, {
      status: 503,
      headers: {"Cache-Control": "no-store"}
    });
  }
}
