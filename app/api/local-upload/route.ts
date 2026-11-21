import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  if (process.env.NEXT_PUBLIC_DATA_STORE !== "local") {
    return NextResponse.json(
      { data: null, error: { message: "Local database is off" } },
      { status: 404 }
    );
  }
  const form = await request.formData();
  const file = form.get("file");
  const rawPath = String(form.get("path") || "upload");
  const safe = rawPath.replace(/[^a-zA-Z0-9._/-]/g, "_").replace(/^\/+/, "");
  if (!(file instanceof File)) {
    return NextResponse.json({ data: null, error: { message: "Missing file" } }, { status: 400 });
  }
  const destination = path.join(process.cwd(), "data", "private-uploads", safe);
  await mkdir(path.dirname(destination), { recursive: true });
  await writeFile(destination, Buffer.from(await file.arrayBuffer()));
  return NextResponse.json({ data: { path: safe }, error: null });
}
