import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import { dataBackend, storeFailure, usesFoundationApi } from "@/lib/data-mode";
import { saveCloudFile } from "@/lib/local-db/postgres";

const MAX_BYTES = 10 * 1024 * 1024;

export async function POST(request: Request) {
  if (!usesFoundationApi()) {
    return NextResponse.json(
      { data: null, error: { message: "Local database is off" } },
      { status: 404 }
    );
  }
  const form = await request.formData();
  const file = form.get("file");
  const rawPath = String(form.get("path") || "upload");
  const safe = rawPath.replace(/[^a-zA-Z0-9._/-]/g, "_").replace(/^\/+/, "");
  if (!safe || safe.includes("..")) {
    return NextResponse.json({ data: null, error: { message: "Bad path" } }, { status: 400 });
  }
  if (!(file instanceof File)) {
    return NextResponse.json({ data: null, error: { message: "Missing file" } }, { status: 400 });
  }
  const bytes = Buffer.from(await file.arrayBuffer());
  if (bytes.length > MAX_BYTES) {
    return NextResponse.json({ data: null, error: { message: "The photo is too large." } }, { status: 400 });
  }
  const contentType = String(form.get("contentType") || file.type || "application/octet-stream");
  if (dataBackend() === "postgres") {
    try {
      await saveCloudFile(safe, bytes, contentType);
      return NextResponse.json({ data: { path: safe }, error: null });
    } catch (error) {
      return NextResponse.json({ data: null, error: { message: storeFailure(error) } }, { status: 503 });
    }
  }
  const destination = path.join(process.cwd(), "data", "private-uploads", safe);
  await mkdir(path.dirname(destination), { recursive: true });
  await writeFile(destination, bytes);
  return NextResponse.json({ data: { path: safe }, error: null });
}
