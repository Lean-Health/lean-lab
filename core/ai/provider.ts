import { aiHostAllowed as hostAllowed } from "@/core/domain/foundation";

export type AiProvider = "none" | "local" | "eu" | "cloud_demo";

/**
 * AI provider from env. Default "none" (pilot: AI off).
 * - none: no external AI
 * - local / eu: future compliant providers (also enable gated UI/actions)
 * - cloud_demo: enable existing OpenAI + Gemini calls (synthetic data / demo only)
 */
export function getAiProvider(): AiProvider {
  const raw = (process.env.AI_PROVIDER ?? "none").trim().toLowerCase();
  if (raw === "local" || raw === "eu" || raw === "cloud_demo") return raw;
  return "none";
}

export function isAiEnabled(): boolean {
  return getAiProvider() !== "none";
}

export function realDataMode(): boolean {
  return process.env.REAL_DATA === "1";
}

/** Refuses a host that sits outside the configured boundary. */
export function assertAiHost(host: string): void {
  if (!hostAllowed(getAiProvider(), host, realDataMode())) {
    throw new Error("This AI destination is outside the allowed boundary.");
  }
}
