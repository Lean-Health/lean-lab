import { describe, expect, it } from "vitest";
import {
  averageAgeOfOpenCases,
  bottleneck,
  buildInsights,
  isInPeriod,
  planDistribution,
  type MetricsCase,
} from "@/lib/coordinator-metrics";

const now = new Date("2026-11-17T12:00:00");
const daysAgo = (n: number) => new Date(now.getTime() - n * 86_400_000).toISOString();

describe("coordinator metrics", () => {
  it("filters cases by intake period", () => {
    const c: MetricsCase = { id: "a", status: "registered", created_at: daysAgo(20) };
    expect(isInPeriod(c, "today", now)).toBe(false);
    expect(isInPeriod(c, "this_month", now)).toBe(false);
    expect(isInPeriod(c, "last_month", now)).toBe(true);
  });

  it("averages the age of open cases only", () => {
    const cases: MetricsCase[] = [
      { id: "a", status: "registered", created_at: daysAgo(2) },
      { id: "b", status: "diagnosis_pending", created_at: daysAgo(4) },
      { id: "c", status: "reported", created_at: daysAgo(30) },
    ];
    expect(averageAgeOfOpenCases(cases, now)).toBe(3);
  });

  it("counts cases back in the lab in the lab queue", () => {
    const cases: MetricsCase[] = [
      { id: "a", status: "processing" },
      { id: "b", status: "macro_done" },
      { id: "c", status: "diagnosis_pending" },
    ];
    expect(bottleneck(cases)).toEqual({ name: "Histology Lab", count: 2 });
  });

  it("sends urgent and older cases to the least loaded pathologist first", () => {
    const plan = planDistribution(
      [
        { id: "old", status: "diagnosis_pending", created_at: daysAgo(5) },
        { id: "urgent", status: "diagnosis_pending", created_at: daysAgo(1), is_urgent: true },
      ],
      [
        { name: "Dr. A", count: 4 },
        { name: "Dr. B", count: 0 },
      ]
    );
    expect(plan.get("urgent")).toBe("Dr. B");
    expect(plan.get("old")).toBe("Dr. B");
  });

  it("flags overload and urgent unassigned cases from the data", () => {
    const cases: MetricsCase[] = [
      ...Array.from({ length: 5 }, (_, i) => ({
        id: `r${i}`,
        status: "diagnosis_pending",
        assigned_pathologist: "Dr. A",
        created_at: daysAgo(1),
      })),
      { id: "u", status: "diagnosis_pending", is_urgent: true, created_at: daysAgo(1) },
    ];
    const texts = buildInsights(cases, ["Dr. A", "Dr. B"], now).map((i) => i.text);
    expect(texts.some((t) => t.includes("1 urgent case is ready"))).toBe(true);
    expect(texts.some((t) => t.startsWith("Dr. A has 5 open cases"))).toBe(true);
    expect(texts.some((t) => t.includes("from Dr. A to Dr. B"))).toBe(true);
  });
});
