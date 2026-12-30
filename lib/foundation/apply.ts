import { createHash, randomBytes, scryptSync, timingSafeEqual } from "crypto";
import { signedFileUrl } from "@/core/auth/file-link";
import { assertTransition } from "@/core/domain/case-lifecycle";
import { grossingFinishRefusal, unprocessedReason } from "@/core/domain/grossing-finish";
import {
  can,
  defaultComplexity,
  dueAtFromPriority,
  fixationHours,
  fixationWarning,
  hidesPatientIdentity,
  isRole,
  labelZpl,
  median,
  minutesInStation,
  notificationText,
  organOf,
  parseScanCode,
  reconciliationGaps,
  resultsSignal,
  scanMismatch,
  signAsResident,
  signAsSenior,
  snapshotInvoice,
  suggestAssignee,
  type OrderView,
  type PriceLine,
  type ReportVersion,
  type Role,
} from "@/core/domain/foundation";
import { buildInvoiceLines, type BillableSpecimen, type PriceBook } from "@/lib/billing";
import type { LocalDatabase, Row } from "@/lib/local-db/engine";
import { decodeBase32, encodeBase32, totp, totpMatches } from "@/core/auth/totp";
import { defaultJargon } from "@/lib/jargon";

export const DEMO_PASSWORD_HASH =
  "0de94a79a411071af910d765fd3ad6aac2014c369266600ffe9b10744e3deb11";

const DEMO_ACCOUNTS: Row[] = [
  { email: "ada.klein@lab.local", display_name: "Dr. Ada Klein", role: "pathologist", specialties: "breast", totp_secret: "AAAAAAAAAAAAAAAA", absent_until: null },
  { email: "jonas.meyer@lab.local", display_name: "Dr. Jonas Meyer", role: "pathologist", specialties: "gi", totp_secret: "BBBBBBBBBBBBBBBB", absent_until: "2099-01-01T00:00:00.000Z" },
  { email: "sara.costa@lab.local", display_name: "Dr. Sara Costa", role: "pathologist", specialties: "skin", totp_secret: "CCCCCCCCCCCCCCCC", absent_until: null },
  { email: "maya.berg@lab.local", display_name: "Dr. Maya Berg", role: "pathologist", specialties: "breast", totp_secret: "DDDDDDDDDDDDDDDD", absent_until: null },
  { email: "lea.novak@lab.local", display_name: "Dr. Lea Novak", role: "resident", specialties: "breast", totp_secret: "EEEEEEEEEEEEEEEE", absent_until: null },
  { email: "tech.lab@lab.local", display_name: "Noah Keller", role: "technician", specialties: "", totp_secret: null, absent_until: null },
  { email: "nora.secretary@lab.local", display_name: "Nora Weiss", role: "secretary", specialties: "", totp_secret: null, absent_until: null },
  { email: "sam.coord@lab.local", display_name: "Sam Rossi", role: "coordinator", specialties: "", totp_secret: null, absent_until: null },
  { email: "admin.lab@lab.local", display_name: "Lab Admin", role: "admin", specialties: "", totp_secret: "FFFFFFFFFFFFFFFF", absent_until: null },
];

const EXTRA_TABLES = [
  "staff",
  "patients",
  "senders",
  "orders",
  "reports",
  "case_events",
  "attachments",
  "notifications",
  "price_items",
  "invoice_snapshots",
  "text_blocks",
  "nonconformities",
  "deliveries",
  "scans",
  "case_counters",
  "lab_rules",
] as const;

export function ensureFoundation(db: LocalDatabase, now = new Date()): void {
  const record = db as LocalDatabase & Record<string, Row[]>;
  for (const table of EXTRA_TABLES) {
    if (!Array.isArray(record[table])) record[table] = [];
  }
  if (db.staff.length === 0) {
    for (const account of DEMO_ACCOUNTS) {
      db.staff.push({
        ...account,
        id: String(account.email),
        password_hash: DEMO_PASSWORD_HASH,
        max_load: 10,
        is_active: true,
        created_at: now.toISOString(),
      });
    }
  }
  if (db.price_items.length === 0) {
    const seed: [string, string, number][] = [
      ["specimen.first", "First specimen, gross and microscopic", 150],
      ["specimen.next", "Additional specimen", 60],
      ["HE", "H&E stain (included)", 0],
      ["IHC", "Immunohistochemistry, per antibody", 85],
      ["PAS", "Special stain PAS", 35],
      ["MOLECULAR", "Molecular test", 180],
    ];
    for (const [code, label, price] of seed) {
      db.price_items.push({
        id: code,
        code,
        label,
        price,
        valid_from: "2026-01-01",
        created_at: now.toISOString(),
      });
    }
  }
  if (db.text_blocks.length === 0) {
    db.text_blocks.push(
      {
        id: "breast-core",
        organ: "breast",
        section: "macro",
        title: "Breast core",
        body: "Cores from the [site]. Longest core [size] mm. All submitted in cassette [block].",
        owner_id: null,
        created_at: now.toISOString(),
      },
      {
        id: "colon-polyp",
        organ: "gi",
        section: "diagnosis",
        title: "Colon polyp",
        body: "Tubular adenoma, low grade. Margins [margins]. No high-grade dysplasia.",
        owner_id: null,
        created_at: now.toISOString(),
      }
    );
  }
  if (db.lab_rules.length === 0) {
    db.lab_rules.push({
      id: "default",
      fixation_min_hours: 6,
      fixation_max_hours: 72,
      due_warning_hours: 20,
      lab_name: "Lean Lab",
      logo: "",
      speech_lang: "en",
      jargon: defaultJargon("en"),
      created_at: now.toISOString(),
    });
  }
  if (db.lab_rules[0] && !db.lab_rules[0].lab_name) db.lab_rules[0].lab_name = "Lean Lab";
  if (db.lab_rules[0] && db.lab_rules[0].speech_lang !== "fr" && db.lab_rules[0].speech_lang !== "en") {
    db.lab_rules[0].speech_lang = "en";
  }
  if (db.lab_rules[0] && typeof db.lab_rules[0].jargon !== "string") {
    db.lab_rules[0].jargon = defaultJargon(String(db.lab_rules[0].speech_lang ?? "en"));
  }
  for (const row of db.cases) {
    if (!row.priority) row.priority = row.is_urgent ? "urgent" : "routine";
    if (!row.due_at) {
      row.due_at = dueAtFromPriority(String(row.priority), new Date(String(row.created_at ?? now.toISOString()))).toISOString();
    }
    if (row.complexity == null) row.complexity = defaultComplexity(String(row.specimen_type ?? ""));
    if (row.patient_name && !row.patient_id) {
      const key = `${String(row.patient_name).trim().toLowerCase()}|${String(row.dob ?? "")}`;
      let patient = db.patients.find((item) => item.match_key === key);
      if (!patient) {
        patient = {
          id: randomBytes(8).toString("hex"),
          match_key: key,
          display_name: row.patient_name,
          dob: row.dob ?? null,
          created_at: now.toISOString(),
        };
        db.patients.push(patient);
      }
      row.patient_id = patient.id;
    }
  }
}

export interface Actor {
  id: string;
  role: Role;
  name: string;
}

export function verifyPassword(password: string, hashHex: string): boolean {
  const hash = Buffer.from(hashHex, "hex");
  const candidate = scryptSync(password, "lean-lab-local", hash.length || 32);
  if (candidate.length !== hash.length) return false;
  return timingSafeEqual(candidate, hash);
}

export function findAccount(db: LocalDatabase, email: string): Row | undefined {
  ensureFoundation(db);
  return db.staff.find((row) => String(row.email).toLowerCase() === email.trim().toLowerCase() && row.is_active !== false);
}

export function currentDemoCode(secret: string | null, now = Date.now()): string | null {
  if (!secret) return null;
  return totp(decodeBase32(secret), now);
}

export function passwordAndTotpOk(account: Row, password: string, code: string | undefined, now = Date.now()): "ok" | "password" | "totp" {
  if (!verifyPassword(password, String(account.password_hash ?? ""))) return "password";
  if (!account.totp_secret) return "ok";
  if (!code || !totpMatches(decodeBase32(String(account.totp_secret)), code, now)) return "totp";
  return "ok";
}

function event(db: LocalDatabase, actor: Actor, caseId: string, action: string, from: string | null, to: string | null, reason?: string) {
  db.case_events.push({
    id: randomBytes(8).toString("hex"),
    case_id: caseId,
    actor_id: actor.id,
    actor_role: actor.role,
    action,
    from_status: from,
    to_status: to,
    reason: reason ?? null,
    at: new Date().toISOString(),
  });
}

function notify(db: LocalDatabase, kind: "urgent_ready" | "results_back" | "due_soon", caseId: string, audience: string) {
  db.notifications.push({
    id: randomBytes(8).toString("hex"),
    audience,
    case_id: caseId,
    text: notificationText(kind, caseId),
    read: false,
    created_at: new Date().toISOString(),
  });
}

function requireCan(actor: Actor, capability: Parameters<typeof can>[1]): string | null {
  if (!can(actor.role, capability)) return "This role cannot do that.";
  return null;
}

function hashPassword(password: string): string {
  return scryptSync(password, "lean-lab-local", 32).toString("hex");
}

export function labProfile(db: LocalDatabase): { name: string; logo: string; speechLang: "fr" | "en"; jargon: string } {
  ensureFoundation(db);
  const row = db.lab_rules[0];
  const logo = typeof row?.logo === "string" ? row.logo : "";
  const speechLang = row?.speech_lang === "fr" ? "fr" : "en";
  return {
    name: String(row?.lab_name || "Lean Lab"),
    logo: /^data:image\/(png|jpeg|webp);base64,/.test(logo) && logo.length <= 280_000 ? logo : "",
    speechLang,
    jargon: typeof row?.jargon === "string" ? row.jargon.slice(0, 4_000) : defaultJargon(speechLang),
  };
}

const ROLES_WITH_AUTHENTICATOR: Role[] = ["pathologist", "resident", "admin"];

function activeAdmins(db: LocalDatabase): Row[] {
  return db.staff.filter((row) => row.role === "admin" && row.is_active !== false);
}

function caseRow(db: LocalDatabase, caseId: string): Row | undefined {
  return db.cases.find((row) => row.id === caseId);
}

function ordersOf(db: LocalDatabase, caseId: string): OrderView[] {
  return db.orders
    .filter((row) => row.case_id === caseId)
    .map((row) => ({
      id: String(row.id),
      marker: String(row.marker ?? ""),
      section: String(row.section ?? ""),
      status: String(row.status) as OrderView["status"],
      requestedAt: String(row.requested_at ?? row.created_at ?? new Date().toISOString()),
    }));
}

function reportVersions(db: LocalDatabase, caseId: string): ReportVersion[] {
  return db.reports
    .filter((row) => row.case_id === caseId)
    .map((row) => ({
      version: Number(row.version ?? 1),
      kind: (row.kind as ReportVersion["kind"]) ?? "initial",
      status: (row.status as ReportVersion["status"]) ?? "draft",
      signedBy: row.signed_by ? String(row.signed_by) : null,
    }));
}

function priceBook(db: LocalDatabase): PriceBook {
  const price = (code: string, fallback: number) => {
    const row = db.price_items.find((item) => item.code === code);
    return row ? Number(row.price) : fallback;
  };
  return {
    firstSpecimen: price("specimen.first", 150),
    additionalSpecimen: price("specimen.next", 60),
    stains: {
      HE: price("HE", 0),
      IHC: price("IHC", 85),
      PAS: price("PAS", 35),
      EVG: price("EVG", 35),
      Fe: price("Fe", 35),
      SPECIAL_STAIN: price("SPECIAL_STAIN", 35),
      MOLECULAR: price("MOLECULAR", 180),
    },
  };
}

function specimensOf(db: LocalDatabase, caseId: string): BillableSpecimen[] {
  return db.specimens
    .filter((specimen) => specimen.case_id === caseId)
    .map((specimen) => ({
      label: String(specimen.label ?? ""),
      description: specimen.description ? String(specimen.description) : null,
      blocks: db.blocks
        .filter((block) => block.specimen_id === specimen.id)
        .map((block) => ({
          slides: db.slides
            .filter((slide) => slide.block_id === block.id)
            .map((slide) => ({ stain_type: String(slide.stain_type ?? "HE") })),
        })),
    }));
}

export interface FoundationRequest {
  action: string;
  [key: string]: unknown;
}

export function applyFoundation(db: LocalDatabase, body: FoundationRequest, actor: Actor, now = new Date()): { ok: true; data: unknown } | { ok: false; error: string } {
  ensureFoundation(db, now);
  const action = body.action;

  if (action === "nextCaseId") {
    const denied = requireCan(actor, "registerCase");
    if (denied) return { ok: false, error: denied };
    const year = now.getFullYear();
    let max = 0;
    const counter = db.case_counters.find((row) => row.year === year);
    if (counter) max = Number(counter.value ?? 0);
    for (const row of db.cases) {
      const match = String(row.id).match(new RegExp(`^${year}-(\\d+)$`));
      if (match) max = Math.max(max, Number.parseInt(match[1], 10));
    }
    const next = max + 1;
    if (counter) counter.value = next;
    else db.case_counters.push({ id: String(year), year, value: next });
    return { ok: true, data: { id: `${year}-${String(next).padStart(4, "0")}` } };
  }

  if (action === "fixationCheck" || action === "createOrder") {
    const denied = requireCan(actor, "createOrder");
    if (denied) return { ok: false, error: denied };
    const caseId = String(body.caseId ?? "");
    const row = caseRow(db, caseId);
    if (!row) return { ok: false, error: "Case not found." };
    const marker = String(body.marker ?? "IHC");
    const specimen = db.specimens.find((item) => item.case_id === caseId);
    const hours = specimen?.in_formalin_at && specimen?.grossed_at
      ? fixationHours(String(specimen.in_formalin_at), String(specimen.grossed_at))
      : null;
    const warning = fixationWarning(String(row.specimen_type ?? specimen?.description ?? ""), hours, marker);
    if (action === "fixationCheck") return { ok: true, data: { warning } };
    const order = {
      id: randomBytes(8).toString("hex"),
      case_id: caseId,
      block_id: body.blockId ?? null,
      order_type: body.orderType ?? "IHC",
      marker,
      section: body.section ?? "ihc",
      status: "requested",
      requested_by: actor.id,
      requested_at: now.toISOString(),
      created_at: now.toISOString(),
    };
    db.orders.push(order);
    event(db, actor, caseId, "order_requested", String(row.status ?? ""), String(row.status ?? ""), marker);
    return { ok: true, data: { order, warning } };
  }

  if (action === "acknowledgeOrder" || action === "completeOrder" || action === "cancelOrder") {
    const denied = requireCan(actor, "labWork");
    if (denied && action !== "cancelOrder") return { ok: false, error: denied };
    const order = db.orders.find((row) => row.id === body.orderId);
    if (!order) return { ok: false, error: "Order not found." };
    const from = String(order.status);
    if (action === "acknowledgeOrder") {
      order.status = "acknowledged";
      order.acknowledged_by = actor.id;
      order.acknowledged_at = now.toISOString();
    } else if (action === "completeOrder") {
      order.status = "done";
      order.done_at = now.toISOString();
    } else {
      order.status = "cancelled";
    }
    event(db, actor, String(order.case_id), "order_" + order.status, from, String(order.status), String(order.marker ?? ""));
    const signal = resultsSignal(ordersOf(db, String(order.case_id)), now);
    if (signal.ready && action === "completeOrder") {
      notify(db, "results_back", String(order.case_id), "pathologist");
      const parent = caseRow(db, String(order.case_id));
      if (parent && parent.status === "processing") {
        try {
          assertTransition(String(parent.status), "diagnosis_pending");
          const from = String(parent.status);
          parent.status = "diagnosis_pending";
          event(db, actor, String(parent.id), "status", from, "diagnosis_pending", "All results back");
        } catch {
          // The case is not at a step that can return to the pathologist.
        }
      }
    }
    return { ok: true, data: { status: order.status, signal } };
  }

  if (action === "completeOpenOrders") {
    const denied = requireCan(actor, "labWork");
    if (denied) return { ok: false, error: denied };
    const caseId = String(body.caseId ?? "");
    const open = db.orders.filter((order) => order.case_id === caseId && order.status !== "done" && order.status !== "cancelled");
    for (const order of open) {
      const from = String(order.status);
      order.status = "done";
      order.done_at = now.toISOString();
      event(db, actor, caseId, "order_done", from, "done", String(order.marker ?? ""));
    }
    const signal = resultsSignal(ordersOf(db, caseId), now);
    if (signal.ready && open.length > 0) notify(db, "results_back", caseId, "pathologist");
    return { ok: true, data: { completed: open.length, signal } };
  }

  if (action === "scan") {
    const denied = requireCan(actor, "labWork");
    if (denied) return { ok: false, error: denied };
    const parsed = parseScanCode(String(body.code ?? ""));
    if (!parsed) return { ok: false, error: "Empty code." };
    const expected = body.expectedCaseId ? String(body.expectedCaseId) : null;
    const mismatch = scanMismatch(expected, parsed.caseId);
    db.scans.push({
      id: randomBytes(8).toString("hex"),
      code: String(body.code),
      case_id: parsed.caseId,
      step: body.step ?? "ready",
      ok: !mismatch,
      actor_id: actor.id,
      at: now.toISOString(),
    });
    if (mismatch) {
      event(db, actor, expected ?? parsed.caseId, "scan_mismatch", null, null, mismatch);
      return { ok: false, error: mismatch };
    }
    const row = caseRow(db, parsed.caseId);
    if (!row) return { ok: false, error: "Case not found." };
    const step = String(body.step ?? "ready");
    if (parsed.slide) {
      const slide = db.slides.find((item) => item.label === parsed.slide || item.id === parsed.slide);
      if (slide) {
        slide.step = step;
        if (step === "ready") slide.status = "ready";
      }
    }
    if (parsed.block && step === "embedded") {
      const block = db.blocks.find((item) => item.label === parsed.block);
      if (block) block.embedded_at = now.toISOString();
    }
    event(db, actor, parsed.caseId, "scan", null, step, parsed.slide ?? parsed.block ?? parsed.caseId);
    const slides = db.slides.filter((slide) => {
      const block = db.blocks.find((item) => item.id === slide.block_id);
      const specimen = block ? db.specimens.find((item) => item.id === block.specimen_id) : undefined;
      return specimen?.case_id === parsed.caseId || slide.case_id === parsed.caseId;
    });
    const allReady = slides.length > 0 && slides.every((slide) => slide.status === "ready" || slide.step === "ready");
    const openOrders = db.orders.some((order) => order.case_id === parsed.caseId && order.status !== "done" && order.status !== "cancelled");
    if (allReady && !openOrders && step === "ready" && row.status !== "reported" && row.status !== "diagnosis_pending") {
      const from = String(row.status);
      try {
        assertTransition(from, "diagnosis_pending");
        row.status = "diagnosis_pending";
        event(db, actor, parsed.caseId, "status", from, "diagnosis_pending", "Last slide ready");
        if (row.priority === "urgent" || row.is_urgent) notify(db, "urgent_ready", parsed.caseId, "coordinator");
      } catch {
        // The case is not at a step that can become ready. The scan is still logged.
      }
    }
    return { ok: true, data: { caseId: parsed.caseId, step, moved: row.status === "diagnosis_pending" } };
  }

  if (action === "cancel") {
    const denied = requireCan(actor, "signFinal");
    if (denied) return { ok: false, error: denied };
    const reason = String(body.reason ?? "").trim();
    if (!reason) return { ok: false, error: "A reason is required." };
    const row = caseRow(db, String(body.caseId ?? ""));
    if (!row) return { ok: false, error: "Case not found." };
    if (row.status === "reported") return { ok: false, error: "A signed case stays signed. Add an addendum." };
    const from = String(row.status);
    row.status = "cancelled";
    row.cancel_reason = reason;
    event(db, actor, String(row.id), "status", from, "cancelled", reason);
    return { ok: true, data: { status: "cancelled" } };
  }

  if (action === "correctPatient") {
    const denied = requireCan(actor, "registerCase");
    if (denied) return { ok: false, error: denied };
    if (body.confirmed !== true) return { ok: false, error: "Patient corrections need an explicit confirmation." };
    const reason = String(body.reason ?? "").trim();
    if (!reason) return { ok: false, error: "Say why the identity is being corrected." };
    const row = caseRow(db, String(body.caseId ?? ""));
    const patient = db.patients.find((item) => item.id === body.patientId);
    if (!row || !patient) return { ok: false, error: "Case or patient not found." };
    const previous = row.patient_id ?? null;
    row.patient_id = patient.id;
    row.patient_name = patient.display_name;
    row.dob = patient.dob ?? null;
    event(db, actor, String(row.id), "patient_corrected", previous ? String(previous) : null, String(patient.id), reason);
    return { ok: true, data: { patientId: patient.id } };
  }

  if (action === "sign" || action === "countersign") {
    const row = caseRow(db, String(body.caseId ?? ""));
    if (!row) return { ok: false, error: "Case not found." };
    const versions = reportVersions(db, String(row.id));
    if (actor.role === "resident") {
      const draft = signAsResident(versions);
      if (!draft.ok) return { ok: false, error: draft.reason };
      db.reports.push({
        id: randomBytes(8).toString("hex"),
        case_id: row.id,
        version: draft.next.version,
        kind: draft.next.kind,
        status: "pending_review",
        content_hash: createHash("sha256").update(JSON.stringify(body.diagnosisText ?? "")).digest("hex"),
        diagnosis_text: body.diagnosisText ?? row.diagnosis_text ?? "",
        reviewer_id: body.reviewerId ?? null,
        signed_by: actor.name,
        signed_at: now.toISOString(),
        resident_signed_by: actor.name,
        resident_signed_at: now.toISOString(),
        created_at: now.toISOString(),
      });
      row.review_status = "pending_review";
      event(db, actor, String(row.id), "resident_sign", String(row.status), "pending_review");
      return { ok: true, data: { status: "pending_review" } };
    }
    const signed = signAsSenior(actor.role, versions, actor.name);
    if (!signed.ok) return { ok: false, error: signed.reason };
    const content = {
      diagnosis: body.diagnosisText ?? row.diagnosis_text ?? "",
      clinical: body.clinicalText ?? row.clinical_info ?? "",
      macro: body.macroText ?? row.macroscopic_description ?? "",
      immuno: body.immunoText ?? row.immuno_text ?? "",
      molecular: body.molecularText ?? row.molecular_text ?? "",
    };
    const pending = db.reports.find((item) => item.case_id === row.id && item.status === "pending_review");
    if (pending && signed.next.status === "signed" && pending.version === signed.next.version) {
      pending.status = "signed";
      pending.signed_by = actor.name;
      pending.signed_at = now.toISOString();
      pending.content_hash = createHash("sha256").update(JSON.stringify(content)).digest("hex");
    } else {
      db.reports.push({
        id: randomBytes(8).toString("hex"),
        case_id: row.id,
        version: signed.next.version,
        kind: signed.next.kind,
        status: "signed",
        signed_by: actor.name,
        signed_at: now.toISOString(),
        content_hash: createHash("sha256").update(JSON.stringify(content)).digest("hex"),
        ...content,
        created_at: now.toISOString(),
      });
    }
    if (row.status !== "reported") {
      row.clinical_info = content.clinical;
      row.macroscopic_description = content.macro;
      row.immuno_text = content.immuno;
      row.molecular_text = content.molecular;
      row.diagnosis_text = content.diagnosis;
      const from = String(row.status);
      row.status = "reported";
      row.billing_status = row.billing_status === "billed" ? "billed" : "ready";
      event(db, actor, String(row.id), "status", from, "reported");
    } else {
      event(db, actor, String(row.id), "addendum", "reported", "reported");
    }
    row.review_status = "signed";
    const residentReport = db.reports.find((item) => item.case_id === row.id && item.resident_signed_by);
    return {
      ok: true,
      data: {
        status: "reported",
        signer: actor.name,
        at: now.toISOString(),
        resident: residentReport?.resident_signed_by ?? null,
        residentAt: residentReport?.resident_signed_at ?? null,
      },
    };
  }

  if (action === "dictate") {
    const row = caseRow(db, String(body.caseId ?? ""));
    if (!row) return { ok: false, error: "Case not found." };
    db.reports.push({
      id: randomBytes(8).toString("hex"),
      case_id: row.id,
      version: reportVersions(db, String(row.id)).length + 1,
      kind: "initial",
      status: "dictated",
      draft_text: String(body.text ?? ""),
      created_at: now.toISOString(),
    });
    row.typing_status = "dictated";
    event(db, actor, String(row.id), "dictated", null, "dictated");
    return { ok: true, data: { typing: "dictated" } };
  }

  if (action === "typeReport") {
    const denied = requireCan(actor, "registerCase");
    if (denied && actor.role !== "secretary") return { ok: false, error: denied };
    const draft = [...db.reports].reverse().find((item) => item.case_id === body.caseId && item.status === "dictated");
    if (!draft) return { ok: false, error: "Nothing is waiting to type." };
    draft.status = "typed";
    draft.typed_text = String(body.text ?? draft.draft_text ?? "");
    draft.typed_by = actor.id;
    const row = caseRow(db, String(body.caseId));
    if (row) row.typing_status = "typed";
    event(db, actor, String(body.caseId), "typed", "dictated", "typed");
    return { ok: true, data: { typing: "typed" } };
  }

  if (action === "deliver") {
    const denied = requireCan(actor, "bill");
    if (denied) return { ok: false, error: denied };
    const row = caseRow(db, String(body.caseId ?? ""));
    if (!row || row.status !== "reported") return { ok: false, error: "Only a signed report can be delivered." };
    const token = randomBytes(16).toString("hex");
    db.deliveries.push({
      id: randomBytes(8).toString("hex"),
      case_id: row.id,
      channel: body.channel ?? "secure_link",
      recipient: body.recipient ?? row.origin ?? "Referring clinician",
      token_hash: createHash("sha256").update(token).digest("hex"),
      sent_at: now.toISOString(),
      received_at: null,
      actor_id: actor.id,
    });
    event(db, actor, String(row.id), "delivered", null, String(body.channel ?? "secure_link"));
    return { ok: true, data: { link: `/api/delivery/${token}`, sentAt: now.toISOString() } };
  }

  if (action === "markReceived") {
    const delivery = db.deliveries.find((item) => item.id === body.deliveryId);
    if (!delivery) return { ok: false, error: "Delivery not found." };
    delivery.received_at = now.toISOString();
    return { ok: true, data: { receivedAt: delivery.received_at } };
  }

  if (action === "nonconformity") {
    const denied = requireCan(actor, "quality");
    if (denied) return { ok: false, error: denied };
    const reason = String(body.reason ?? "").trim();
    if (!reason) return { ok: false, error: "Choose a reason." };
    db.nonconformities.push({
      id: randomBytes(8).toString("hex"),
      case_id: body.caseId ?? null,
      sender: body.sender ?? null,
      reason,
      comment: body.comment ?? "",
      actor_id: actor.id,
      at: now.toISOString(),
    });
    if (body.caseId) event(db, actor, String(body.caseId), "nonconformity", null, null, reason);
    return { ok: true, data: { saved: true } };
  }

  if (action === "setPrice") {
    const denied = requireCan(actor, "settings");
    if (denied) return { ok: false, error: denied };
    const code = String(body.code ?? "");
    const row = db.price_items.find((item) => item.code === code);
    if (!row) return { ok: false, error: "Unknown act." };
    row.price = Number(body.price);
    row.label = body.label ? String(body.label) : row.label;
    return { ok: true, data: { code, price: row.price } };
  }

  if (action === "invoice") {
    const caseId = String(body.caseId ?? "");
    const existing = db.invoice_snapshots.find((item) => item.case_id === caseId);
    const lines = snapshotInvoice(
      existing ? (existing.lines as PriceLine[]) : null,
      buildInvoiceLines(specimensOf(db, caseId), priceBook(db))
    );
    if (!existing) {
      db.invoice_snapshots.push({ id: caseId, case_id: caseId, lines, created_at: now.toISOString() });
    }
    return { ok: true, data: { lines, demo: true } };
  }

  if (action === "setComplexity") {
    const denied = requireCan(actor, "gross");
    if (denied) return { ok: false, error: denied };
    const score = Number(body.score);
    if (![1, 2, 3, 4].includes(score)) return { ok: false, error: "Complexity is 1 to 4." };
    const row = caseRow(db, String(body.caseId ?? ""));
    if (!row) return { ok: false, error: "Case not found." };
    row.complexity = score;
    event(db, actor, String(row.id), "complexity", null, String(score));
    return { ok: true, data: { complexity: score } };
  }

  if (action === "setPriority") {
    const row = caseRow(db, String(body.caseId ?? ""));
    if (!row) return { ok: false, error: "Case not found." };
    row.priority = String(body.priority ?? "routine");
    row.due_at = dueAtFromPriority(String(row.priority), now).toISOString();
    if (body.mdtAt) row.mdt_at = String(body.mdtAt);
    event(db, actor, String(row.id), "priority", null, String(row.priority));
    return { ok: true, data: { dueAt: row.due_at } };
  }

  if (action === "setFixation") {
    const specimen = db.specimens.find((item) => item.id === body.specimenId || item.case_id === body.caseId);
    if (!specimen) return { ok: false, error: "Specimen not found." };
    if (body.removedAt) specimen.removed_at = String(body.removedAt);
    if (body.inFormalinAt) specimen.in_formalin_at = String(body.inFormalinAt);
    if (body.grossedAt) specimen.grossed_at = String(body.grossedAt);
    return { ok: true, data: { hours: specimen.in_formalin_at && specimen.grossed_at ? fixationHours(String(specimen.in_formalin_at), String(specimen.grossed_at)) : null } };
  }

  if (action === "assign") {
    const denied = requireCan(actor, "assign");
    if (denied) return { ok: false, error: denied };
    const row = caseRow(db, String(body.caseId ?? ""));
    const staff = db.staff.find((item) => item.id === body.staffId);
    if (!row || !staff) return { ok: false, error: "Case or pathologist not found." };
    row.assigned_pathologist_id = staff.id;
    row.assigned_pathologist = staff.display_name;
    event(db, actor, String(row.id), "assigned", null, String(staff.display_name), String(body.reason ?? ""));
    return { ok: true, data: { name: staff.display_name } };
  }

  if (action === "suggest") {
    const denied = requireCan(actor, "assign");
    if (denied) return { ok: false, error: denied };
    const row = caseRow(db, String(body.caseId ?? ""));
    if (!row) return { ok: false, error: "Case not found." };
    const organ = organOf(String(row.specimen_type ?? ""));
    const decision = suggestAssignee(organ, assignees(db), now);
    if (body.apply === true && decision.staffId) {
      const staff = db.staff.find((item) => item.id === decision.staffId);
      if (staff) {
        row.assigned_pathologist_id = staff.id;
        row.assigned_pathologist = staff.display_name;
        event(db, actor, String(row.id), "assigned", null, String(staff.display_name), decision.reason);
      }
    }
    return { ok: true, data: decision };
  }

  if (action === "secondOpinion") {
    const row = caseRow(db, String(body.caseId ?? ""));
    if (!row) return { ok: false, error: "Case not found." };
    const direction = body.direction === "in" ? "in" : "out";
    db.orders.push({
      id: randomBytes(8).toString("hex"),
      case_id: row.id,
      order_type: direction === "out" ? "second_opinion_out" : "second_opinion_in",
      marker: String(body.destination ?? "External laboratory"),
      section: "histology",
      status: "requested",
      requested_by: actor.id,
      requested_at: now.toISOString(),
      created_at: now.toISOString(),
    });
    event(db, actor, String(row.id), "second_opinion", null, direction, String(body.destination ?? ""));
    return { ok: true, data: { direction } };
  }

  if (action === "saveTextBlock") {
    const phrase = String(body.body ?? "").trim();
    if (!phrase) return { ok: false, error: "Write the phrase before saving it." };
    const title = String(body.title ?? "").trim() || phrase.slice(0, 48);
    db.text_blocks.push({
      id: randomBytes(8).toString("hex"),
      organ: body.organ ?? "general",
      section: body.section ?? "diagnosis",
      title,
      body: phrase,
      owner_id: body.personal ? actor.id : null,
      created_at: now.toISOString(),
    });
    return { ok: true, data: { saved: true } };
  }

  if (action === "attachPhoto") {
    const denied = requireCan(actor, "gross");
    if (denied) return { ok: false, error: denied };
    let specimenId: string | null = null;
    if (body.specimenId) {
      const specimen = db.specimens.find((row) => row.id === body.specimenId && row.case_id === body.caseId);
      if (!specimen) return { ok: false, error: "Choose a specimen on this case." };
      specimenId = String(specimen.id);
    }
    db.attachments.push({
      id: randomBytes(8).toString("hex"),
      case_id: body.caseId,
      kind: "gross_photo",
      path: body.path,
      specimen_id: specimenId,
      caption: "",
      actor_id: actor.id,
      created_at: now.toISOString(),
    });
    event(db, actor, String(body.caseId), "photo", null, null);
    const path = String(body.path ?? "");
    return { ok: true, data: { saved: true, id: db.attachments.at(-1)?.id ?? null, url: signedFileUrl(path) } };
  }

  if (action === "removePhoto") {
    const denied = requireCan(actor, "gross");
    if (denied) return { ok: false, error: denied };
    const index = db.attachments.findIndex(
      (row) => row.id === body.id && row.case_id === body.caseId && row.kind === "gross_photo",
    );
    if (index < 0) return { ok: false, error: "This photograph is no longer on the case." };
    const [removed] = db.attachments.splice(index, 1);
    event(db, actor, String(body.caseId), "photo_removed", null, null);
    return { ok: true, data: { removed: true, path: String(removed?.path ?? "") } };
  }

  if (action === "captionPhoto") {
    const denied = requireCan(actor, "gross");
    if (denied) return { ok: false, error: denied };
    const row = db.attachments.find((item) => item.id === body.id && item.case_id === body.caseId && item.kind === "gross_photo");
    if (!row) return { ok: false, error: "This photograph is no longer on the case." };
    row.caption = String(body.caption ?? "").replace(/\s+/g, " ").trim().slice(0, 280);
    return { ok: true, data: { caption: row.caption } };
  }

  if (action === "saveLab") {
    const denied = requireCan(actor, "settings");
    if (denied) return { ok: false, error: denied };
    const name = String(body.name ?? "").trim();
    if (name.length < 2 || name.length > 80) return { ok: false, error: "The laboratory name needs 2 to 80 characters." };
    const logo = String(body.logo ?? "");
    if (logo && (!/^data:image\/(png|jpeg|webp);base64,/.test(logo) || logo.length > 280_000)) {
      return { ok: false, error: "Use a PNG, JPEG, or WebP logo under 200 KB." };
    }
    const row = db.lab_rules[0];
    if (!row) return { ok: false, error: "Laboratory settings are missing." };
    const speechLang = body.speechLang === "fr" || body.speechLang === "en"
      ? body.speechLang
      : row.speech_lang === "fr" ? "fr" : "en";
    const jargon = typeof body.jargon === "string"
      ? body.jargon.replace(/\r/g, "").slice(0, 4_000)
      : String(row.jargon ?? defaultJargon(speechLang));
    row.lab_name = name;
    row.logo = logo;
    row.speech_lang = speechLang;
    row.jargon = jargon;
    return { ok: true, data: { name, logo, speechLang, jargon } };
  }

  if (action === "saveStaff") {
    const denied = requireCan(actor, "settings");
    if (denied) return { ok: false, error: denied };
    const email = String(body.email ?? "").trim().toLowerCase();
    const displayName = String(body.name ?? "").trim();
    const role = String(body.role ?? "");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: "Enter a valid email." };
    if (displayName.length < 2 || displayName.length > 80) return { ok: false, error: "Enter the person's name." };
    if (!isRole(role)) return { ok: false, error: "Choose a role." };
    const existing = db.staff.find((row) => String(row.email).toLowerCase() === email);
    const active = body.active !== false;
    const losingLastAdmin =
      existing &&
      existing.role === "admin" &&
      existing.is_active !== false &&
      (role !== "admin" || !active) &&
      activeAdmins(db).length <= 1;
    if (losingLastAdmin) return { ok: false, error: "The laboratory needs one active administrator." };
    const password = String(body.password ?? "");
    if (!existing && password.length < 8) return { ok: false, error: "Choose a password of at least 8 characters." };
    if (password && password.length < 8) return { ok: false, error: "Choose a password of at least 8 characters." };
    const needsAuthenticator = ROLES_WITH_AUTHENTICATOR.includes(role);
    if (!existing) {
      db.staff.push({
        id: email,
        email,
        display_name: displayName,
        role,
        specialties: "",
        password_hash: hashPassword(password),
        totp_secret: needsAuthenticator ? encodeBase32(randomBytes(10)) : null,
        absent_until: null,
        max_load: 10,
        is_active: true,
        created_at: now.toISOString(),
      });
    } else {
      existing.display_name = displayName;
      existing.role = role;
      existing.is_active = active;
      if (password) existing.password_hash = hashPassword(password);
      if (needsAuthenticator && !existing.totp_secret) existing.totp_secret = encodeBase32(randomBytes(10));
      if (!needsAuthenticator) existing.totp_secret = null;
    }
    return { ok: true, data: { email, name: displayName, role, active: existing ? active : true } };
  }

  if (action === "label") {
    if (!can(actor.role, "labelIdentity") && !can(actor.role, "readIdentity")) {
      return { ok: false, error: "This role cannot print labels." };
    }
    const row = caseRow(db, String(body.caseId ?? ""));
    if (!row) return { ok: false, error: "Case not found." };
    const code = `${row.id}|${body.block ?? ""}|${body.slide ?? ""}`.replace(/\|+$/g, "");
    return {
      ok: true,
      data: {
        zpl: labelZpl({ title: String(body.title ?? code), code, caseId: String(row.id) }),
        name: hidesPatientIdentity(actor.role) ? null : row.patient_name ?? null,
      },
    };
  }

  return { ok: false, error: "Unknown action." };
}

function assignees(db: LocalDatabase) {
  return db.staff.filter((row) => isRole(String(row.role))).map((row) => {
    const weight = db.cases
      .filter((item) => item.assigned_pathologist_id === row.id && item.status !== "reported" && item.status !== "cancelled")
      .reduce((sum, item) => sum + Number(item.complexity ?? 1), 0);
    return {
      id: String(row.id),
      name: String(row.display_name),
      role: String(row.role) as Role,
      specialties: String(row.specialties ?? "").split(",").map((item) => item.trim()).filter(Boolean),
      absentUntil: row.absent_until ? String(row.absent_until) : null,
      openWeight: weight,
      maxLoad: Number(row.max_load ?? 10),
    };
  });
}

export function foundationView(db: LocalDatabase, view: string, query: URLSearchParams, actor: Actor, now = new Date()) {
  ensureFoundation(db, now);
  for (const row of db.cases) {
    if (!row.due_at || row.status === "reported" || row.status === "cancelled") continue;
    const hours = (new Date(String(row.due_at)).getTime() - now.getTime()) / 3_600_000;
    const already = db.notifications.some((item) => item.case_id === row.id && String(item.text).includes("due within"));
    if (hours >= 0 && hours <= 4 && !already) {
      notify(db, "due_soon", String(row.id), "coordinator");
    }
  }
  if (view === "notifications") {
    return db.notifications
      .filter((row) => row.audience === actor.role || row.audience === "all" || actor.role === "admin" || actor.role === "coordinator")
      .slice(-30)
      .reverse();
  }
  if (view === "lab") {
    const section = query.get("section");
    return db.orders.filter((row) => !section || section === "all" || row.section === section);
  }
  if (view === "secretary") {
    return db.reports.filter((row) => row.status === "dictated" || row.status === "typed");
  }
  if (view === "typing") {
    const caseId = query.get("caseId") ?? "";
    const latest = [...db.reports].reverse().find((row) => row.case_id === caseId && (row.status === "typed" || row.status === "dictated"));
    if (!latest) return null;
    return { status: latest.status, text: String(latest.typed_text ?? latest.draft_text ?? "") };
  }
  if (view === "report") {
    const caseId = query.get("caseId") ?? "";
    const signed = [...db.reports].reverse().find((row) => row.case_id === caseId && row.status === "signed");
    const pending = [...db.reports].reverse().find((row) => row.case_id === caseId && row.status === "pending_review");
    const row = signed ?? pending;
    if (!row) return null;
    return {
      senior: row.status === "signed" ? row.signed_by ?? null : null,
      seniorAt: row.status === "signed" ? row.signed_at ?? null : null,
      resident: row.resident_signed_by ?? null,
      residentAt: row.resident_signed_at ?? null,
    };
  }
  if (view === "delivery") {
    return db.deliveries;
  }
  if (view === "quality") {
    return db.nonconformities;
  }
  if (view === "prices") return db.price_items;
  if (view === "profile") return labProfile(db);
  if (view === "people") {
    if (!can(actor.role, "settings")) return [];
    return db.staff
      .filter((row) => isRole(String(row.role)))
      .map((row) => ({
        id: String(row.id),
        email: String(row.email ?? ""),
        name: String(row.display_name ?? ""),
        role: String(row.role),
        active: row.is_active !== false,
      }));
  }
  if (view === "blocks") {
    const organ = query.get("organ");
    return db.text_blocks.filter((row) => {
      const organOk = !organ || row.organ === organ || row.organ === "general";
      const owner = row.owner_id ? String(row.owner_id) : "";
      return organOk && (!owner || owner === actor.id);
    });
  }
  if (view === "history") {
    const caseId = query.get("caseId");
    const row = caseId ? caseRow(db, caseId) : undefined;
    if (!row?.patient_id) return [];
    if (hidesPatientIdentity(actor.role)) return [];
    return db.cases
      .filter((item) => item.patient_id === row.patient_id && item.id !== row.id)
      .map((item) => ({
        id: item.id,
        specimen: item.specimen_type ?? null,
        at: item.created_at ?? null,
        conclusion: item.status === "reported" ? item.diagnosis_text ?? null : null,
      }));
  }
  if (view === "countersign") {
    return db.reports.filter((row) => row.status === "pending_review");
  }
  if (view === "signal") {
    const caseId = query.get("caseId") ?? "";
    return resultsSignal(ordersOf(db, caseId), now);
  }
  if (view === "board") {
    const grouped = new Map<string, number[]>();
    for (const row of db.cases) {
      const events = db.case_events.filter((item) => item.case_id === row.id);
      for (const time of minutesInStation(events.map((item) => ({
        at: String(item.at),
        from: item.from_status ? String(item.from_status) : null,
        to: item.to_status ? String(item.to_status) : null,
      })), now)) {
        const list = grouped.get(time.station) ?? [];
        list.push(time.minutes);
        grouped.set(time.station, list);
      }
    }
    const medians = [...grouped.entries()].map(([station, values]) => ({
      station,
      medianMinutes: median(values),
      cases: values.length,
    }));
    const ageing = db.cases
      .filter((row) => row.status !== "reported" && row.status !== "cancelled")
      .map((row) => ({
        id: row.id,
        status: row.status,
        dueAt: row.due_at ?? null,
        priority: row.priority ?? null,
        complexity: row.complexity ?? 1,
        ageHours: row.created_at ? (now.getTime() - new Date(String(row.created_at)).getTime()) / 3_600_000 : null,
      }))
      .sort((a, b) => (b.ageHours ?? 0) - (a.ageHours ?? 0));
    const dayKey = (iso: string) => iso.slice(0, 10);
    const days = new Map<string, { received: number; signed: number }>();
    for (const row of db.cases) {
      const key = dayKey(String(row.created_at ?? now.toISOString()));
      const bucket = days.get(key) ?? { received: 0, signed: 0 };
      bucket.received += 1;
      days.set(key, bucket);
    }
    for (const item of db.case_events) {
      if (item.to_status !== "reported") continue;
      const key = dayKey(String(item.at));
      const bucket = days.get(key) ?? { received: 0, signed: 0 };
      bucket.signed += 1;
      days.set(key, bucket);
    }
    const trend = [...days.entries()].sort(([a], [b]) => a.localeCompare(b)).slice(-30);
    const load = assignees(db).filter((person) => person.role === "pathologist" || person.role === "resident");
    const gaps = reconciliationGaps(db.cases.map((row) => {
      const blocks = db.blocks.filter((block) => {
        const specimen = db.specimens.find((item) => item.id === block.specimen_id);
        return specimen?.case_id === row.id;
      });
      const embedded = blocks.filter((block) => block.embedded_at).length;
      const cut = db.slides.filter((slide) => blocks.some((block) => block.id === slide.block_id)).length;
      return { caseId: String(row.id), declared: blocks.length, embedded, cut };
    }));
    return { medians, ageing, trend, load, gaps: gaps.filter((row) => row.declared > 0) };
  }
  if (view === "reports") {
    return db.reports.filter((row) => row.case_id === query.get("caseId"));
  }
  if (view === "photos") {
    return db.attachments
      .filter((row) => row.case_id === query.get("caseId") && row.kind === "gross_photo")
      .map((row) => ({
      id: row.id,
      path: row.path,
      specimenId: row.specimen_id ?? null,
      caption: typeof row.caption === "string" ? row.caption : "",
      url: signedFileUrl(String(row.path ?? "")),
    }));
  }
  return [];
}

function grossingSpecimens(db: LocalDatabase, caseId: string) {
  return db.specimens
    .filter((specimen) => specimen.case_id === caseId)
    .map((specimen) => ({
      label: String(specimen.label ?? ""),
      unprocessed_reason: unprocessedReason(specimen.unprocessed_reason),
      blocks: db.blocks.filter((block) => block.specimen_id === specimen.id),
    }));
}

export function guardCaseUpdate(row: Row, patch: Row, actor: Actor | null, db?: LocalDatabase): string | null {
  const nextStatus = patch.status ? String(patch.status) : null;
  if (nextStatus === "cancelled") {
    if (!actor || !can(actor.role, "signFinal")) return "Only a pathologist or an admin can cancel a case.";
    if (row.status === "reported") return "A signed case stays signed. Add an addendum.";
    if (!patch.cancel_reason) return "A reason is required.";
  } else     if (nextStatus && nextStatus !== row.status) {
    if (nextStatus === "reported" && actor?.role === "resident") {
      return "A resident cannot issue the final report.";
    }
    if (actor && nextStatus === "reported" && !can(actor.role, "signFinal")) {
      return "This role cannot sign a report.";
    }
    const frozenShortcut =
      nextStatus === "diagnosis_pending" &&
      row.status === "registered" &&
      (row.priority === "frozen" || patch.priority === "frozen");
    if (!frozenShortcut) {
      try {
        assertTransition(String(row.status ?? "registered"), nextStatus as "macro_done");
      } catch (error) {
        return error instanceof Error ? error.message : "Transition refused.";
      }
    }
    if (nextStatus === "macro_done" && db) {
      const refused = grossingFinishRefusal(grossingSpecimens(db, String(row.id)));
      if (refused) return refused;
    }
  }
  const locked = ["diagnosis_text", "clinical_info", "macroscopic_description", "immuno_text", "molecular_text"];
  if (row.status === "reported" && locked.some((key) => key in patch)) {
    return "This report is signed. Add an addendum.";
  }
  if (patch.billing_status === "billed" && actor && !can(actor.role, "bill")) {
    return "Only the billing role can mark an invoice billed.";
  }
  return null;
}
