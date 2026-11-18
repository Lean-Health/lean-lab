import { createHash } from "crypto";
import { describe, expect, it } from "vitest";
import { embeddedGeminiKey } from "@/core/ai/gemini-secret";

describe("embedded Gemini key", () => {
  it("decrypts the stored key", () => {
    const key = embeddedGeminiKey();
    expect(key.startsWith("AQ.")).toBe(true);
    expect(key).toHaveLength(53);
    expect(createHash("sha256").update(key).digest("hex")).toBe(
      "926a0a15d979509cc9a4c0441255e4c15f5243ae05ee182ac6dec6d33b12be6c"
    );
  });
});
