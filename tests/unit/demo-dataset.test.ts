import { describe, expect, it } from "vitest";
import { CASE_STATUSES } from "@/core/domain/case-lifecycle";
import { DEMO_CASES, DEMO_CASE_PREFIX } from "@/lib/demo-dataset";

const slidesOf = (c: (typeof DEMO_CASES)[number]) =>
  c.specimens.flatMap((s) => s.blocks.flatMap((b) => b.slides));

describe("demo dataset", () => {
  it("has unique demo ids", () => {
    const ids = DEMO_CASES.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.every((id) => id.startsWith(DEMO_CASE_PREFIX))).toBe(true);
  });

  it("covers every clinical status", () => {
    const statuses = new Set(DEMO_CASES.map((c) => c.status));
    for (const s of CASE_STATUSES) expect(statuses.has(s)).toBe(true);
  });

  it("keeps slides consistent with the case status", () => {
    for (const c of DEMO_CASES) {
      const slides = slidesOf(c);
      switch (c.status) {
        case "registered":
          expect(slides).toHaveLength(0);
          break;
        case "macro_done":
          expect(slides.length).toBeGreaterThan(0);
          expect(slides.every((s) => s.status === "pending")).toBe(true);
          break;
        case "processing":
          expect(slides.some((s) => s.status === "pending")).toBe(true);
          expect(slides.some((s) => s.status === "ready")).toBe(true);
          break;
        default:
          expect(slides.every((s) => s.status === "ready")).toBe(true);
      }
    }
  });

  it("only bills signed cases and assigns a pathologist from the lab", () => {
    for (const c of DEMO_CASES) {
      if (c.status !== "reported") expect(c.billingStatus).toBe("not_ready");
      else expect(c.billingStatus).not.toBe("not_ready");
      if (c.status === "processing" || c.status === "reported") {
        expect(c.pathologist).not.toBeNull();
      }
    }
  });
});
