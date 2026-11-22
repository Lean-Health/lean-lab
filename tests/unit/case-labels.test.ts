import { describe, expect, it } from "vitest";
import { collectCaseLabels, duplicateLabelValues } from "@/lib/case-labels";

describe("case labels", () => {
  it("keeps a different code for the case, the specimen, the cassette and each slide", () => {
    const labels = collectCaseLabels("2026-0011", [
      {
        label: "A",
        blocks: [
          {
            label: "A1",
            slides: [
              { label: "A1-HE", stain_type: "HE" },
              { label: "A1-PAS", stain_type: "PAS" },
            ],
          },
        ],
      },
    ]);

    expect(labels.map((label) => label.value)).toEqual([
      "2026-0011",
      "2026-0011-A",
      "2026-0011-A1",
      "2026-0011-A1-HE",
      "2026-0011-A1-PAS",
    ]);
    expect(duplicateLabelValues(labels)).toEqual([]);
  });

  it("uses the code stored on the row when one was saved", () => {
    const labels = collectCaseLabels("2026-0011", [
      { label: "A", qr_code_string: "2026-0011-A", blocks: [] },
    ]);
    expect(labels[1]?.value).toBe("2026-0011-A");
  });
});
