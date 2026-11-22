export const SESSION_COOKIE = "lean_session";
const FALLBACK_SECRET = "lean-lab-local-session";
const EIGHT_HOURS_MS = 8 * 60 * 60 * 1000;

export interface SessionPayload {
  id: string;
  role: string;
  name: string;
  exp: number;
}

export function sessionSecret(): string {
  return process.env.LOCAL_SESSION_SECRET?.trim() || FALLBACK_SECRET;
}

export function rejectsFallbackSecret(): boolean {
  if (sessionSecret() !== FALLBACK_SECRET) return false;
  return process.env.REAL_DATA === "1" || process.env.DATA_BACKEND === "postgres" || process.env.NEXT_PUBLIC_DATA_STORE === "document";
}

async function hmacHex(value: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(sessionSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value));
  return [...new Uint8Array(signature)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function sealSession(input: Omit<SessionPayload, "exp">, now = Date.now()): Promise<string> {
  const payload: SessionPayload = { ...input, exp: now + EIGHT_HOURS_MS };
  const body = btoa(JSON.stringify(payload));
  const sig = await hmacHex(body);
  return `${body}.${sig}`;
}

export async function openSession(token: string | undefined | null, now = Date.now()): Promise<SessionPayload | null> {
  if (!token) return null;
  const dot = token.lastIndexOf(".");
  if (dot <= 0) return null;
  const body = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expected = await hmacHex(body);
  if (expected.length !== sig.length) return null;
  let diff = 0;
  for (let i = 0; i < expected.length; i += 1) diff |= expected.charCodeAt(i) ^ sig.charCodeAt(i);
  if (diff !== 0) return null;
  try {
    const payload = JSON.parse(atob(body)) as SessionPayload;
    if (!payload.exp || payload.exp < now) return null;
    if (!payload.id || !payload.role || !payload.name) return null;
    return payload;
  } catch {
    return null;
  }
}

function cookieFlags(): string {
  const secure = process.env.VERCEL === "1" ? "; Secure" : "";
  return `Path=/; HttpOnly; SameSite=Lax${secure}`;
}

export function sessionCookieHeader(token: string): string {
  return `${SESSION_COOKIE}=${token}; ${cookieFlags()}; Max-Age=${EIGHT_HOURS_MS / 1000}`;
}

export function clearedSessionCookie(): string {
  return `${SESSION_COOKIE}=; ${cookieFlags()}; Max-Age=0`;
}
