import { readFile } from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import { fileSignatureOk } from "@/core/auth/file-link";
import { openSession, SESSION_COOKIE } from "@/core/auth/session";
import { dataBackend, storeFailure } from "@/lib/data-mode";
import { readCloudFile } from "@/lib/local-db/postgres";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const raw = url.searchParams.get("path") ?? "";
  const safe = raw.replace(/\\/g, "/").replace(/^\/+/, "");
  if (!safe || safe.includes("..")) {
    return NextResponse.json({ error: "Bad path." }, { status: 400 });
  }
  const signed = fileSignatureOk(safe, url.searchParams.get("exp") ?? "", url.searchParams.get("sig") ?? "");
  if (!signed) {
    const cookie = request.headers.get("cookie") ?? "";
    const match = cookie.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${SESSION_COOKIE}=`));
    const session = await openSession(match ? decodeURIComponent(match.slice(SESSION_COOKIE.length + 1)) : null);
    if (!session) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }
  if (dataBackend() === "postgres") {
    try {
      const stored = await readCloudFile(safe);
      if (!stored) return NextResponse.json({ error: "File not found." }, { status: 404 });
      return new NextResponse(Buffer.from(stored.bytes), {
        headers: { "content-type": stored.contentType || contentType(safe), "cache-control": "private, max-age=60" },
      });
    } catch (error) {
      return NextResponse.json({ error: storeFailure(error) }, { status: 503 });
    }
  }
  const roots = [
    path.join(process.cwd(), "data", "private-uploads"),
    path.join(process.cwd(), "public", "local-uploads"),
  ];
  for (const root of roots) {
    const full = path.join(root, safe);
    if (!full.startsWith(root)) continue;
    try {
      const bytes = await readFile(full);
      return new NextResponse(bytes, {
        headers: { "content-type": contentType(safe), "cache-control": "private, max-age=60" },
      });
    } catch {
      // Try the next root.
    }
  }
  return NextResponse.json({ error: "File not found." }, { status: 404 });
}

function contentType(filePath: string): string {
  if (filePath.endsWith(".pdf")) return "application/pdf";
  if (filePath.endsWith(".png")) return "image/png";
  if (filePath.endsWith(".jpg") || filePath.endsWith(".jpeg")) return "image/jpeg";
  if (filePath.endsWith(".webp")) return "image/webp";
  return "application/octet-stream";
}
