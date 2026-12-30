export type GrossingSpecimen = {
  label: string;
  blocks?: unknown[] | null;
  unprocessed_reason?: string | null;
};

export function unprocessedReason(value: unknown): string | null {
  const text = typeof value === "string" ? value.trim() : "";
  return text.length > 0 ? text : null;
}

export function specimenHasBlock(specimen: GrossingSpecimen): boolean {
  return (specimen.blocks ?? []).length > 0;
}

export function specimenMayLeaveGrossing(specimen: GrossingSpecimen): boolean {
  return specimenHasBlock(specimen) || unprocessedReason(specimen.unprocessed_reason) != null;
}

export function grossingFinishRefusal(specimens: GrossingSpecimen[]): string | null {
  if (specimens.length === 0) {
    return "This case has no specimen. Grossing cannot finish.";
  }
  if (!specimens.some(specimenHasBlock)) {
    return "Grossing needs at least one block.";
  }
  const missing = specimens.filter((specimen) => !specimenMayLeaveGrossing(specimen));
  if (missing.length === 0) return null;
  const labels = missing.map((specimen) => specimen.label).join(", ");
  return `Specimen ${labels} has no block. Add a block, or mark the specimen not processed with a reason.`;
}
