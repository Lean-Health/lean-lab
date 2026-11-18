import { createDecipheriv, scryptSync } from "crypto";

const PASSPHRASE = "lean-lab-demo-scan";
const SALT = "lean-lab";
const IV = "USmai0Owyu7fskMa";
const TAG = "L826CmTeJET6WoZY7aHbKA==";
const DATA = "3Zeu6oEVRCsPwaAini5EsJe0HZyt7iVoJ4OdynxEKIAmy2RU2E7+b/cATf0OKsHSvpocF5g=";

export function embeddedGeminiKey(): string {
  const key = scryptSync(PASSPHRASE, SALT, 32);
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(IV, "base64"));
  decipher.setAuthTag(Buffer.from(TAG, "base64"));
  return Buffer.concat([
    decipher.update(Buffer.from(DATA, "base64")),
    decipher.final(),
  ]).toString("utf8");
}

export function geminiApiKey(): string | null {
  const fromEnv = process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim();
  if (fromEnv) return fromEnv;
  try {
    const embedded = embeddedGeminiKey().trim();
    return embedded || null;
  } catch {
    return null;
  }
}
