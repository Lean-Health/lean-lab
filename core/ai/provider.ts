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
