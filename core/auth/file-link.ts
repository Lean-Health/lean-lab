import { createHmac, timingSafeEqual } from "crypto";
import { sessionSecret } from "@/core/auth/session";

export function fileSignature(filePath: string, exp: number): string {
  return createHmac("sha256", sessionSecret()).update(`${filePath}|${exp}`).digest("hex");
}

export function signedFileUrl(filePath: string, now = Date.now()): string {
  const exp = Math.floor(now / 1000) + 300;
  const sig = fileSignature(filePath, exp);
  return `/api/files?path=${encodeURIComponent(filePath)}&exp=${exp}&sig=${sig}`;
}

export function fileSignatureOk(filePath: string, exp: string, sig: string, now = Date.now()): boolean {
  const expires = Number(exp);
  if (!Number.isFinite(expires) || expires * 1000 < now) return false;
  const expected = fileSignature(filePath, expires);
  if (expected.length !== sig.length) return false;
  return timingSafeEqual(Buffer.from(expected), Buffer.from(sig));
}
