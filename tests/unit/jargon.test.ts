import { describe, expect, it } from "vitest";
import { jargonHints, replaceHeard } from "@/lib/jargon";

const words = ["formalin", "cassette", "formol", "pièce"];

describe("jargon hints", () => {
  it("offers the laboratory word for a near miss and skips an exact word", () => {
    expect(jargonHints("The casette is in formalin.", words)).toEqual([{ heard: "casette", term: "cassette" }]);
    expect(jargonHints("formel 10%", ["formol"])).toEqual([{ heard: "formel", term: "formol" }]);
  });

  it("replaces only the heard word and keeps the punctuation", () => {
    expect(replaceHeard("The casette, fixed.", "casette", "cassette")).toBe("The cassette, fixed.");
    expect(replaceHeard("Two cores.", "casette", "cassette")).toBe("Two cores.");
  });
});
