import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { pdfPlainText } from "@/lib/pdf-text";
import { fieldsFromVision, readRequestFields, requestHasFields } from "@/lib/request-form";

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

  it("ignores leftover page text when no field was found", () => {
    const empty = {
      patientName: null,
      dob: null,
      doctorName: null,
      specimenType: null,
      clinicalNotes: null,
      rawText: "-- 1 of 1 --",
    };
    expect(requestHasFields(empty)).toBe(false);
  });

  it("turns a vision reading into the registration fields", () => {
    expect(fieldsFromVision({
      patient_name: "WEBER, THOMAS",
      dob: "24.11.1957",
      doctor_name: "Dr. Karin Vogel",
      specimen_type: "Lymph node",
      clinical_notes: "Left and right clavicular nodes.",
    })).toEqual({
      patientName: "Thomas Weber",
      dob: "1957-11-24",
      doctorName: "Dr. Karin Vogel",
      specimenType: "Lymph node",
      clinicalNotes: "Left and right clavicular nodes.",
    });
  });

  it("reads a German order whose values sit under the labels", () => {
    const read = readRequestFields([
      "Name, Vorname des Versicherten",
      "geb. am",
      "Vertragsarzt- Nr.: VK gültig bis Datum",
      "WEBER, THOMAS",
      "24.11.1957",
      "HNO",
      "Ärztlicher Direktor",
      "Material / Lokalisation / Klinische Fragestellung / Anamnese:",
      "Enlarged lymph node, 2,7 cm diameter",
      "A. Left clavicular",
      "B. Right clavicular",
      "Version 1.0 · Testformular, fiktive Daten",
    ].join("\n"));
    expect(read.patientName).toBe("Thomas Weber");
    expect(read.dob).toBe("1957-11-24");
    expect(read.doctorName).toBeNull();
    expect(read.specimenType).toBe("Enlarged lymph node, 2,7 cm diameter");
    expect(read.clinicalNotes).toBe(
      "Enlarged lymph node, 2,7 cm diameter\nA. Left clavicular\nB. Right clavicular"
    );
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
