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
    expect(report.footer).toBe("Demonstration report");
  });
});

describe("demo request forms", () => {
  it("picks a synthetic form from the specimen type", () => {
    expect(demoRequestUrl("Breast core biopsy")).toBe("/demo-forms/breast.pdf");
    expect(demoRequestUrl("Colon polyp")).toBe("/demo-forms/colon.pdf");
    expect(demoRequestUrl("Skin excision")).toBe("/demo-forms/skin.pdf");
  });
});
