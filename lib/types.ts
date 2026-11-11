// LeanLab domain types — aligned with supabase/migrations baseline / core/db/database.types.ts

import type { Database } from "@/core/db/database.types";

export type CaseStatus = Database["public"]["Enums"]["case_status"];
export type SlideStatus = Database["public"]["Enums"]["slide_status"];
export type StainType = Database["public"]["Enums"]["stain_type"];

export type CaseRow = Database["public"]["Tables"]["cases"]["Row"];
export type SpecimenRow = Database["public"]["Tables"]["specimens"]["Row"];
export type BlockRow = Database["public"]["Tables"]["blocks"]["Row"];
export type SlideRow = Database["public"]["Tables"]["slides"]["Row"];
export type PathologistRow = Database["public"]["Tables"]["pathologists"]["Row"];
export type DoctorRow = Database["public"]["Tables"]["doctors"]["Row"];

/** Nested case graph as used in workspaces (joined client-side / PostgREST). */
export interface Case extends CaseRow {
  specimens?: Specimen[];
}

export interface Specimen extends SpecimenRow {
  blocks?: Block[];
}

export interface Block extends BlockRow {
  slides?: Slide[];
}

export type Slide = SlideRow;
