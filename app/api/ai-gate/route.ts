import { NextResponse } from "next/server";
import { AI_DEMO_COOKIE, aiDemoToken, aiDemoUnlocked } from "@/core/ai/demo-access";
import { demoAiPasswordOk } from "@/core/ai/demo-gate";

export async function GET() {
  return NextResponse.json({ unlocked: await aiDemoUnlocked() });
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const password = typeof body?.password === "string" ? body.password : "";
  if (!demoAiPasswordOk(password)) {
    return NextResponse.json({ error: "That password does not open AI." }, { status: 401 });
  }
  const response = NextResponse.json({ unlocked: true });
  response.cookies.set(AI_DEMO_COOKIE, aiDemoToken(), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 8,
  });
  return response;
}
