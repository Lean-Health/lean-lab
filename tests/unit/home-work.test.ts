import { describe, expect, it } from "vitest";
import { homeWorkForRole, type HomeCase } from "@/lib/home-work";

const now = new Date("2026-12-30T10:00:00");

const cases: HomeCase[] = [
  {
    id: "2026-0001",
    patient_name: "Ada Example",
    status: "registered",
    is_urgent: true,
    due_at: "2026-12-30T08:00:00",
    created_at: "2026-12-29T09:00:00",
  },
  {
    id: "2026-0002",
    patient_name: "Ben Example",
    status: "macro_done",
    due_at: "2026-12-31T17:00:00",
    created_at: "2026-12-29T10:00:00",
  },
  {
    id: "2026-0003",
    patient_name: "Cara Example",
    status: "diagnosis_pending",
    assigned_pathologist: "Dr Ada Klein",
    due_at: "2026-12-30T16:00:00",
    created_at: "2026-12-28T10:00:00",
  },
  {
    id: "2026-0004",
    patient_name: "Dan Example",
    status: "diagnosis_pending",
    assigned_pathologist: null,
    is_urgent: true,
    due_at: "2026-12-30T12:00:00",
    created_at: "2026-12-28T11:00:00",
  },
  {
    id: "2026-0005",
    patient_name: "Eve Example",
    status: "processing",
    assigned_pathologist: "Dr Ada Klein",
    due_at: "2026-12-29T17:00:00",
    created_at: "2026-12-27T11:00:00",
  },
  {
    id: "2026-0006",
    patient_name: "Fay Example",
    status: "reported",
    billing_status: "ready",
    assigned_pathologist: "Dr Ada Klein",
    created_at: "2026-12-26T11:00:00",
  },
  {
    id: "2026-0007",
    patient_name: "Gus Example",
    status: "diagnosis_pending",
    assigned_pathologist: "Dr Other",
    created_at: "2026-12-28T12:00:00",
  },
];

describe("home work", () => {
  it("shows a technician the macro and lab queues, by case number only", () => {
    const work = homeWorkForRole("technician", "Noah Keller", cases, now);
    expect(work.hideIdentity).toBe(true);
    expect(work.counts.map((row) => row.label)).toEqual(["Awaiting macro", "In the lab", "Late"]);
    expect(work.items.map((row) => row.id)).toEqual(["2026-0001", "2026-0002"]);
    expect(work.items.every((row) => row.title === row.id)).toBe(true);
    expect(work.items.some((row) => row.title.includes("Example"))).toBe(false);
    expect(work.items[0]?.href).toBe("/macro/2026-0001");
    expect(work.items[1]?.href).toBe("/micro/2026-0002");
  });

  it("shows a pathologist only the cases assigned to that reader", () => {
    const work = homeWorkForRole("pathologist", "Dr Ada Klein", cases, now);
    expect(work.hideIdentity).toBe(false);
    expect(work.items.map((row) => row.id)).toEqual(["2026-0005", "2026-0003"]);
    expect(work.items[0]?.title).toBe("Eve Example");
    expect(work.items.every((row) => row.href.startsWith("/diagnosis/"))).toBe(true);
    expect(work.worklistHref).toBe("/diagnosis");
  });

  it("puts late, then urgent, then held cases first, and keeps five rows", () => {
    const many: HomeCase[] = [
      ...cases,
      { id: "2026-0008", patient_name: "Hal Example", status: "registered", created_at: "2026-12-20T10:00:00" },
      { id: "2026-0009", patient_name: "Ira Example", status: "registered", created_at: "2026-12-21T10:00:00" },
      { id: "2026-0010", patient_name: "Jan Example", status: "registered", created_at: "2026-12-22T10:00:00" },
      {
        id: "2026-0011",
        patient_name: "Kim Example",
        status: "macro_done",
        is_urgent: true,
        due_at: "2026-12-31T17:00:00",
        created_at: "2026-12-29T12:00:00",
      },
    ];
    const work = homeWorkForRole("technician", "Noah Keller", many, now);
    expect(work.items).toHaveLength(5);
    expect(work.items.map((row) => row.id)).toEqual(["2026-0001", "2026-0011", "2026-0002", "2026-0008", "2026-0009"]);
    expect(work.items[0]?.reason).toBe("late");
    expect(work.items[1]?.reason).toBe("urgent");
    expect(work.items[2]?.reason).toBe("open");
  });

  it("shows a secretary cases waiting to be billed, with names", () => {
    const work = homeWorkForRole("secretary", "Nora Weiss", cases, now);
    expect(work.items.some((row) => row.id === "2026-0006" && row.title === "Fay Example")).toBe(true);
    expect(work.counts.some((row) => row.label === "To bill" && row.value === 1)).toBe(true);
    expect(work.worklistHref).toBe("/billing");
  });

  it("shows a coordinator unassigned cases, without patient names", () => {
    const work = homeWorkForRole("coordinator", "Sam Rossi", cases, now);
    expect(work.hideIdentity).toBe(true);
    expect(work.items.some((row) => row.id === "2026-0004")).toBe(true);
    expect(work.items.every((row) => row.title === row.id)).toBe(true);
    expect(work.worklistHref).toBe("/coordinator");
  });
});
