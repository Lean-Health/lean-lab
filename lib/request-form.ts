export interface RequestFields {
  patientName: string | null;
  dob: string | null;
  doctorName: string | null;
  specimenType: string | null;
  clinicalNotes: string | null;
}

const EMPTY: RequestFields = {
  patientName: null,
  dob: null,
  doctorName: null,
  specimenType: null,
  clinicalNotes: null,
};

const FIELDS: { key: keyof RequestFields; labels: string[] }[] = [
  { key: "patientName", labels: ["patient name", "nom du patient", "nom et prenom", "nom et prénom", "patientin", "name des patienten", "paziente", "patient"] },
  { key: "dob", labels: ["date of birth", "date de naissance", "geburtsdatum", "data di nascita", "nato il", "dob", "né(e) le", "nee le"] },
  { key: "doctorName", labels: ["referring physician", "referring doctor", "médecin prescripteur", "medecin prescripteur", "prescriber", "médecin", "medecin", "arzt", "medico", "dr.", "dr"] },
  { key: "specimenType", labels: ["specimen type", "nature du prélèvement", "nature du prelevement", "prélèvement", "prelevement", "specimen", "material", "campione"] },
  { key: "clinicalNotes", labels: ["clinical notes", "clinical information", "renseignements cliniques", "indication clinique", "klinische angaben", "quesito clinico", "clinical", "indication"] },
];

function fold(value: string): string {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

function dayFirst(value: string): string | null {
  const iso = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) return value;
  const parts = value.match(/(\d{1,2})[/. -](\d{1,2})[/. -](\d{2,4})/);
  if (!parts) return null;
  const day = parts[1].padStart(2, "0");
  const month = parts[2].padStart(2, "0");
  const year = parts[3].length === 2 ? (Number(parts[3]) > 50 ? `19${parts[3]}` : `20${parts[3]}`) : parts[3];
  return `${year}-${month}-${day}`;
}

function afterLabel(line: string, label: string): string | null {
  const foldedLine = fold(line);
  const head = fold(label);
  if (!foldedLine.startsWith(head)) return null;
  const boundary = foldedLine.slice(head.length, head.length + 1);
  if (boundary && !/[\s:.\-–—/]/.test(boundary)) return null;
  let foldedCount = 0;
  let index = 0;
  while (index < line.length && foldedCount < head.length) {
    foldedCount += Math.max(fold(line[index] ?? "").length, 1);
    index += 1;
  }
  const rest = line.slice(index).replace(/^[\s:.\-–—]+/, "").trim();
  if (!rest || isHeadingRemainder(rest)) return null;
  return rest;
}

function isHeadingRemainder(rest: string): boolean {
  const folded = fold(rest);
  return /lokalisation|fragestellung|anamnese|klinische/.test(folded);
}

function titleWord(value: string): string {
  return value
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

function personLine(line: string): string | null {
  const match = line.match(/^([A-ZÀ-Ý'’-]+),\s+([A-ZÀ-Ý'’-]+(?:\s+[A-ZÀ-Ý'’-]+)*)$/);
  if (!match) return null;
  return `${titleWord(match[2])} ${titleWord(match[1])}`;
}

function dateLine(line: string): string | null {
  if (!/^\d{1,2}[./-]\d{1,2}[./-]\d{2,4}$/.test(line)) return null;
  return dayFirst(line);
}

function isFooter(line: string): boolean {
  const folded = fold(line);
  return (
    folded.startsWith("version ") ||
    folded.startsWith("-- ") ||
    folded.includes("www.") ||
    folded.includes("@") ||
    folded.includes("telefon") ||
    folded.includes("telefax") ||
    folded.includes("testformular")
  );
}

function clinicalBlock(lines: string[]): string | null {
  const start = lines.findIndex((line) =>
    /klinische fragestellung|anamnese|quesito clinico|renseignements cliniques|clinical notes|clinical information/.test(fold(line))
  );
  if (start < 0) return null;
  const body: string[] = [];
  for (const line of lines.slice(start + 1)) {
    if (isFooter(line)) break;
    body.push(line);
  }
  return body.length > 0 ? body.join("\n") : null;
}

export function readRequestFields(rawText: string): RequestFields {
  const lines = rawText
    .replace(/\u0000/g, "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const found: RequestFields = { ...EMPTY };
  for (const line of lines) {
    for (const field of FIELDS) {
      if (found[field.key]) continue;
      for (const label of field.labels) {
        const rest = afterLabel(line, label);
        if (!rest) continue;
        found[field.key] = field.key === "dob" ? dayFirst(rest) ?? rest : rest;
        break;
      }
    }
  }
  if (!found.patientName) {
    found.patientName = lines.map(personLine).find((value): value is string => Boolean(value)) ?? null;
  }
  if (!found.dob) {
    found.dob = lines.map(dateLine).find((value): value is string => Boolean(value)) ?? null;
  }
  if (!found.clinicalNotes) found.clinicalNotes = clinicalBlock(lines);
  if (!found.specimenType && found.clinicalNotes) {
    found.specimenType = found.clinicalNotes.split("\n")[0] ?? null;
  }
  return found;
}

export function listedName(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? "";
  if (!trimmed) return null;
  const match = trimmed.match(/^([^,]+),\s+(.+)$/);
  if (!match) return trimmed;
  return `${titleWord(match[2])} ${titleWord(match[1])}`;
}

export function fieldsFromVision(input: {
  patient_name?: string | null;
  dob?: string | null;
  doctor_name?: string | null;
  clinical_notes?: string | null;
  specimen_type?: string | null;
}): RequestFields {
  const dob = input.dob?.trim() || null;
  return {
    patientName: listedName(input.patient_name),
    dob: dob ? dayFirst(dob) ?? dob : null,
    doctorName: input.doctor_name?.trim() || null,
    specimenType: input.specimen_type?.trim() || null,
    clinicalNotes: input.clinical_notes?.trim() || null,
  };
}

export function requestHasFields(fields: RequestFields): boolean {
  return Boolean(
    fields.patientName || fields.dob || fields.doctorName || fields.specimenType || fields.clinicalNotes
  );
}
