import { describe, expect, it } from "vitest";
import { buildReportDocument } from "@/core/domain/report-document";
import { demoRequestUrl } from "@/lib/demo-forms";

describe("histology report", () => {
  it("includes the lab sections, the signer and the demonstration footer", () => {
    const report = buildReportDocument({
      patientName: "Giulia Marchetti",
      dob: "02/11/1975",
      caseId: "DEMO-2026-0002",
      received: "17 Nov 2026",
      department: "Gynecology",
      specimenType: "Breast core biopsy",
      specimens: ["A: blocks A1"],
      clinical: "BI-RADS 5 mass",
      macro: "Two cores",
      microscopy: "Invasive carcinoma",
      immuno: "ER positive",
      molecular: "—",
      diagnosis: "Invasive carcinoma of no special type",
      signer: "Dr. Ada Klein",
      signedAt: "17/11/2026, 23:00",
    });

    expect(report.title).toBe("Lean Lab histology report");
    expect(report.identity.join(" ")).toContain("Giulia Marchetti");
    expect(report.sections.map((section) => section.title)).toEqual([
      "Specimens",
      "Clinical information",
      "Macroscopy",
      "Microscopy",
      "Immunohistochemistry",
      "Molecular",
      "Conclusion",
    ]);
    expect(report.signer).toBe("Dr. Ada Klein");
    expect(report.signatures).toEqual([{ role: "Pathologist", name: "Dr. Ada Klein", at: "17/11/2026, 23:00" }]);
    expect(report.footer).toBe("Demonstration report");
  });

  it("prints the resident and the senior when both have signed", () => {
    const report = buildReportDocument({
      patientName: "Synthetic Patient",
      dob: "01/01/1980",
      caseId: "2026-0009",
      received: "18 Nov 2026",
      specimens: ["A"],
      diagnosis: "Adenoma",
      signer: "Dr. Ada Klein",
      signedAt: "18/11/2026, 16:00",
      signatures: [
        { role: "Resident", name: "Dr. Lea Novak", at: "18/11/2026, 15:10" },
        { role: "Pathologist", name: "Dr. Ada Klein", at: "18/11/2026, 16:00" },
      ],
    });
    expect(report.signatures.map((item) => item.name)).toEqual(["Dr. Lea Novak", "Dr. Ada Klein"]);
  });
});

describe("demo request forms", () => {
  it("picks a synthetic form from the specimen type", () => {
    expect(demoRequestUrl("Breast core biopsy")).toBe("/demo-forms/breast.pdf");
    expect(demoRequestUrl("Colon polyp")).toBe("/demo-forms/colon.pdf");
    expect(demoRequestUrl("Skin excision")).toBe("/demo-forms/skin.pdf");
  });
});
