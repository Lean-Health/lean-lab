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

export type AccessionWindow = "today" | "week" | "all";

export function isInAccessionWindow(
  createdAt: string | null | undefined,
  window: AccessionWindow,
  now: Date
): boolean {
  if (window === "all") return true;
  if (!createdAt) return false;
  const received = new Date(createdAt);
  if (Number.isNaN(received.getTime())) return false;
  if (window === "today") return isReceivedToday(createdAt, now);
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const monday = new Date(day);
  monday.setDate(day.getDate() - ((day.getDay() + 6) % 7));
  const nextDay = new Date(day);
  nextDay.setDate(day.getDate() + 1);
  return received >= monday && received < nextDay;
}

export function matchesAccessionSearch(
  row: { id?: string | null; patient_name?: string | null; specimen_type?: string | null },
  query: string
): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return [row.id, row.patient_name, row.specimen_type].some((value) =>
    String(value ?? "").toLowerCase().includes(needle)
  );
}

export function accessionStatusCounts<T extends { status?: string | null }>(
  rows: T[]
): { status: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const row of rows) {
    const status = row.status || "unknown";
    counts.set(status, (counts.get(status) ?? 0) + 1);
  }
  return [...counts.entries()].map(([status, count]) => ({ status, count }));
}

export function isOnLabWorklist(input: { status: string; pendingSlides: number }): boolean {
  if (input.status === "macro_done") return true;
  return input.status === "processing" && input.pendingSlides > 0;
}

export function labWorklistBadge(input: { status: string; assigned: boolean }): "additional" | "new" | "waiting" {
  if (input.status === "processing" && input.assigned) return "additional";
  if (input.status === "processing") return "new";
  return "waiting";
}

export const EXTRA_STAIN_OPTIONS = [
  { stainType: "IHC", labelSuffix: "IHC-HER2", displayLabel: "IHC - HER2" },
  { stainType: "IHC", labelSuffix: "IHC-Ki67", displayLabel: "IHC - Ki67" },
  { stainType: "MOLECULAR", labelSuffix: "MOLECULAR", displayLabel: "Molecular" },
  { stainType: "PAS", labelSuffix: "PAS", displayLabel: "PAS" },
  { stainType: "SPECIAL_STAIN", labelSuffix: "SPECIAL_STAIN", displayLabel: "Special Stain" },
] as const;

export function stainsForRequest(kind: "IHC" | "MOLECULAR" | "any") {
  if (kind === "any") return EXTRA_STAIN_OPTIONS;
  return EXTRA_STAIN_OPTIONS.filter((row) => row.stainType === kind);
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
