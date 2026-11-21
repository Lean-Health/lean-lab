import { appendFile, mkdir } from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { message?: string; path?: string } | null;
  const message = String(body?.message ?? "error").slice(0, 240).replace(/[\r\n]/g, " ");
  const where = String(body?.path ?? "").slice(0, 120);
  const line = JSON.stringify({ at: new Date().toISOString(), where, message }) + "\n";
  const file = path.join(process.cwd(), "data", "error-log.ndjson");
  await mkdir(path.dirname(file), { recursive: true });
  await appendFile(file, line);
  return NextResponse.json({ ok: true });
}
