import { normalizeStatus } from "@/core/domain/case-lifecycle";
import { dueTone, hidesPatientIdentity, type Role } from "@/core/domain/foundation";
import { isCaseUrgent } from "@/core/domain/demo-flow";
import { isOpen } from "@/lib/coordinator-metrics";

export interface HomeCase {
  id: string;
  patient_name?: string | null;
  status: string;
  assigned_pathologist?: string | null;
  is_urgent?: boolean | null;
  due_at?: string | null;
  billing_status?: string | null;
  created_at?: string | null;
}

export type HomeReason = "late" | "urgent" | "held" | "due" | "open";

export interface HomeCount {
  label: string;
  value: number;
  href: string;
}

export interface HomeItem {
  id: string;
  title: string;
  href: string;
  reason: HomeReason;
  due_at?: string | null;
  status: string;
}

export interface HomeWork {
  hideIdentity: boolean;
  counts: HomeCount[];
  items: HomeItem[];
  worklistHref: string;
  worklistLabel: string;
}

const REASON_RANK: Record<HomeReason, number> = {
  late: 0,
  urgent: 1,
  held: 2,
  due: 3,
  open: 4,
};

export function homeWorkForRole(role: Role, actorName: string, cases: HomeCase[], now: Date): HomeWork {
  const hideIdentity = hidesPatientIdentity(role);
  const mine = cases.filter((row) => belongsToRole(role, actorName, row));
  const ranked = [...mine].sort((a, b) => compareHomeCases(a, b, now));
  return {
    hideIdentity,
    counts: countsForRole(role, actorName, cases, now),
    items: ranked.slice(0, 5).map((row) => toItem(role, row, hideIdentity, now)),
    ...worklistForRole(role),
  };
}

export function caseHrefForRole(role: Role, row: HomeCase): string {
  const status = normalizeStatus(row.status);
  if (role === "technician") {
    return status === "registered" ? `/macro/${row.id}` : `/micro/${row.id}`;
  }
  if (role === "pathologist" || role === "resident") return `/diagnosis/${row.id}`;
  if (role === "secretary") return status === "reported" ? "/billing" : "/acceptance";
  if (role === "coordinator") return "/coordinator";
  return status === "reported" ? "/billing" : `/diagnosis/${row.id}`;
}

function belongsToRole(role: Role, actorName: string, row: HomeCase): boolean {
  const status = normalizeStatus(row.status);
  if (role === "technician") return status === "registered" || status === "macro_done";
  if (role === "pathologist" || role === "resident") {
    return (status === "diagnosis_pending" || status === "processing") && row.assigned_pathologist === actorName;
  }
  if (role === "secretary") {
    if (status === "registered") return true;
    return status === "reported" && row.billing_status !== "billed" && row.billing_status !== "exported";
  }
  if (role === "coordinator") return isOpen({ id: row.id, status: row.status });
  return isOpen({ id: row.id, status: row.status }) || (status === "reported" && row.billing_status === "ready");
}

function countsForRole(role: Role, actorName: string, cases: HomeCase[], now: Date): HomeCount[] {
  const statusOf = (row: HomeCase) => normalizeStatus(row.status);
  const late = (row: HomeCase) => Boolean(row.due_at) && dueTone(String(row.due_at), now) === "late" && isOpen({ id: row.id, status: row.status });

  if (role === "technician") {
    return [
      { label: "Awaiting macro", value: cases.filter((row) => statusOf(row) === "registered").length, href: "/macro" },
      { label: "In the lab", value: cases.filter((row) => statusOf(row) === "macro_done").length, href: "/micro" },
      { label: "Late", value: cases.filter((row) => belongsToRole(role, actorName, row) && late(row)).length, href: "/macro" },
    ];
  }
  if (role === "pathologist" || role === "resident") {
    const mine = cases.filter((row) => belongsToRole(role, actorName, row));
    return [
      { label: "My cases", value: mine.length, href: "/diagnosis" },
      { label: "Urgent", value: mine.filter((row) => isCaseUrgent(row)).length, href: "/diagnosis" },
      { label: "Late", value: mine.filter(late).length, href: "/diagnosis" },
    ];
  }
  if (role === "secretary") {
    return [
      { label: "New cases", value: cases.filter((row) => statusOf(row) === "registered").length, href: "/acceptance" },
      { label: "To bill", value: cases.filter((row) => statusOf(row) === "reported" && row.billing_status !== "billed" && row.billing_status !== "exported").length, href: "/billing" },
      { label: "Office", value: cases.filter((row) => statusOf(row) === "reported").length, href: "/office" },
    ];
  }
  if (role === "coordinator") {
    return [
      { label: "Unassigned", value: cases.filter((row) => statusOf(row) === "diagnosis_pending" && !row.assigned_pathologist).length, href: "/coordinator" },
      { label: "Urgent", value: cases.filter((row) => isOpen({ id: row.id, status: row.status }) && isCaseUrgent(row)).length, href: "/coordinator" },
      { label: "Late", value: cases.filter(late).length, href: "/coordinator" },
    ];
  }
  return [
    { label: "Open", value: cases.filter((row) => isOpen({ id: row.id, status: row.status })).length, href: "/coordinator" },
    { label: "Unassigned", value: cases.filter((row) => statusOf(row) === "diagnosis_pending" && !row.assigned_pathologist).length, href: "/coordinator" },
    { label: "To bill", value: cases.filter((row) => statusOf(row) === "reported" && row.billing_status === "ready").length, href: "/billing" },
  ];
}

function worklistForRole(role: Role): { worklistHref: string; worklistLabel: string } {
  if (role === "technician") return { worklistHref: "/macro", worklistLabel: "Open macro list" };
  if (role === "pathologist" || role === "resident") return { worklistHref: "/diagnosis", worklistLabel: "Open my list" };
  if (role === "secretary") return { worklistHref: "/billing", worklistLabel: "Open billing" };
  if (role === "coordinator") return { worklistHref: "/coordinator", worklistLabel: "Open coordination" };
  return { worklistHref: "/office", worklistLabel: "Open office" };
}

function reasonFor(row: HomeCase, now: Date): HomeReason {
  if (row.due_at && dueTone(row.due_at, now) === "late") return "late";
  if (isCaseUrgent(row)) return "urgent";
  if (isHeld(row)) return "held";
  if (row.due_at && dueTone(row.due_at, now) === "soon") return "due";
  return "open";
}

function isHeld(row: HomeCase): boolean {
  const status = normalizeStatus(row.status);
  if (status === "processing") return true;
  return status === "diagnosis_pending" && !row.assigned_pathologist;
}

function compareHomeCases(a: HomeCase, b: HomeCase, now: Date): number {
  const rank = REASON_RANK[reasonFor(a, now)] - REASON_RANK[reasonFor(b, now)];
  if (rank !== 0) return rank;
  const dueA = a.due_at ? new Date(a.due_at).getTime() : Number.POSITIVE_INFINITY;
  const dueB = b.due_at ? new Date(b.due_at).getTime() : Number.POSITIVE_INFINITY;
  if (dueA !== dueB) return dueA - dueB;
  return a.id.localeCompare(b.id);
}

function toItem(role: Role, row: HomeCase, hideIdentity: boolean, now: Date): HomeItem {
  return {
    id: row.id,
    title: hideIdentity ? row.id : row.patient_name || row.id,
    href: caseHrefForRole(role, row),
    reason: reasonFor(row, now),
    due_at: row.due_at,
    status: normalizeStatus(row.status),
  };
}
