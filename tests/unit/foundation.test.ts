import { describe, expect, it } from "vitest";
import { decodeBase32, encodeBase32, totp } from "@/core/auth/totp";
import { fileSignatureOk, signedFileUrl } from "@/core/auth/file-link";
import {
  aiHostAllowed,
  dueTone,
  fixationWarning,
  insertTextBlock,
  notificationText,
  reconciliationGaps,
  roleCanOpen,
  resultsSignal,
  scanMismatch,
  suggestAssignee,
} from "@/core/domain/foundation";
import { applyFoundation, ensureFoundation, foundationView, labProfile, verifyPassword, type Actor } from "@/lib/foundation/apply";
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

  it("refuses to finish grossing when a specimen has no block", () => {
    const db = emptyLocalDatabase();
    db.cases.push({ id: "2026-0100", status: "registered" });
    db.specimens.push({ id: "s-zero", case_id: "2026-0100", label: "A" });
    const refused = applyLocalOp(db, op({
      table: "cases",
      action: "update",
      actor: tech,
      filters: [{ op: "eq", column: "id", value: "2026-0100" }],
      payload: { status: "macro_done" },
    }));
    expect(refused.error).not.toBeNull();
    expect(db.cases[0].status).toBe("registered");
  });

  it("finishes grossing when every specimen has a block", () => {
    const db = emptyLocalDatabase();
    db.cases.push({ id: "2026-0101", status: "registered" });
    db.specimens.push({ id: "s-ok", case_id: "2026-0101", label: "A" });
    db.blocks.push({ id: "b-ok", specimen_id: "s-ok", case_id: "2026-0101", label: "A1" });
    const finished = applyLocalOp(db, op({
      table: "cases",
      action: "update",
      actor: tech,
      filters: [{ op: "eq", column: "id", value: "2026-0101" }],
      payload: { status: "macro_done" },
    }));
    expect(finished.error).toBeNull();
    expect(db.cases[0].status).toBe("macro_done");
  });

  it("finishes grossing when a zero-block specimen is marked not processed with a reason", () => {
    const db = emptyLocalDatabase();
    db.cases.push({ id: "2026-0102", status: "registered" });
    db.specimens.push({ id: "s-a", case_id: "2026-0102", label: "A" });
    db.specimens.push({
      id: "s-b",
      case_id: "2026-0102",
      label: "B",
      unprocessed_reason: "Container empty on receipt",
    });
    db.blocks.push({ id: "b-a", specimen_id: "s-a", case_id: "2026-0102", label: "A1" });
    const finished = applyLocalOp(db, op({
      table: "cases",
      action: "update",
      actor: tech,
      filters: [{ op: "eq", column: "id", value: "2026-0102" }],
      payload: { status: "macro_done" },
    }));
    expect(finished.error).toBeNull();
    expect(db.cases[0].status).toBe("macro_done");
    expect(db.case_events.some((row) => String(row.reason ?? "").includes("Container empty on receipt"))).toBe(true);
  });

  it("omits an unprocessed specimen from the prepared invoice", () => {
    const db = emptyLocalDatabase();
    ensureFoundation(db, now);
    db.cases.push({ id: "2026-0103", status: "reported", created_at: now.toISOString() });
    db.specimens.push({ id: "s-bill", case_id: "2026-0103", label: "A", description: "Breast core biopsy" });
    db.specimens.push({
      id: "s-skip",
      case_id: "2026-0103",
      label: "B",
      description: "Not processed",
      unprocessed_reason: "Tissue insufficient",
    });
    db.blocks.push({ id: "b-bill", specimen_id: "s-bill", case_id: "2026-0103", label: "A1" });
    db.slides.push({ id: "sl-bill", block_id: "b-bill", stain_type: "HE", status: "ready" });
    const invoice = applyFoundation(db, { action: "invoice", caseId: "2026-0103" }, secretary, now);
    expect(invoice.ok).toBe(true);
    if (!invoice.ok) return;
    const lines = (invoice.data as { lines: { description: string }[] }).lines;
    expect(lines.some((line) => line.description.includes("Specimen A"))).toBe(true);
    expect(lines.some((line) => line.description.includes("Specimen B"))).toBe(false);
  });

  it("refuses a jump from registered to reported", () => {
    const db = emptyLocalDatabase();
    db.cases.push({ id: "2026-0003", status: "registered" });
    const refused = applyLocalOp(db, op({
      table: "cases",
      action: "update",
      actor: pathologist,
      filters: [{ op: "eq", column: "id", value: "2026-0003" }],
      payload: { status: "reported" },
    }));
    expect(refused.error).not.toBeNull();
    expect(db.cases[0].status).toBe("registered");
  });

  it("returns the case to priority review when the last order is done", () => {
    const db = emptyLocalDatabase();
    ensureFoundation(db, now);
    db.cases.push({ id: "2026-0006", status: "processing", priority: "urgent", is_urgent: true, created_at: now.toISOString() });
    db.orders.push({ id: "ord", case_id: "2026-0006", marker: "Ki67", section: "ihc", status: "requested", requested_at: "2026-11-16T15:00:00.000Z" });
    const done = applyFoundation(db, { action: "completeOrder", orderId: "ord" }, tech, now);
    expect(done.ok && done.data).toMatchObject({ signal: { ready: true, label: "All results back" } });
    expect(db.cases[0].status).toBe("diagnosis_pending");
    expect(db.notifications.some((row) => String(row.text).includes("2026-0006"))).toBe(true);
  });

  it("requires a reason to cancel and a confirmation to correct the patient", () => {
    const db = emptyLocalDatabase();
    ensureFoundation(db, now);
    db.cases.push({ id: "2026-0011", status: "registered", created_at: now.toISOString() });
    db.patients.push({ id: "pat", display_name: "Correct Name", dob: "1980-01-01" });
    expect(applyFoundation(db, { action: "cancel", caseId: "2026-0011" }, pathologist, now).ok).toBe(false);
    expect(applyFoundation(db, { action: "cancel", caseId: "2026-0011", reason: "Pot empty" }, pathologist, now).ok).toBe(true);
    expect(applyFoundation(db, { action: "correctPatient", caseId: "2026-0011", patientId: "pat", reason: "Wrong label" }, secretary, now).ok).toBe(false);
    const corrected = applyFoundation(db, { action: "correctPatient", caseId: "2026-0011", patientId: "pat", reason: "Wrong label", confirmed: true }, secretary, now);
    expect(corrected.ok).toBe(true);
    expect(db.cases[0].patient_name).toBe("Correct Name");
  });

  it("assigns the other breast specialist and records why", () => {
    const db = emptyLocalDatabase();
    ensureFoundation(db, now);
    db.cases.push({ id: "2026-0014", status: "macro_done", specimen_type: "Breast core biopsy", created_at: now.toISOString() });
    const ada = db.staff.find((row) => row.id === "ada.klein@lab.local");
    if (ada) ada.absent_until = "2099-01-01T00:00:00.000Z";
    const result = applyFoundation(db, { action: "suggest", caseId: "2026-0014", apply: true }, { id: "sam.coord@lab.local", role: "coordinator", name: "Sam Rossi" }, now);
    expect(result.ok && result.data).toMatchObject({ staffId: "maya.berg@lab.local" });
    expect(db.cases.find((row) => row.id === "2026-0014")?.assigned_pathologist).toBe("Dr. Maya Berg");
  });

  it("allows a frozen section to skip the lab and records a second opinion", () => {
    const db = emptyLocalDatabase();
    ensureFoundation(db, now);
    db.cases.push({ id: "2026-0016", status: "registered", priority: "frozen" });
    const moved = applyLocalOp(db, op({
      table: "cases",
      action: "update",
      actor: pathologist,
      filters: [{ op: "eq", column: "id", value: "2026-0016" }],
      payload: { status: "diagnosis_pending" },
    }));
    expect(moved.error).toBeNull();
    const opinion = applyFoundation(db, { action: "secondOpinion", caseId: "2026-0016", direction: "out", destination: "Reference centre" }, pathologist, now);
    expect(opinion.ok).toBe(true);
    expect(db.orders.some((row) => row.order_type === "second_opinion_out")).toBe(true);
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

  it("marks an extra stain ready when the laboratory finishes the slides", () => {
    const db = emptyLocalDatabase();
    ensureFoundation(db, now);
    db.cases.push({ id: "2026-0012", status: "processing", created_at: now.toISOString() });
    db.orders.push({ id: "ord-pas", case_id: "2026-0012", marker: "PAS", section: "histology", status: "requested", requested_at: now.toISOString() });
    const done = applyFoundation(db, { action: "completeOpenOrders", caseId: "2026-0012" }, tech, now);
    expect(done.ok).toBe(true);
    expect(db.orders[0]?.status).toBe("done");
    expect(foundationView(db, "signal", new URLSearchParams({ caseId: "2026-0012" }), pathologist, now)).toMatchObject({ ready: true, label: "All results back" });
  });

  it("inserts a text block once", () => {
    expect(insertTextBlock("", "Tubular adenoma.")).toBe("Tubular adenoma.");
    expect(insertTextBlock("Already written.", "Tubular adenoma.")).toBe("Already written.\n\nTubular adenoma.");
    expect(insertTextBlock("Tubular adenoma.", "Tubular adenoma.")).toBe("Tubular adenoma.");
  });

  it("keeps a personal phrase visible only to the pathologist who saved it", () => {
    const db = emptyLocalDatabase();
    ensureFoundation(db, now);
    const maya: Actor = { id: "maya.berg@lab.local", role: "pathologist", name: "Dr. Maya Berg" };
    const saved = applyFoundation(db, {
      action: "saveTextBlock",
      personal: true,
      organ: "gi",
      section: "diagnosis",
      title: "Ada colon",
      body: "No dysplasia.",
    }, pathologist, now);
    expect(saved.ok).toBe(true);
    const empty = applyFoundation(db, {
      action: "saveTextBlock",
      personal: true,
      title: "Blank",
      body: "   ",
    }, pathologist, now);
    expect(empty.ok).toBe(false);
    const adaBlocks = foundationView(db, "blocks", new URLSearchParams({ organ: "gi" }), pathologist, now) as { title: string }[];
    const mayaBlocks = foundationView(db, "blocks", new URLSearchParams({ organ: "gi" }), maya, now) as { title: string }[];
    expect(adaBlocks.map((row) => row.title)).toEqual(expect.arrayContaining(["Colon polyp", "Ada colon"]));
    expect(mayaBlocks.map((row) => row.title)).toContain("Colon polyp");
    expect(mayaBlocks.map((row) => row.title)).not.toContain("Ada colon");
  });

  it("keeps a gross photo on the case and returns a short-lived link", () => {
    const db = emptyLocalDatabase();
    ensureFoundation(db, now);
    db.cases.push({ id: "2026-0099", status: "registered" });
    const saved = applyFoundation(db, { action: "attachPhoto", caseId: "2026-0099", path: "2026-0099/1.jpg" }, tech, now);
    expect(saved.ok).toBe(true);
    if (!saved.ok) return;
    expect(String(saved.data && typeof saved.data === "object" && "url" in saved.data ? saved.data.url : "")).toContain("/api/files?path=");
    const photos = foundationView(db, "photos", new URLSearchParams({ caseId: "2026-0099" }), tech, now) as { url: string }[];
    expect(photos).toHaveLength(1);
    expect(photos[0]?.url).toContain("2026-0099");
  });

  it("removes one gross photo and leaves the other", () => {
    const db = emptyLocalDatabase();
    ensureFoundation(db, now);
    db.cases.push({ id: "2026-0099", status: "registered" });
    const first = applyFoundation(db, { action: "attachPhoto", caseId: "2026-0099", path: "2026-0099/1.jpg" }, tech, now);
    applyFoundation(db, { action: "attachPhoto", caseId: "2026-0099", path: "2026-0099/2.jpg" }, tech, now);
    const denied = applyFoundation(db, { action: "removePhoto", caseId: "2026-0099", id: "missing" }, secretary, now);
    expect(denied.ok).toBe(false);
    const id = first.ok && first.data && typeof first.data === "object" && "id" in first.data ? first.data.id : "";
    const removed = applyFoundation(db, { action: "removePhoto", caseId: "2026-0099", id }, tech, now);
    expect(removed.ok).toBe(true);
    if (!removed.ok) return;
    const data = removed.data as { path?: string };
    expect(data.path).toBe("2026-0099/1.jpg");
    const photos = foundationView(db, "photos", new URLSearchParams({ caseId: "2026-0099" }), tech, now) as { path: string }[];
    expect(photos.map((row) => row.path)).toEqual(["2026-0099/2.jpg"]);
    const again = applyFoundation(db, { action: "removePhoto", caseId: "2026-0099", id }, tech, now);
    expect(again.ok).toBe(false);
  });

  it("keeps a photograph on the chosen specimen and stores its caption", () => {
    const db = emptyLocalDatabase();
    ensureFoundation(db, now);
    db.cases.push({ id: "2026-0099", status: "registered" });
    db.specimens.push({ id: "spec-b", case_id: "2026-0099", label: "B" });
    const missing = applyFoundation(db, { action: "attachPhoto", caseId: "2026-0099", path: "2026-0099/1.jpg", specimenId: "other" }, tech, now);
    expect(missing.ok).toBe(false);
    const saved = applyFoundation(db, { action: "attachPhoto", caseId: "2026-0099", path: "2026-0099/1.jpg", specimenId: "spec-b" }, tech, now);
    expect(saved.ok).toBe(true);
    const id = saved.ok && saved.data && typeof saved.data === "object" && "id" in saved.data ? saved.data.id : "";
    const caption = applyFoundation(db, { action: "captionPhoto", caseId: "2026-0099", id, caption: "Longest core 12 mm." }, tech, now);
    expect(caption.ok).toBe(true);
    const photos = foundationView(db, "photos", new URLSearchParams({ caseId: "2026-0099" }), tech, now) as { specimenId: string; caption: string }[];
    expect(photos).toEqual([expect.objectContaining({ specimenId: "spec-b", caption: "Longest core 12 mm." })]);
    const admin: Actor = { id: "admin.lab@lab.local", role: "admin", name: "Lab Admin" };
    const french = applyFoundation(db, { action: "saveLab", name: "Cabinet Lyon", logo: "", speechLang: "fr", jargon: "formol\ncassette" }, admin, now);
    expect(french.ok).toBe(true);
    expect(labProfile(db).speechLang).toBe("fr");
    expect(labProfile(db).jargon).toContain("formol");
  });

  it("lets an administrator add a person and name the laboratory", () => {
    const db = emptyLocalDatabase();
    ensureFoundation(db, now);
    const admin: Actor = { id: "admin.lab@lab.local", role: "admin", name: "Lab Admin" };
    const denied = applyFoundation(db, {
      action: "saveStaff",
      email: "new.person@lab.local",
      name: "Inès Martin",
      role: "secretary",
      password: "long-password",
    }, secretary, now);
    expect(denied.ok).toBe(false);
    const added = applyFoundation(db, {
      action: "saveStaff",
      email: "new.person@lab.local",
      name: "Inès Martin",
      role: "secretary",
      password: "long-password",
    }, admin, now);
    expect(added.ok).toBe(true);
    const created = db.staff.find((row) => row.email === "new.person@lab.local");
    expect(created?.role).toBe("secretary");
    expect(created?.totp_secret).toBeNull();
    expect(verifyPassword("long-password", String(created?.password_hash))).toBe(true);
    const people = foundationView(db, "people", new URLSearchParams(), secretary, now);
    expect(people).toEqual([]);
    const visible = foundationView(db, "people", new URLSearchParams(), admin, now) as { email: string }[];
    expect(visible.map((row) => row.email)).toContain("new.person@lab.local");
    expect(visible.some((row) => "password_hash" in row || "totp_secret" in row)).toBe(false);

    const named = applyFoundation(db, { action: "saveLab", name: "Hôpital Saint-Exupéry", logo: "" }, admin, now);
    expect(named.ok).toBe(true);
    expect(labProfile(db)).toMatchObject({ name: "Hôpital Saint-Exupéry", logo: "", speechLang: "en" });
    const refusedName = applyFoundation(db, { action: "saveLab", name: "X", logo: "" }, secretary, now);
    expect(refusedName.ok).toBe(false);
    const tiny = "data:image/png;base64," + "A".repeat(20);
    expect(applyFoundation(db, { action: "saveLab", name: "Hôpital Saint-Exupéry", logo: tiny }, admin, now).ok).toBe(true);
    expect(labProfile(db).logo).toBe(tiny);
    const svg = "data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=";
    expect(applyFoundation(db, { action: "saveLab", name: "Hôpital Saint-Exupéry", logo: svg }, admin, now).ok).toBe(false);
    const huge = "data:image/png;base64," + "A".repeat(280_001);
    expect(applyFoundation(db, { action: "saveLab", name: "Hôpital Saint-Exupéry", logo: huge }, admin, now).ok).toBe(false);

    expect(applyFoundation(db, {
      action: "saveStaff",
      email: "admin.lab@lab.local",
      name: "Lab Admin",
      role: "secretary",
    }, admin, now).ok).toBe(false);
    expect(applyFoundation(db, {
      action: "saveStaff",
      email: "admin.lab@lab.local",
      name: "Lab Admin",
      role: "admin",
      active: false,
    }, admin, now).ok).toBe(false);
    expect(db.staff.find((row) => row.email === "admin.lab@lab.local")?.role).toBe("admin");
  });

  it("round-trips a base32 authenticator secret", () => {
    const bytes = Buffer.from([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(decodeBase32(encodeBase32(bytes)).equals(bytes)).toBe(true);
  });

  it("closes a screen the role cannot open and leaves the others open", () => {
    expect(roleCanOpen("secretary", "/diagnosis")).toBe(false);
    expect(roleCanOpen("secretary", "/acceptance")).toBe(true);
    expect(roleCanOpen("secretary", "/billing")).toBe(true);
    expect(roleCanOpen("secretary", "/office")).toBe(true);
    expect(roleCanOpen("technician", "/micro/DEMO-2026-0004")).toBe(true);
    expect(roleCanOpen("technician", "/billing")).toBe(false);
    expect(roleCanOpen("admin", "/seed")).toBe(true);
  });
});
