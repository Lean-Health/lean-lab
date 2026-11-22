import { NextResponse } from "next/server";
import { storeFailure } from "@/lib/data-mode";
import { labProfile } from "@/lib/foundation/apply";
import { mutateLocal } from "@/lib/local-db/store";

export async function GET() {
  try {
    const profile = await mutateLocal((db) => labProfile(db));
    return NextResponse.json(profile);
  } catch (error) {
    return NextResponse.json({ error: storeFailure(error) }, { status: 503 });
  }
}
