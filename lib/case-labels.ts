export type LabelKind = "case" | "specimen" | "block" | "slide";

export interface CaseLabel {
  kind: LabelKind;
  name: string;
  value: string;
}

export interface LabelSlide {
  label?: string | null;
  stain_type?: string | null;
  qr_code_string?: string | null;
}

export interface LabelBlock {
  label?: string | null;
  qr_code_string?: string | null;
  slides?: LabelSlide[] | null;
}

export interface LabelSpecimen {
  label?: string | null;
  qr_code_string?: string | null;
  blocks?: LabelBlock[] | null;
}

/** The case, the specimen, the cassette and each slide get their own code. */
export function caseCode(caseId: string): string {
  return caseId.trim();
}

export function specimenCode(caseId: string, label: string): string {
  return `${caseId.trim()}-${label.trim()}`;
}

export function blockCode(caseId: string, label: string): string {
  return `${caseId.trim()}-${label.trim()}`;
}

export function slideCode(caseId: string, label: string): string {
  return `${caseId.trim()}-${label.trim()}`;
}

export function collectCaseLabels(caseId: string, specimens: LabelSpecimen[]): CaseLabel[] {
  const id = caseId.trim();
  if (!id) return [];
  const labels: CaseLabel[] = [{ kind: "case", name: id, value: caseCode(id) }];
  for (const specimen of specimens) {
    const specimenLabel = specimen.label?.trim() ?? "";
    if (!specimenLabel) continue;
    labels.push({
      kind: "specimen",
      name: specimenLabel,
      value: specimen.qr_code_string?.trim() || specimenCode(id, specimenLabel),
    });
    for (const block of specimen.blocks ?? []) {
      const blockLabel = block.label?.trim() ?? "";
      if (!blockLabel) continue;
      labels.push({
        kind: "block",
        name: blockLabel,
        value: block.qr_code_string?.trim() || blockCode(id, blockLabel),
      });
      for (const slide of block.slides ?? []) {
        const slideLabel = (slide.label ?? `${blockLabel}-${slide.stain_type ?? "slide"}`).trim();
        if (!slideLabel) continue;
        labels.push({
          kind: "slide",
          name: slideLabel,
          value: slide.qr_code_string?.trim() || slideCode(id, slideLabel),
        });
      }
    }
  }
  return labels;
}

export function duplicateLabelValues(labels: CaseLabel[]): string[] {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const label of labels) {
    if (seen.has(label.value)) duplicates.add(label.value);
    seen.add(label.value);
  }
  return [...duplicates];
}
