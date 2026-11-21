import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { demoAiPasswordOk } from "@/core/ai/demo-gate";
import { DEMO_REQUEST_FORMS, readSyntheticRequest, syntheticRequestText } from "@/lib/demo-forms";

describe("synthetic request forms", () => {
  it("reads every labelled field and converts the birth date", () => {
    for (const form of DEMO_REQUEST_FORMS) {
      const read = readSyntheticRequest(syntheticRequestText(form));
      expect(read).toMatchObject({
        patient_name: form.patient,
        dob: form.dob,
        doctor_name: form.prescriber,
        clinical_notes: form.clinical,
        specimen_type: form.specimen,
      });
    }
  });

  it("ignores a form that is not marked synthetic", () => {
    expect(readSyntheticRequest("Patient name: Someone Real")).toBeNull();
  });

  it("reads a PDF dash that is not a unicode en dash", () => {
    const read = readSyntheticRequest(
      "SYNTHETIC \u0096 DEMO\nPatient name: Giulia Marchetti\nDate of birth: 14/03/1979\nPrescriber: Dr. Elena Rossi\nSpecimen type: Breast core biopsy\nClinical notes: Screening mammogram."
    );
    expect(read?.patient_name).toBe("Giulia Marchetti");
    expect(read?.dob).toBe("1979-03-14");
  });

  it("reads the generated typed, handwritten and photographed files", async () => {
    const { PDFParse } = await import("pdf-parse");
    for (const form of DEMO_REQUEST_FORMS) {
      const path = `public${form.href}`;
      const bytes = readFileSync(path);
      const text = form.href.endsWith(".pdf")
        ? (await new PDFParse({ data: bytes }).getText()).text
        : bytes.toString("utf8");
      const read = readSyntheticRequest(text);
      expect(read?.patient_name).toBe(form.patient);
      expect(read?.dob).toBe(form.dob);
      expect(read?.doctor_name).toBe(form.prescriber);
      expect(read?.specimen_type).toBe(form.specimen);
      expect(read?.clinical_notes).toBe(form.clinical);
    }
  });
});

describe("demo AI password", () => {
  it("accepts the visible demo password once and rejects anything else", () => {
    expect(demoAiPasswordOk("escpemba")).toBe(true);
    expect(demoAiPasswordOk(" escpemba ")).toBe(true);
    expect(demoAiPasswordOk("nope")).toBe(false);
  });
});
