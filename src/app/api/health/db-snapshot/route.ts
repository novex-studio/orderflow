import {NextResponse} from "next/server";
import {prisma} from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [users, organizations, memberships] = await Promise.all([
      prisma.user.count(),
      prisma.organization.count(),
      prisma.membership.count()
    ]);

    return NextResponse.json(
      {status: "ok", counts: {users, organizations, memberships}},
      {headers: {"Cache-Control": "no-store"}}
    );
  } catch (error) {
    const value = error as {code?: unknown; name?: unknown};
    const code =
      typeof value?.code === "string"
        ? value.code
        : typeof value?.name === "string"
          ? value.name
          : "UNKNOWN";

    console.error("[database-health] count queries failed", code);
    return NextResponse.json(
      {status: "error", code},
      {status: 503, headers: {"Cache-Control": "no-store"}}
    );
  }
}
