export interface SyntheticRequest {
  id: "breast" | "colon" | "skin";
  title: string;
  href: string;
  kind: "typed" | "handwritten" | "photo";
  patient: string;
  dob: string;
  prescriber: string;
  specimen: string;
  clinical: string;
}

export const DEMO_REQUEST_FORMS: readonly SyntheticRequest[] = [
  {
    id: "breast",
    title: "Breast core biopsy, typed",
    href: "/demo-forms/breast.pdf",
    kind: "typed",
    patient: "Giulia Marchetti",
    dob: "1979-03-14",
    prescriber: "Dr. Elena Rossi",
    specimen: "Breast core biopsy",
    clinical: "Screening mammogram, BI-RADS 4, left upper outer core.",
  },
  {
    id: "colon",
    title: "Colon polyp, half handwritten",
    href: "/demo-forms/colon.pdf",
    kind: "handwritten",
    patient: "Thomas Becker",
    dob: "1968-11-02",
    prescriber: "Dr. Markus Weber",
    specimen: "Colon polyp",
    clinical: "Polyp at 25 cm, snared. Query adenoma.",
  },
  {
    id: "skin",
    title: "Skin excision, photographed",
    href: "/demo-forms/skin.svg",
    kind: "photo",
    patient: "Lena Hoffmann",
    dob: "1985-06-22",
    prescriber: "Dr. Sara Conti",
    specimen: "Skin excision",
    clinical: "Pigmented lesion, left shoulder, 8 mm, query melanoma.",
  },
];

export function demoRequestUrl(specimenType: string | null | undefined): string {
  const specimen = (specimenType ?? "").toLowerCase();
  if (specimen.includes("colon")) return "/demo-forms/colon.pdf";
  if (specimen.includes("skin")) return "/demo-forms/skin.svg";
  if (specimen.includes("breast")) return "/demo-forms/breast.pdf";
  return "/demo-forms/breast.pdf";
}

function displayDob(iso: string): string {
  const [year, month, day] = iso.split("-");
  return `${day}/${month}/${year}`;
}

export function syntheticRequestText(form: SyntheticRequest): string {
  return [
    "SYNTHETIC – DEMO",
    "Lean Lab referral",
    `Kind: ${form.kind}`,
    `Patient name: ${form.patient}`,
    `Date of birth: ${displayDob(form.dob)}`,
    `Prescriber: ${form.prescriber}`,
    `Specimen type: ${form.specimen}`,
    `Clinical notes: ${form.clinical}`,
  ].join("\n");
}

function field(text: string, label: string): string | null {
  const match = text.match(new RegExp(`${label}\\s*:\\s*([^<\\n]+)`, "i"));
  const value = match?.[1]?.trim();
  return value || null;
}

function isoDate(value: string | null): string | null {
  if (!value) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const parts = value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!parts) return null;
  return `${parts[3]}-${parts[2]}-${parts[1]}`;
}

export function readSyntheticRequest(text: string): {
  patient_name: string | null;
  dob: string | null;
  fiscal_code: null;
  doctor_name: string | null;
  clinical_notes: string | null;
  specimen_type: string | null;
} | null {
  if (!/SYNTHETIC\s*[\u0096\u2013\u2014-]\s*DEMO/.test(text)) return null;
  return {
    patient_name: field(text, "Patient name"),
    dob: isoDate(field(text, "Date of birth")),
    fiscal_code: null,
    doctor_name: field(text, "Prescriber"),
    clinical_notes: field(text, "Clinical notes"),
    specimen_type: field(text, "Specimen type"),
  };
}
