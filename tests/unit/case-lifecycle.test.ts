import { describe, expect, it } from "vitest";
import {
  CASE_STATUSES,
  assertTransition,
  canTransition,
  normalizeStatus,
  type CaseStatus,
} from "@/core/domain/case-lifecycle";

const allowed: [CaseStatus, CaseStatus][] = [
  ["registered", "macro_done"],
  ["macro_done", "diagnosis_pending"],
  ["diagnosis_pending", "processing"],
  ["processing", "diagnosis_pending"],
  ["diagnosis_pending", "reported"],
];

describe("case lifecycle", () => {
  it.each(allowed)("allows %s -> %s", (from, to) => {
    expect(canTransition(from, to)).toBe(true);
  });

  const forbidden = CASE_STATUSES.flatMap((from) =>
    CASE_STATUSES.filter(
      (to) => !allowed.some(([a, b]) => a === from && b === to)
    ).map((to) => [from, to] as [CaseStatus, CaseStatus])
  );

  it.each(forbidden)("rejects %s -> %s", (from, to) => {
    expect(canTransition(from, to)).toBe(false);
    expect(() => assertTransition(from, to)).toThrow();
  });

  it("treats legacy closing statuses as reported", () => {
    expect(normalizeStatus("finalized")).toBe("reported");
    expect(normalizeStatus("archived")).toBe("reported");
    expect(normalizeStatus("billed")).toBe("reported");
    expect(() => assertTransition("finalized", "processing")).toThrow();
  });
});
