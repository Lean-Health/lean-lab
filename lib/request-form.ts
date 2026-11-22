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
  if (head.length <= 3 && boundary && !/[\s:.\-–—]/.test(boundary)) return null;
  let foldedCount = 0;
  let index = 0;
  while (index < line.length && foldedCount < head.length) {
    foldedCount += Math.max(fold(line[index] ?? "").length, 1);
    index += 1;
  }
  const rest = line.slice(index).replace(/^[\s:.\-–—]+/, "").trim();
  return rest || null;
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
  return found;
}

export function requestHasFields(fields: RequestFields): boolean {
  return Object.values(fields).some((value) => Boolean(value));
}
