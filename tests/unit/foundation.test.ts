import { describe, expect, it } from "vitest";
import { totp } from "@/core/auth/totp";
import { fileSignatureOk, signedFileUrl } from "@/core/auth/file-link";
import {
  aiHostAllowed,
  dueTone,
  fixationWarning,
  insertTextBlock,
  notificationText,
  reconciliationGaps,
  resultsSignal,
  scanMismatch,
  suggestAssignee,
} from "@/core/domain/foundation";
import { applyFoundation, ensureFoundation, foundationView, type Actor } from "@/lib/foundation/apply";
import { applyLocalOp, emptyLocalDatabase, type LocalOp } from "@/lib/local-db/engine";

const now = new Date("2026-11-18T15:00:00.000Z");
const tech: Actor = { id: "tech.lab@lab.local", role: "technician", name: "Noah Keller" };
const pathologist: Actor = { id: "ada.klein@lab.local", role: "pathologist", name: "Dr. Ada Klein" };
const resident: Actor = { id: "lea.novak@lab.local", role: "resident", name: "Dr. Lea Novak" };
const secretary: Actor = { id: "nora.secretary@lab.local", role: "secretary", name: "Nora Weiss" };

function op(partial: Partial<LocalOp> & Pick<LocalOp, "table" | "action">): LocalOp {
  return {
    payload: undefined,
    filters: [],
    columns: "*",
    orders: [],
    limit: null,
    mode: "many",
    onConflict: null,
    ...partial,
  };
}

describe("phase 2 foundations", () => {
  it("turns a case red 20 hours before 11:00", () => {
    expect(dueTone("2026-11-19T11:00:00.000Z", now)).toBe("soon");
    expect(dueTone("2026-11-20T11:00:00.000Z", now)).toBe("ok");
  });

  it("sends a breast case to the other breast specialist when one is away", () => {
    const decision = suggestAssignee("breast", [
      { id: "ada", name: "Dr. Ada Klein", role: "pathologist", specialties: ["breast"], absentUntil: "2099-01-01", openWeight: 1, maxLoad: 10 },
      { id: "maya", name: "Dr. Maya Berg", role: "pathologist", specialties: ["breast"], absentUntil: null, openWeight: 4, maxLoad: 10 },
      { id: "lea", name: "Dr. Lea Novak", role: "resident", specialties: ["breast"], absentUntil: null, openWeight: 0, maxLoad: 10 },
    ], now);
    expect(decision.staffId).toBe("maya");
    expect(decision.reason).toContain("breast specialist");
  });

  it("names the slowest open order and then clears it", () => {
    const waiting = resultsSignal([
      { id: "1", marker: "Ki67", section: "ihc", status: "requested", requestedAt: "2026-11-16T15:00:00.000Z" },
    ], now);
    expect(waiting.ready).toBe(false);
    expect(waiting.label).toBe("Waiting: IHC Ki67, 2 days");
    expect(resultsSignal([
      { id: "1", marker: "Ki67", section: "ihc", status: "done", requestedAt: "2026-11-16T15:00:00.000Z" },
    ], now).ready).toBe(true);
  });

  it("blocks a scan from another case and keeps the alarm text free of names", () => {
    expect(scanMismatch("2026-0001", "2026-0002")).toContain("2026-0002");
    expect(notificationText("urgent_ready", "2026-0001")).not.toMatch(/Giulia|Braun/);
  });

  it("warns when breast fixation is 80 hours before HER2", () => {
    expect(fixationWarning("Breast core biopsy", 80, "HER2")).toMatch(/80/);
    expect(fixationWarning("Skin biopsy", 80, "HER2")).toBeNull();
  });

  it("flags a cassette that was not embedded", () => {
    expect(reconciliationGaps([{ caseId: "2026-0001", declared: 2, embedded: 1, cut: 1 }])).toHaveLength(1);
  });

  it("refuses cloud AI when real-data mode is on", () => {
    expect(aiHostAllowed("cloud_demo", "generativelanguage.googleapis.com", false)).toBe(true);
    expect(aiHostAllowed("cloud_demo", "generativelanguage.googleapis.com", true)).toBe(false);
    expect(aiHostAllowed("local", "127.0.0.1", false)).toBe(false);
    expect(aiHostAllowed("eu", "models.example.eu", false)).toBe(true);
  });

  it("matches the RFC 6238 test vector", () => {
    expect(totp(Buffer.from("12345678901234567890"), 59_000)).toBe("287082");
  });

  it("expires a file link after five minutes", () => {
    const url = new URL(signedFileUrl("request.pdf", 1_000_000), "http://lab.local");
    expect(fileSignatureOk("request.pdf", url.searchParams.get("exp") ?? "", url.searchParams.get("sig") ?? "", 1_000_000)).toBe(true);
    expect(fileSignatureOk("request.pdf", url.searchParams.get("exp") ?? "", url.searchParams.get("sig") ?? "", 1_000_000 + 301_000)).toBe(false);
  });

  it("gives two registrations different numbers", () => {
    const db = emptyLocalDatabase();
    const first = applyFoundation(db, { action: "nextCaseId" }, secretary, now);
    const second = applyFoundation(db, { action: "nextCaseId" }, secretary, now);
    expect(first.ok && second.ok && first.data).toBeTruthy();
    if (first.ok && second.ok) {
      expect(first.data).not.toEqual(second.data);
    }
  });

  it("keeps a resident off the final report and lets a senior countersign", () => {
    const db = emptyLocalDatabase();
    ensureFoundation(db, now);
    db.cases.push({ id: "2026-0009", status: "diagnosis_pending", patient_name: "Synthetic", created_at: now.toISOString() });
    const pending = applyFoundation(db, { action: "sign", caseId: "2026-0009", diagnosisText: "Adenoma." }, resident, now);
    expect(pending.ok && pending.data).toMatchObject({ status: "pending_review" });
    expect(db.cases[0].status).toBe("diagnosis_pending");
    const signed = applyFoundation(db, { action: "countersign", caseId: "2026-0009", diagnosisText: "Adenoma." }, pathologist, now);
    expect(signed.ok && signed.data).toMatchObject({ status: "reported", resident: "Dr. Lea Novak" });
    const finalReport = db.reports.find((row) => row.status === "signed");
    expect(finalReport?.resident_signed_by).toBe("Dr. Lea Novak");
    expect(finalReport?.signed_by).toBe("Dr. Ada Klein");
    const edit = applyLocalOp(db, op({
      table: "reports",
      action: "update",
      filters: [{ op: "eq", column: "case_id", value: "2026-0009" }],
      payload: { diagnosis_text: "Changed" },
    }));
    expect(edit.error?.message).toMatch(/addendum/i);
  });

  it("hides names from a technician and refuses to delete the audit trail", () => {
    const db = emptyLocalDatabase();
    db.cases.push({ id: "2026-0008", patient_name: "Hidden Person", dob: "1970-01-01", status: "macro_done" });
    db.case_events.push({ id: "e1", case_id: "2026-0008", action: "status" });
    const listed = applyLocalOp(db, op({
      table: "cases",
      action: "select",
      actor: tech,
    }));
    expect((listed.data as { patient_name: string | null }[])[0].patient_name).toBeNull();
    const removed = applyLocalOp(db, op({ table: "case_events", action: "delete" }));
    expect(removed.error).not.toBeNull();
    expect(db.case_events).toHaveLength(1);
  });

  it("does not change an invoice that was already prepared", () => {
    const db = emptyLocalDatabase();
    ensureFoundation(db, now);
    db.cases.push({ id: "2026-0007", status: "reported", created_at: now.toISOString() });
    db.specimens.push({ id: "s1", case_id: "2026-0007", label: "A" });
    const first = applyFoundation(db, { action: "invoice", caseId: "2026-0007" }, secretary, now);
    applyFoundation(db, { action: "setPrice", code: "specimen.first", price: 10 }, { id: "admin.lab@lab.local", role: "admin", name: "Lab Admin" }, now);
    const second = applyFoundation(db, { action: "invoice", caseId: "2026-0007" }, secretary, now);
    expect(first.ok && second.ok).toBe(true);
    if (first.ok && second.ok) expect(first.data).toEqual(second.data);
  });

  it("logs a blocking mismatch", () => {
    const db = emptyLocalDatabase();
    ensureFoundation(db, now);
    db.cases.push({ id: "2026-0001", status: "macro_done", created_at: now.toISOString() });
    const result = applyFoundation(db, { action: "scan", code: "2026-0002|A1|A1-HE", expectedCaseId: "2026-0001", step: "ready" }, tech, now);
    expect(result.ok).toBe(false);
    expect(db.scans.some((row) => row.ok === false)).toBe(true);
  });

  it("warns before a HER2 order when breast fixation is 80 hours", () => {
    const db = emptyLocalDatabase();
    ensureFoundation(db, now);
    db.cases.push({ id: "2026-0004", status: "diagnosis_pending", specimen_type: "Breast core biopsy", created_at: now.toISOString() });
    db.specimens.push({
      id: "sp",
      case_id: "2026-0004",
      in_formalin_at: "2026-11-15T00:00:00.000Z",
      grossed_at: "2026-11-18T08:00:00.000Z",
    });
    const check = applyFoundation(db, { action: "fixationCheck", caseId: "2026-0004", marker: "IHC - HER2" }, pathologist, now);
    expect(check.ok && check.data).toMatchObject({ warning: expect.stringMatching(/80/) });
    expect(db.orders).toHaveLength(0);
  });

  it("returns a typed draft to the pathologist", () => {
    const db = emptyLocalDatabase();
    ensureFoundation(db, now);
    db.cases.push({ id: "2026-0009", status: "diagnosis_pending", created_at: now.toISOString() });
    applyFoundation(db, { action: "dictate", caseId: "2026-0009", text: "Adenoma." }, pathologist, now);
    const typed = applyFoundation(db, { action: "typeReport", caseId: "2026-0009", text: "Adenoma." }, secretary, now);
    expect(typed.ok).toBe(true);
    const view = foundationView(db, "typing", new URLSearchParams({ caseId: "2026-0009" }), pathologist, now);
    expect(view).toMatchObject({ status: "typed", text: "Adenoma." });
  });

  it("inserts a text block once", () => {
    expect(insertTextBlock("", "Tubular adenoma.")).toBe("Tubular adenoma.");
    expect(insertTextBlock("Already written.", "Tubular adenoma.")).toBe("Already written.\n\nTubular adenoma.");
    expect(insertTextBlock("Tubular adenoma.", "Tubular adenoma.")).toBe("Tubular adenoma.");
  });
});
