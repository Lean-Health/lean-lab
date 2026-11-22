import { createHmac } from "crypto";

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function encodeBase32(buffer: Buffer): string {
  let bits = "";
  for (const byte of buffer) bits += byte.toString(2).padStart(8, "0");
  let out = "";
  for (let i = 0; i < bits.length; i += 5) {
    out += ALPHABET[Number.parseInt(bits.slice(i, i + 5).padEnd(5, "0"), 2)];
  }
  return out;
}

export function decodeBase32(input: string): Buffer {
  const clean = input.toUpperCase().replace(/=+$/g, "").replace(/[^A-Z2-7]/g, "");
  let bits = "";
  for (const char of clean) {
    const value = ALPHABET.indexOf(char);
    if (value < 0) continue;
    bits += value.toString(2).padStart(5, "0");
  }
  const bytes: number[] = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) {
    bytes.push(Number.parseInt(bits.slice(i, i + 8), 2));
  }
  return Buffer.from(bytes);
}

export function hotp(secret: Buffer, counter: number): string {
  const bin = Buffer.alloc(8);
  bin.writeBigUInt64BE(BigInt(counter));
  const digest = createHmac("sha1", secret).update(bin).digest();
  const offset = digest[digest.length - 1] & 0xf;
  const word = digest.readUInt32BE(offset) & 0x7fffffff;
  return String(word % 1_000_000).padStart(6, "0");
}

export function totp(secret: Buffer, now = Date.now(), stepSeconds = 30): string {
  const counter = Math.floor(now / 1000 / stepSeconds);
  return hotp(secret, counter);
}

export function totpMatches(secret: Buffer, code: string, now = Date.now()): boolean {
  const trimmed = code.trim();
  if (!/^\d{6}$/.test(trimmed)) return false;
  return [-1, 0, 1].some((window) => totp(secret, now + window * 30_000) === trimmed);
}
