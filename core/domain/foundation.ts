/**
 * Phase-2 rules for a lab workflow. Pure functions: no database, no network.
 * Times are passed in so tests do not depend on the clock.
 */

export const ROLES = [
  "secretary",
  "technician",
  "pathologist",
  "resident",
  "coordinator",
  "admin",
] as const;

export type Role = (typeof ROLES)[number];

export function isRole(value: string): value is Role {
  return (ROLES as readonly string[]).includes(value);
}

/** Screens a role may open. Paths with no rule stay open to every signed-in role. */
const SCREEN_ACCESS: { prefix: string; allow: readonly Role[] }[] = [
  { prefix: "/diagnosis", allow: ["pathologist", "resident", "admin"] },
  { prefix: "/macro", allow: ["technician", "pathologist", "resident", "admin"] },
  { prefix: "/micro", allow: ["technician", "pathologist", "resident", "coordinator", "admin"] },
  { prefix: "/acceptance", allow: ["secretary", "pathologist", "admin"] },
  { prefix: "/billing", allow: ["secretary", "admin", "pathologist", "coordinator"] },
  { prefix: "/coordinator", allow: ["coordinator", "pathologist", "admin"] },
  { prefix: "/settings", allow: ["admin"] },
  { prefix: "/seed", allow: ["admin"] },
];

export function roleCanOpen(role: Role, pathname: string): boolean {
  const rule = SCREEN_ACCESS.find(
    (item) => pathname === item.prefix || pathname.startsWith(`${item.prefix}/`)
  );
  return !rule || rule.allow.includes(role);
}

const CAPABILITIES = {
  readIdentity: ["secretary", "pathologist", "resident", "admin"],
  labelIdentity: ["technician", "secretary", "pathologist", "resident", "admin"],
  registerCase: ["secretary", "pathologist", "admin"],
  gross: ["technician", "pathologist", "resident", "admin"],
  labWork: ["technician", "pathologist", "resident", "admin"],
  createOrder: ["pathologist", "resident", "admin"],
  signFinal: ["pathologist", "admin"],
  countersign: ["pathologist", "admin"],
  assign: ["coordinator", "pathologist", "admin"],
  settings: ["admin"],
  bill: ["secretary", "admin"],
  quality: ["secretary", "coordinator", "admin"],
} as const;

export type Capability = keyof typeof CAPABILITIES;

export function can(role: Role, capability: Capability): boolean {
  return (CAPABILITIES[capability] as readonly string[]).includes(role);
}

/** Queues for these roles receive case numbers, not names or dates of birth. */
export function hidesPatientIdentity(role: Role): boolean {
  return role === "technician" || role === "coordinator";
}

export interface PriorityRule {
  code: string;
  targetMinutes: number;
  /** Hour of the due clock for day-based priorities. Null means "from now". */
  dueHour: number | null;
}

export const DEFAULT_PRIORITIES: PriorityRule[] = [
  { code: "frozen", targetMinutes: 30, dueHour: null },
  { code: "urgent", targetMinutes: 60 * 20, dueHour: 11 },
  { code: "routine", targetMinutes: 60 * 24 * 15, dueHour: 17 },
];

/** List rows turn red when the due time is inside this window. */
export const DUE_WARNING_HOURS = 20;

/** A notification, not a colour, when the due time is this close. */
export const DUE_ALERT_HOURS = 4;

export function dueAtFromPriority(
  priority: string,
  from: Date,
  rules: PriorityRule[] = DEFAULT_PRIORITIES
): Date {
  const rule = rules.find((item) => item.code === priority) ?? rules.find((item) => item.code === "routine");
  const minutes = rule?.targetMinutes ?? 60 * 24 * 15;
  if (rule?.dueHour == null) return new Date(from.getTime() + minutes * 60_000);
  const due = new Date(from.getTime() + minutes * 60_000);
  due.setHours(rule.dueHour, 0, 0, 0);
  if (due.getTime() < from.getTime()) due.setDate(due.getDate() + 1);
  return due;
}

export function dueTone(dueAtIso: string, now: Date, warningHours = DUE_WARNING_HOURS): "ok" | "soon" | "late" {
  const due = new Date(dueAtIso).getTime();
  if (Number.isNaN(due)) return "ok";
  const hours = (due - now.getTime()) / 3_600_000;
  if (hours < 0) return "late";
  if (hours <= warningHours) return "soon";
  return "ok";
}

export function defaultComplexity(specimenType: string | null | undefined): 1 | 2 | 3 | 4 {
  const text = (specimenType ?? "").toLowerCase();
  if (text.includes("resection") || text.includes("mastectomy") || text.includes("colectomy")) return 4;
  if (text.includes("excision")) return 3;
  if (text.includes("biopsy") || text.includes("core") || text.includes("polyp")) return 2;
  return 1;
}

export function insertTextBlock(current: string, block: string): string {
  const addition = block.trim();
  if (!addition) return current;
  if (!current.trim()) return addition;
  if (current.includes(addition)) return current;
  return `${current.trim()}\n\n${addition}`;
}

export function organOf(specimenType: string | null | undefined): string {
  const text = (specimenType ?? "").toLowerCase();
  if (text.includes("breast")) return "breast";
  if (text.includes("skin") || text.includes("melanoma") || text.includes("naevus") || text.includes("nevus")) return "skin";
  if (text.includes("colon") || text.includes("gastric") || text.includes("stomach") || text.includes("liver") || text.includes("gi")) return "gi";
  if (text.includes("lung") || text.includes("bronch")) return "lung";
  return "general";
}

export interface Assignee {
  id: string;
  name: string;
  role: Role;
  specialties: string[];
  absentUntil: string | null;
  openWeight: number;
  maxLoad: number;
}

export interface AssignmentDecision {
  staffId: string | null;
  reason: string;
}

export function suggestAssignee(
  organ: string,
  candidates: Assignee[],
  today: Date
): AssignmentDecision {
  const seniors = candidates.filter((person) => person.role === "pathologist");
  const present = seniors.filter((person) => !person.absentUntil || new Date(person.absentUntil).getTime() <= today.getTime());
  const skilled = present.filter((person) => person.specialties.includes(organ) || person.specialties.includes("general"));
  const pool = skilled.length > 0 ? skilled : present;
  const eligible = pool.filter((person) => person.openWeight < person.maxLoad);
  if (eligible.length === 0) {
    return {
      staffId: null,
      reason: skilled.length === 0
        ? `No ${organ} specialist is available today.`
        : `Every available ${organ} specialist is at the load limit.`,
    };
  }
  const chosen = [...eligible].sort((a, b) => a.openWeight - b.openWeight || a.name.localeCompare(b.name))[0];
  return {
    staffId: chosen.id,
    reason: `${chosen.name}: ${organ} specialist, load ${chosen.openWeight}/${chosen.maxLoad}.`,
  };
}

export type OrderStatus = "requested" | "acknowledged" | "in_progress" | "done" | "cancelled";

export interface OrderView {
  id: string;
  marker: string;
  section: string;
  status: OrderStatus;
  requestedAt: string;
}

export function resultsSignal(orders: OrderView[], now: Date): { ready: boolean; label: string } {
  const open = orders.filter((order) => order.status !== "done" && order.status !== "cancelled");
  if (orders.length === 0) return { ready: true, label: "No ancillary order" };
  if (open.length === 0) return { ready: true, label: "All results back" };
  const oldest = [...open].sort((a, b) => a.requestedAt.localeCompare(b.requestedAt))[0];
  const days = Math.max(0, Math.round((now.getTime() - new Date(oldest.requestedAt).getTime()) / 86_400_000));
  const dayLabel = days === 1 ? "1 day" : `${days} days`;
  return { ready: false, label: `Waiting: ${oldest.section.toUpperCase()} ${oldest.marker}, ${dayLabel}` };
}

export interface SlideScan {
  caseId: string;
  code: string;
}

export function parseScanCode(raw: string): { caseId: string; block: string | null; slide: string | null } | null {
  const text = raw.trim();
  if (!text) return null;
  const parts = text.split("|").map((part) => part.trim()).filter(Boolean);
  if (parts.length === 0) return null;
  return { caseId: parts[0], block: parts[1] ?? null, slide: parts[2] ?? null };
}

export function scanMismatch(expectedCaseId: string | null, scannedCaseId: string): string | null {
  if (!expectedCaseId) return null;
  if (expectedCaseId === scannedCaseId) return null;
  return `Stop. This code belongs to ${scannedCaseId}, not ${expectedCaseId}.`;
}

export interface CountCheck {
  caseId: string;
  declared: number;
  embedded: number;
  cut: number;
}

export function reconciliationGaps(rows: CountCheck[]): CountCheck[] {
  return rows.filter((row) => row.declared !== row.embedded || row.declared !== row.cut);
}

export function fixationHours(inFormalinAt: string, grossedAt: string): number | null {
  const start = new Date(inFormalinAt).getTime();
  const end = new Date(grossedAt).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return null;
  return (end - start) / 3_600_000;
}

export function fixationWarning(
  specimenType: string | null,
  hours: number | null,
  marker: string,
  range: { min: number; max: number } = { min: 6, max: 72 }
): string | null {
  const organ = organOf(specimenType);
  const needsFixation = organ === "breast" && /her2|er\b|pr\b|receptor|ki-?67/i.test(marker);
  if (!needsFixation) return null;
  if (hours == null) return "Fixation time is missing. Record it before this breast marker.";
  if (hours < range.min || hours > range.max) {
    return `Fixation ${hours.toFixed(0)} h is outside ${range.min}–${range.max} h.`;
  }
  return null;
}

export interface PriceLine {
  description: string;
  quantity: number;
  unitPrice: number;
  amount: number;
}

export function snapshotInvoice(existing: PriceLine[] | null, next: PriceLine[]): PriceLine[] {
  return existing && existing.length > 0 ? existing : next;
}

export interface ReportVersion {
  version: number;
  kind: "initial" | "addendum" | "correction";
  status: "draft" | "pending_review" | "signed";
  signedBy: string | null;
}

export function signAsResident(versions: ReportVersion[]): { ok: false; reason: string } | { ok: true; next: ReportVersion } {
  return {
    ok: true,
    next: {
      version: versions.length + 1,
      kind: versions.some((item) => item.status === "signed") ? "addendum" : "initial",
      status: "pending_review",
      signedBy: null,
    },
  };
}

export function signAsSenior(
  role: Role,
  versions: ReportVersion[],
  signer: string
): { ok: true; next: ReportVersion } | { ok: false; reason: string } {
  if (!can(role, "signFinal")) {
    return { ok: false, reason: "A resident cannot issue the final report." };
  }
  const open = versions.find((item) => item.status === "pending_review");
  if (open) {
    return { ok: true, next: { ...open, status: "signed", signedBy: signer } };
  }
  return {
    ok: true,
    next: {
      version: versions.length + 1,
      kind: versions.some((item) => item.kind === "initial" && item.status === "signed") ? "addendum" : "initial",
      status: "signed",
      signedBy: signer,
    },
  };
}

export function notificationText(kind: "urgent_ready" | "results_back" | "due_soon", caseId: string): string {
  if (kind === "urgent_ready") return `Urgent case ${caseId} is ready to assign.`;
  if (kind === "results_back") return `All results are back for case ${caseId}.`;
  return `Case ${caseId} is due within 4 hours.`;
}

const DEMO_HOSTS = new Set(["generativelanguage.googleapis.com", "api.openai.com"]);

export function aiHostAllowed(provider: string, host: string, realData: boolean): boolean {
  if (realData && provider === "cloud_demo") return false;
  if (provider === "none" || provider === "local") return false;
  if (provider === "cloud_demo") return DEMO_HOSTS.has(host);
  if (provider === "eu") return host.endsWith(".eu") && !DEMO_HOSTS.has(host);
  return false;
}

export function labelZpl(input: { title: string; code: string; caseId: string }): string {
  const title = input.title.replace(/[\^~]/g, " ");
  const code = input.code.replace(/[\^~]/g, " ");
  const caseId = input.caseId.replace(/[\^~]/g, " ");
  return [
    "^XA",
    "^PW400",
    "^LL200",
    `^FO20,20^A0N,28,28^FD${title}^FS`,
    `^FO20,60^A0N,22,22^FD${caseId}^FS`,
    `^FO20,100^BQN,2,4^FDLA,${code}^FS`,
    "^XZ",
    "",
  ].join("\n");
}

export interface StationTime {
  station: string;
  minutes: number;
}

export function minutesInStation(
  events: { at: string; from: string | null; to: string | null }[],
  now: Date
): StationTime[] {
  const ordered = [...events].sort((a, b) => a.at.localeCompare(b.at));
  const totals = new Map<string, number>();
  for (let i = 0; i < ordered.length; i += 1) {
    const current = ordered[i];
    if (!current.to) continue;
    const end = ordered[i + 1]?.at ? new Date(ordered[i + 1].at).getTime() : now.getTime();
    const start = new Date(current.at).getTime();
    if (Number.isNaN(start) || Number.isNaN(end) || end < start) continue;
    totals.set(current.to, (totals.get(current.to) ?? 0) + (end - start) / 60_000);
  }
  return [...totals.entries()].map(([station, minutes]) => ({ station, minutes }));
}

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) return (sorted[mid - 1] + sorted[mid]) / 2;
  return sorted[mid];
}
