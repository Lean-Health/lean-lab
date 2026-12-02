import { NextResponse } from "next/server";
import { isRole, type Role } from "@/core/domain/foundation";
import { openSession, SESSION_COOKIE } from "@/core/auth/session";
import { storeFailure } from "@/lib/data-mode";
import { applyFoundation, foundationView, type Actor } from "@/lib/foundation/apply";
import { forgetStoredFile } from "@/lib/local-db/files";
import { mutateLocal } from "@/lib/local-db/store";

async function actorFrom(request: Request): Promise<Actor | null> {
  const cookie = request.headers.get("cookie") ?? "";
  const match = cookie.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${SESSION_COOKIE}=`));
  const session = await openSession(match ? decodeURIComponent(match.slice(SESSION_COOKIE.length + 1)) : null);
  if (!session || !isRole(session.role)) return null;
  return { id: session.id, role: session.role as Role, name: session.name };
}

export async function GET(request: Request) {
  const actor = await actorFrom(request);
  if (!actor) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const url = new URL(request.url);
  const view = url.searchParams.get("view") ?? "notifications";
  try {
    const data = await mutateLocal((db) => foundationView(db, view, url.searchParams, actor));
    return NextResponse.json({ data });
  } catch (error) {
    return NextResponse.json({ error: storeFailure(error) }, { status: 503 });
  }
}

export async function POST(request: Request) {
  const actor = await actorFrom(request);
  if (!actor) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const body = (await request.json()) as { action?: string };
  if (!body.action) return NextResponse.json({ error: "Missing action." }, { status: 400 });
  try {
    const result = await mutateLocal((db) => applyFoundation(db, body as { action: string }, actor));
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
    if (body.action === "removePhoto") {
      const stored = result.data as { path?: unknown };
      const filePath = String(stored?.path ?? "");
      if (filePath) {
        try {
          await forgetStoredFile(filePath);
        } catch (error) {
          storeFailure(error);
        }
      }
      return NextResponse.json({ removed: true });
    }
    return NextResponse.json(result.data);
  } catch (error) {
    return NextResponse.json({ error: storeFailure(error) }, { status: 503 });
  }
}
