import { NextResponse } from "next/server";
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
  const result = await runLocalOp(op);
  return NextResponse.json(result);
}
