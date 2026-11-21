import { NextResponse } from "next/server";
import { isRole, type Role } from "@/core/domain/foundation";
import { openSession, SESSION_COOKIE } from "@/core/auth/session";
import { runLocalOp } from "@/lib/local-db/store";
import type { LocalOp } from "@/lib/local-db/engine";

export async function POST(request: Request) {
  if (process.env.NEXT_PUBLIC_DATA_STORE !== "local") {
    return NextResponse.json(
      { data: null, error: { message: "Local database is off", details: null, hint: null, code: null } },
      { status: 404 }
    );
  }
  const op = (await request.json()) as LocalOp;
  delete op.actor;
  const cookie = request.headers.get("cookie") ?? "";
  const match = cookie.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${SESSION_COOKIE}=`));
  const session = await openSession(match ? decodeURIComponent(match.slice(SESSION_COOKIE.length + 1)) : null);
  if (session && isRole(session.role)) {
    op.actor = { id: session.id, role: session.role as Role, name: session.name };
  }
  const result = await runLocalOp(op);
  return NextResponse.json(result);
}
