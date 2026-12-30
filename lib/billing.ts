import type { StainType } from "@/lib/types";

// Illustrative tariff for demos. Not a real fee schedule for any country.
export const DEMO_PRICE_LIST = {
  firstSpecimen: 150,
  additionalSpecimen: 60,
  stains: {
    HE: 0,
    IHC: 85,
    PAS: 35,
    EVG: 35,
    Fe: 35,
    SPECIAL_STAIN: 35,
    MOLECULAR: 180,
  } satisfies Record<StainType, number>,
} as const;

const STAIN_DESCRIPTIONS: Record<StainType, string> = {
  HE: "H&E stain (included)",
  IHC: "Immunohistochemistry, per antibody",
  PAS: "Special stain PAS",
  EVG: "Special stain EVG",
  Fe: "Special stain iron (Fe)",
  SPECIAL_STAIN: "Special stain, other",
  MOLECULAR: "Molecular test",
};

export interface BillableSpecimen {
  label: string;
  description?: string | null;
  blocks?: { slides?: { stain_type: string }[] | null }[] | null;
}

export interface InvoiceLine {
  description: string;
  quantity: number;
  unitPrice: number;
  amount: number;
}

function isStainType(value: string): value is StainType {
  return value in DEMO_PRICE_LIST.stains;
}

export interface PriceBook {
  firstSpecimen: number;
  additionalSpecimen: number;
  stains: Record<string, number>;
}

export function buildInvoiceLines(
  specimens: BillableSpecimen[],
  book: PriceBook = DEMO_PRICE_LIST
): InvoiceLine[] {
  const lines: InvoiceLine[] = [];
  const billable = specimens.filter((specimen) => (specimen.blocks ?? []).length > 0);
  const sorted = [...billable].sort((a, b) => a.label.localeCompare(b.label));

  if (specimens.length === 0) {
    lines.push({
      description: "Surgical pathology examination",
      quantity: 1,
      unitPrice: book.firstSpecimen,
      amount: book.firstSpecimen,
    });
  }

  sorted.forEach((specimen, index) => {
    const unitPrice = index === 0 ? book.firstSpecimen : book.additionalSpecimen;
    const type = specimen.description?.trim();
    lines.push({
      description: `Specimen ${specimen.label}${type ? ` – ${type}` : ""}, gross and microscopic examination`,
      quantity: 1,
      unitPrice,
      amount: unitPrice,
    });
  });

  const stainCounts = new Map<StainType, number>();
  for (const specimen of sorted) {
    for (const block of specimen.blocks ?? []) {
      for (const slide of block.slides ?? []) {
        if (!isStainType(slide.stain_type)) continue;
        stainCounts.set(slide.stain_type, (stainCounts.get(slide.stain_type) ?? 0) + 1);
      }
    }
  }

  for (const [stain, quantity] of stainCounts) {
    const unitPrice = book.stains[stain] ?? DEMO_PRICE_LIST.stains[stain];
    lines.push({
      description: STAIN_DESCRIPTIONS[stain],
      quantity,
      unitPrice,
      amount: unitPrice * quantity,
    });
  }

  return lines;
}

export function invoiceTotal(lines: InvoiceLine[]): number {
  return lines.reduce((sum, line) => sum + line.amount, 0);
}
