import { describe, expect, it } from "vitest";
import {
  chooseScanRoute,
  GEMINI_SCAN_MODELS,
  isCaseUrgent,
  isRetryableGeminiError,
  isReceivedToday,
  labRequestSlide,
  reportSigner,
} from "@/core/domain/demo-flow";

describe("demo flow", () => {
  it("treats urgency as a field, not a digit in the case id", () => {
    expect(isCaseUrgent({ is_urgent: true })).toBe(true);
    expect(isCaseUrgent({ is_urgent: false })).toBe(false);
    expect(isCaseUrgent({ is_urgent: null })).toBe(false);
    expect(isCaseUrgent({ is_urgent: false })).toBe(false);
  });

  it("does not mark a case urgent because its id ends with 7", () => {
    expect(isCaseUrgent({ id: "DEMO-2026-0007", is_urgent: false })).toBe(false);
    expect(isCaseUrgent({ id: "DEMO-2026-0001", is_urgent: true })).toBe(true);
  });

  it("keeps only cases received on the local calendar day", () => {
    const now = new Date(2026, 10, 17, 23, 30);
    expect(isReceivedToday("2026-11-17T08:00:00", now)).toBe(true);
    expect(isReceivedToday("2026-11-16T23:00:00", now)).toBe(false);
    expect(isReceivedToday(null, now)).toBe(false);
    expect(isReceivedToday("not-a-date", now)).toBe(false);
  });

  it("builds a pending slide label for IHC and molecular requests", () => {
    expect(labRequestSlide("IHC", "A1")).toEqual({
      stainType: "IHC",
      label: "A1-IHC",
      name: "IHC",
    });
    expect(labRequestSlide("MOLECULAR", " B2 ")).toEqual({
      stainType: "MOLECULAR",
      label: "B2-MOL",
      name: "molecular test",
    });
    expect(labRequestSlide("IHC", "  ").label).toBe("A1-IHC");
  });

  it("prints the signed-in pathologist, or an explicit unsigned line", () => {
    expect(reportSigner(" Dr. Elena Rossi ")).toBe("Dr. Elena Rossi");
    expect(reportSigner("")).toBe("Not signed");
    expect(reportSigner(null)).toBe("Not signed");
  });

  it("uses Gemini for images and PDFs, then OpenAI only when Gemini is absent", () => {
    expect(chooseScanRoute({ hasOpenAi: true, hasGemini: true, mimeType: "image/jpeg" })).toBe("gemini");
    expect(chooseScanRoute({ hasOpenAi: true, hasGemini: true, mimeType: "application/pdf" })).toBe("gemini");
    expect(chooseScanRoute({ hasOpenAi: true, hasGemini: false, mimeType: "image/jpeg" })).toBe("openai");
    expect(chooseScanRoute({ hasOpenAi: true, hasGemini: false, mimeType: "application/pdf" })).toBe("none");
    expect(GEMINI_SCAN_MODELS[0]).toBe("gemini-flash-lite-latest");
    expect(GEMINI_SCAN_MODELS.at(-1)).toBe("gemini-3.8-flash");
    expect(isRetryableGeminiError("429 quota exceeded")).toBe(true);
    expect(isRetryableGeminiError("model not found")).toBe(true);
    expect(isRetryableGeminiError("invalid api key")).toBe(false);
  });
});
