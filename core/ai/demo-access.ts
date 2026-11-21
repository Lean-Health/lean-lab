import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { sessionSecret } from "@/core/auth/session";

export const AI_DEMO_COOKIE = "lean_ai_demo";

export function aiDemoToken(): string {
  return createHmac("sha256", sessionSecret()).update("ai-demo-ok").digest("hex");
}

export async function aiDemoUnlocked(): Promise<boolean> {
  const jar = await cookies();
  const value = jar.get(AI_DEMO_COOKIE)?.value ?? "";
  const expected = aiDemoToken();
  if (value.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(value), Buffer.from(expected));
}

export async function requireAiDemo(): Promise<void> {
  if (!(await aiDemoUnlocked())) {
    throw new Error("AI_LOCKED");
  }
}
