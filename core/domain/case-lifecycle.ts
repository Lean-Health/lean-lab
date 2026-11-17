export const CASE_STATUSES = [
  "registered",
  "macro_done",
  "processing",
  "diagnosis_pending",
  "reported",
] as const;

export type CaseStatus = (typeof CASE_STATUSES)[number];

export const CASE_STATUS_LABELS: Record<CaseStatus, string> = {
  registered: "Registered",
  macro_done: "Grossing done",
  processing: "Back in lab",
  diagnosis_pending: "Ready for diagnosis",
  reported: "Reported",
};

const TRANSITIONS: Record<CaseStatus, readonly CaseStatus[]> = {
  registered: ["macro_done"],
  macro_done: ["diagnosis_pending"],
  diagnosis_pending: ["processing", "reported"],
  processing: ["diagnosis_pending"],
  reported: [],
};

export function isCaseStatus(value: string): value is CaseStatus {
  return (CASE_STATUSES as readonly string[]).includes(value);
}

export function canTransition(from: CaseStatus, to: CaseStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

export function assertTransition(from: string, to: CaseStatus): void {
  const current = normalizeStatus(from);
  if (!canTransition(current, to)) {
    throw new Error(`Case cannot move from ${current} to ${to}.`);
  }
}

// Databases created before the billing_status column still hold these values.
export function normalizeStatus(value: string): CaseStatus {
  if (isCaseStatus(value)) return value;
  if (value === "finalized" || value === "archived" || value === "billed") {
    return "reported";
  }
  return "registered";
}

export const BILLING_STATUSES = ["not_ready", "ready", "exported", "billed"] as const;

export type BillingStatus = (typeof BILLING_STATUSES)[number];
