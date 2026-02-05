// Lean Lab - Digital Pathology Workflow Types

export type CaseStatus =
  | "registered"
  | "macro_done"
  | "processing"
  | "diagnosis_pending"
  | "reported"
  | "archived";

export type SlideStatus = "cut" | "scanned" | "reviewed";

export type StainType = "HE" | "IHC" | "PAS";

export type UserRole = "admin" | "pathologist" | "technician" | "secretary";

export interface Case {
  id: string;
  patient_name: string;
  status: CaseStatus;
  origin?: string;
  created_at: string;
  specimens: Specimen[];
}

export interface Specimen {
  id: string;
  case_id: string;
  label: string; // e.g. "A", "B"
  qr_code_string?: string;
  blocks: Block[];
}

export interface Block {
  id: string;
  specimen_id: string;
  label: string; // e.g. "A1", "A2"
  macro_description?: string;
  status: "pending" | "ready_for_scan" | "scanned";
  slides: Slide[];
}

export interface Slide {
  id: string;
  block_id: string;
  stain_type: StainType;
  qr_code_string?: string;
  digital_image_url?: string;
  status: SlideStatus;
}
