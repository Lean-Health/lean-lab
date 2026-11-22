import { describe, expect, it } from "vitest";
import {
  accessionStatusCounts,
  chooseScanRoute,
  GEMINI_SCAN_MODELS,
  isCaseUrgent,
  isInAccessionWindow,
  isOnLabWorklist,
  isRetryableGeminiError,
  isReceivedToday,
  labRequestSlide,
  labWorklistBadge,
  matchesAccessionSearch,
  reportSigner,
  stainsForRequest,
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

  it("opens accessioning on today, then this week, then everything", () => {
    const now = new Date(2026, 10, 18, 15, 0);
    expect(isInAccessionWindow("2026-11-18T09:00:00", "today", now)).toBe(true);
    expect(isInAccessionWindow("2026-11-16T09:00:00", "today", now)).toBe(false);
    expect(isInAccessionWindow("2026-11-16T09:00:00", "week", now)).toBe(true);
    expect(isInAccessionWindow("2026-11-15T09:00:00", "week", now)).toBe(false);
    expect(isInAccessionWindow("2026-11-15T09:00:00", "all", now)).toBe(true);
    expect(isInAccessionWindow(null, "today", now)).toBe(false);
  });

  it("searches accessioning by name, case or specimen and counts the visible statuses", () => {
    const rows = [
      { id: "DEMO-2026-0012", patient_name: "Luca Romano", specimen_type: "Gastric biopsy", status: "registered" },
      { id: "DEMO-2026-0007", patient_name: "Anna Schmidt", specimen_type: "Breast core", status: "registered" },
    ];
    expect(matchesAccessionSearch(rows[0], "romano")).toBe(true);
    expect(matchesAccessionSearch(rows[0], "0012")).toBe(true);
    expect(matchesAccessionSearch(rows[0], "breast")).toBe(false);
    expect(matchesAccessionSearch(rows[0], "  ")).toBe(true);
    expect(accessionStatusCounts(rows.filter((row) => matchesAccessionSearch(row, "biopsy")))).toEqual([
      { status: "registered", count: 1 },
    ]);
  });

  it("keeps a processing case off the lab list until a pending slide exists", () => {
    expect(isOnLabWorklist({ status: "processing", pendingSlides: 0 })).toBe(false);
    expect(isOnLabWorklist({ status: "processing", pendingSlides: 1 })).toBe(true);
    expect(isOnLabWorklist({ status: "macro_done", pendingSlides: 0 })).toBe(true);
    expect(labWorklistBadge({ status: "processing", assigned: true })).toBe("additional");
    expect(labWorklistBadge({ status: "processing", assigned: false })).toBe("new");
  });

  it("offers only the stains that belong to the button the pathologist pressed", () => {
    expect(stainsForRequest("IHC").map((row) => row.displayLabel)).toEqual(["IHC - HER2", "IHC - Ki67"]);
    expect(stainsForRequest("MOLECULAR").map((row) => row.displayLabel)).toEqual(["Molecular"]);
    expect(stainsForRequest("any").map((row) => row.displayLabel)).toContain("PAS");
  });
});
