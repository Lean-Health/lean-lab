export interface ReportSection {
  title: string;
  body: string;
}

export interface ReportSignature {
  role: string;
  name: string;
  at: string;
}

export interface ReportDocument {
  title: string;
  identity: string[];
  sections: ReportSection[];
  signer: string;
  signedAt: string;
  signatures: ReportSignature[];
  footer: string;
}

function filled(value: string | null | undefined): string {
  const trimmed = value?.trim();
  return trimmed ? trimmed : "—";
}

export function buildReportDocument(input: {
  patientName: string;
  dob: string;
  caseId: string;
  received: string;
  department?: string | null;
  specimenType?: string | null;
  specimens: string[];
  clinical?: string | null;
  macro?: string | null;
  microscopy?: string | null;
  immuno?: string | null;
  molecular?: string | null;
  diagnosis?: string | null;
  signer: string;
  signedAt: string;
  signatures?: ReportSignature[];
}): ReportDocument {
  const signatures = input.signatures?.filter((item) => item.name.trim()) ?? [];
  return {
    title: "Lean Lab histology report",
    identity: [
      `Patient: ${input.patientName}`,
      `Date of birth: ${input.dob}`,
      `Case: ${input.caseId}`,
      `Received: ${input.received}`,
      `Sender: ${filled(input.department)}`,
      `Specimen type: ${filled(input.specimenType)}`,
    ],
    sections: [
      {
        title: "Specimens",
        body: input.specimens.length > 0 ? input.specimens.join("\n") : "—",
      },
      { title: "Clinical information", body: filled(input.clinical) },
      { title: "Macroscopy", body: filled(input.macro) },
      { title: "Microscopy", body: filled(input.microscopy) },
      { title: "Immunohistochemistry", body: filled(input.immuno) },
      { title: "Molecular", body: filled(input.molecular) },
      { title: "Conclusion", body: filled(input.diagnosis) },
    ],
    signer: input.signer,
    signedAt: input.signedAt,
    signatures: signatures.length > 0 ? signatures : [{ role: "Pathologist", name: input.signer, at: input.signedAt }],
    footer: "Demonstration report",
  };
}
