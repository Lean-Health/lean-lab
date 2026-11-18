export function isCaseUrgent(caseRow: { is_urgent?: boolean | null; id?: string }): boolean {
  return caseRow.is_urgent === true;
}

export function isReceivedToday(createdAt: string | null | undefined, now: Date): boolean {
  if (!createdAt) return false;
  const received = new Date(createdAt);
  if (Number.isNaN(received.getTime())) return false;
  return (
    received.getFullYear() === now.getFullYear() &&
    received.getMonth() === now.getMonth() &&
    received.getDate() === now.getDate()
  );
}

export function labRequestSlide(kind: "IHC" | "MOLECULAR", blockLabel: string | null | undefined) {
  const label = blockLabel?.trim() || "A1";
  if (kind === "IHC") {
    return { stainType: "IHC" as const, label: `${label}-IHC`, name: "IHC" };
  }
  return { stainType: "MOLECULAR" as const, label: `${label}-MOL`, name: "molecular test" };
}

export function reportSigner(name: string | null | undefined): string {
  const trimmed = name?.trim();
  return trimmed ? trimmed : "Not signed";
}

export const GEMINI_SCAN_MODELS = [
  "gemini-flash-lite-latest",
  "gemini-3.1-flash-lite",
  "gemini-3.5-flash-lite",
  "gemini-3.8-flash",
] as const;

export function isRetryableGeminiError(message: string): boolean {
  const text = message.toLowerCase();
  return (
    text.includes("429") ||
    text.includes("404") ||
    text.includes("quota") ||
    text.includes("not found") ||
    text.includes("resource exhausted") ||
    text.includes("not supported") ||
    text.includes("unavailable")
  );
}

export type ScanRoute = "gemini" | "openai" | "none";

export function chooseScanRoute(input: {
  hasOpenAi: boolean;
  hasGemini: boolean;
  mimeType: string;
}): ScanRoute {
  if (input.hasGemini) return "gemini";
  if (input.hasOpenAi && input.mimeType !== "application/pdf") return "openai";
  return "none";
}
