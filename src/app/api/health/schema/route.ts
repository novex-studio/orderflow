import {createHash} from "node:crypto";
import {headers} from "next/headers";
import {NextResponse} from "next/server";
import {auth} from "@/lib/auth";
import {prisma} from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const expectedColumns: Record<string, string[]> = {
  Order: [
    "id", "organizationId", "customerId", "orderNumber", "status", "currency",
    "subtotalAmount", "totalAmount", "note", "createdAt", "updatedAt", "completedAt"
  ],
  Customer: [
    "id", "organizationId", "name", "email", "phone", "notes", "telegramUserId",
    "telegramUsername", "createdAt", "updatedAt"
  ],
  OrderItem: [
    "id", "organizationId", "orderId", "productId", "nameSnapshot", "skuSnapshot",
    "unitPriceAmount", "quantity", "lineTotalAmount", "createdAt"
  ]
};

function databaseFingerprint(connectionString: string) {
  const url = new URL(connectionString);
  const host = url.hostname.replace("-pooler.", ".");
  const identity = [host, url.pathname, decodeURIComponent(url.username)].join("|");
  return createHash("sha256").update(identity).digest("hex").slice(0, 16);
}

export async function GET() {
  const session = await auth.api.getSession({headers: await headers()});
  if (!session) {
    return NextResponse.json({error: "UNAUTHORIZED"}, {status: 401, headers: {"Cache-Control": "no-store"}});
  }

  try {
    const rows = await prisma.$queryRaw<Array<{table_name: string; column_name: string}>>`
      SELECT table_name, column_name
      FROM information_schema.columns
      WHERE table_schema = current_schema()
        AND table_name IN ('Order', 'Customer', 'OrderItem')
    `;
    const present = new Set(rows.map((row) => `${row.table_name}.${row.column_name}`));
    const missing = Object.entries(expectedColumns).flatMap(([table, columns]) =>
      columns.filter((column) => !present.has(`${table}.${column}`)).map((column) => `${table}.${column}`)
    );
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error("DATABASE_URL_MISSING");

    return NextResponse.json({
      status: missing.length === 0 ? "ok" : "schema_mismatch",
      databaseFingerprint: databaseFingerprint(connectionString),
      missingColumns: missing
    }, {status: missing.length === 0 ? 200 : 503, headers: {"Cache-Control": "no-store"}});
  } catch (error) {
    console.error("[schema-health] Check failed", error instanceof Error ? error.message : "UNKNOWN_ERROR");
    return NextResponse.json({status: "error", message: "Schema check failed"}, {
      status: 503,
      headers: {"Cache-Control": "no-store"}
    });
  }
}
