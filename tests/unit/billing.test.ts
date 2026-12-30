import { describe, expect, it } from "vitest";
import { buildInvoiceLines, invoiceTotal } from "@/lib/billing";

describe("demo invoice", () => {
  it("charges one examination when the case has no specimen rows", () => {
    const lines = buildInvoiceLines([]);
    expect(lines).toHaveLength(1);
    expect(invoiceTotal(lines)).toBe(150);
  });

  it("charges specimens and counts stains from the slides", () => {
    const lines = buildInvoiceLines([
      {
        label: "B",
        description: "Lymph node",
        blocks: [{ slides: [{ stain_type: "HE" }] }],
      },
      {
        label: "A",
        description: "Breast core biopsy",
        blocks: [
          { slides: [{ stain_type: "HE" }, { stain_type: "IHC" }, { stain_type: "IHC" }] },
          { slides: [{ stain_type: "HE" }, { stain_type: "PAS" }] },
        ],
      },
    ]);

    expect(lines.map((l) => [l.quantity, l.amount])).toEqual([
      [1, 150],
      [1, 60],
      [3, 0],
      [2, 170],
      [1, 35],
    ]);
    expect(lines[0]!.description).toContain("Specimen A");
    expect(invoiceTotal(lines)).toBe(415);
  });

  it("leaves a specimen with no block off the invoice", () => {
    const lines = buildInvoiceLines([
      {
        label: "A",
        description: "Breast core biopsy",
        blocks: [{ slides: [{ stain_type: "HE" }] }],
      },
      {
        label: "B",
        description: "Sentinel node, not processed",
        blocks: [],
      },
    ]);

    expect(lines.some((line) => line.description.includes("Specimen B"))).toBe(false);
    expect(lines.some((line) => line.description.includes("Specimen A"))).toBe(true);
    expect(invoiceTotal(lines)).toBe(150);
  });
});
