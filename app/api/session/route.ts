import { NextResponse } from "next/server";
import { isRole } from "@/core/domain/foundation";
import { openSession, rejectsFallbackSecret, sealSession, SESSION_COOKIE, sessionCookieHeader } from "@/core/auth/session";
import { currentDemoCode, findAccount, passwordAndTotpOk } from "@/lib/foundation/apply";
import { mutateLocal } from "@/lib/local-db/store";

export async function GET(request: Request) {
  const session = await openSession(cookieValue(request));
  if (!session || !isRole(session.role)) {
    return NextResponse.json({ session: null });
  }
  return NextResponse.json({ session: { name: session.name, role: session.role } });
}

export async function POST(request: Request) {
  if (process.env.NEXT_PUBLIC_DATA_STORE !== "local") {
    return NextResponse.json({ error: "Login for the cloud project is not on this branch." }, { status: 404 });
  }
  if (rejectsFallbackSecret()) {
    return NextResponse.json({ error: "Set LOCAL_SESSION_SECRET before real data." }, { status: 503 });
  }
  const body = (await request.json().catch(() => null)) as { email?: string; password?: string; code?: string } | null;
  if (!body?.email || !body.password) {
    return NextResponse.json({ error: "Email and password are required." }, { status: 400 });
  }
  const result = await mutateLocal((db) => {
    const account = findAccount(db, String(body.email ?? ""));
    if (!account || !isRole(String(account.role))) return { error: "Unknown account." as const };
    const check = passwordAndTotpOk(account, String(body.password ?? ""), body.code);
    if (check === "password") return { error: "Email or password is wrong." as const };
    if (check === "totp") {
      return {
        needsTotp: true as const,
        demoCode: process.env.REAL_DATA === "1" ? null : currentDemoCode(account.totp_secret ? String(account.totp_secret) : null),
      };
    }
    return {
      id: String(account.id),
      role: String(account.role),
      name: String(account.display_name),
    };
  });
  if ("error" in result) return NextResponse.json(result, { status: 401 });
  if ("needsTotp" in result) return NextResponse.json(result);
  const token = await sealSession({ id: result.id, role: result.role, name: result.name });
  const response = NextResponse.json({ name: result.name, role: result.role });
  response.headers.set("Set-Cookie", sessionCookieHeader(token));
  return response;
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.headers.set("Set-Cookie", `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
  return response;
}

function cookieValue(request: Request): string | null {
  const cookie = request.headers.get("cookie") ?? "";
  const match = cookie.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${SESSION_COOKIE}=`));
  return match ? decodeURIComponent(match.slice(SESSION_COOKIE.length + 1)) : null;
}
