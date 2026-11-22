import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { pdfPlainText } from "@/lib/pdf-text";
import { readRequestFields } from "@/lib/request-form";

describe("request form text", () => {
  it("reads an English referral", () => {
    const read = readRequestFields([
      "Patient name: Giulia Marchetti",
      "Date of birth: 14/03/1979",
      "Prescriber: Dr. Elena Rossi",
      "Specimen type: Breast core biopsy",
      "Clinical notes: Screening mammogram, BI-RADS 4.",
    ].join("\n"));
    expect(read).toEqual({
      patientName: "Giulia Marchetti",
      dob: "1979-03-14",
      doctorName: "Dr. Elena Rossi",
      specimenType: "Breast core biopsy",
      clinicalNotes: "Screening mammogram, BI-RADS 4.",
    });
  });

  it("reads a French requisition", () => {
    const read = readRequestFields([
      "Nom du patient : Camille Bernard",
      "Date de naissance : 02/11/1968",
      "Médecin prescripteur : Dr. Marc Weber",
      "Prélèvement : Polype colique",
      "Renseignements cliniques : Polype sessile à 25 cm.",
    ].join("\n"));
    expect(read.patientName).toBe("Camille Bernard");
    expect(read.dob).toBe("1968-11-02");
    expect(read.doctorName).toBe("Dr. Marc Weber");
    expect(read.specimenType).toBe("Polype colique");
    expect(read.clinicalNotes).toBe("Polype sessile à 25 cm.");
  });

  it("reads the typed breast PDF", async () => {
    const text = await pdfPlainText(readFileSync("public/demo-forms/breast.pdf"));
    const read = readRequestFields(text);
    expect(read.patientName).toBe("Giulia Marchetti");
    expect(read.dob).toBe("1979-03-14");
    expect(read.doctorName).toBe("Dr. Elena Rossi");
    expect(read.specimenType).toBe("Breast core biopsy");
    expect(read.clinicalNotes).toContain("BI-RADS 4");
  });
});
