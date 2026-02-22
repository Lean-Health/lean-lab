"use server";

import { PDFParse } from "pdf-parse";

export interface ExtractedData {
  patientName: string | null;
  dob: string | null;
  doctorName: string | null;
  department: string | null;
  rawText: string;
}

function parseExtractedData(rawText: string): Omit<ExtractedData, "rawText"> {
  const text = rawText || "";
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

  let patientName: string | null = null;
  let nome: string | null = null;
  let cognome: string | null = null;
  let dob: string | null = null;
  let doctorName: string | null = null;
  let department: string | null = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lower = line.toLowerCase();

    const pazienteMatch = line.match(/Paziente\s*:\s*(.+)/i);
    if (pazienteMatch?.[1]) patientName = pazienteMatch[1].trim();

    const nomeMatch = line.match(/Nome\s*:\s*(.+)/i);
    if (nomeMatch?.[1]) nome = nomeMatch[1].trim();

    const cognomeMatch = line.match(/Cognome\s*:\s*(.+)/i);
    if (cognomeMatch?.[1]) cognome = cognomeMatch[1].trim();

    if (
      lower.includes("nato il") ||
      lower.includes("data di nascita") ||
      lower.includes("data nascita")
    ) {
      const match = line.match(
        /(?:Nato il|Data di nascita|Data nascita)\s*[:\s]*(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4})/i
      );
      if (match?.[1]) dob = normalizeDate(match[1]);
    }

    const dateMatch = line.match(/(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{2,4})/);
    if (
      dateMatch &&
      !dob &&
      (lower.includes("nascita") || lower.includes("dob") || i < 5)
    ) {
      dob = normalizeDate(dateMatch[0]);
    }

    if (
      lower.includes("medico:") ||
      lower.includes("dott.") ||
      lower.includes("dr.")
    ) {
      const match = line.match(/(?:Medico|Dott\.?|Dr\.?)\s*[:\s]*(.+)/i);
      if (match?.[1]) doctorName = match[1].trim();
    }

    if (
      lower.includes("reparto:") ||
      lower.includes("dipartimento:") ||
      lower.includes("dept")
    ) {
      const match = line.match(/(?:Reparto|Dipartimento|Dept)\s*:\s*(.+)/i);
      if (match?.[1]) department = match[1].trim();
    }
  }

  if (!patientName && (nome || cognome)) {
    patientName = [nome, cognome].filter(Boolean).join(" ");
  }

  if (!patientName) {
    const fullNameMatch = text.match(
      /(?:Paziente|Patient|Nome completo)\s*[:\s]*([A-Za-zÀ-ÿ\s]+?)(?:\n|$)/i
    );
    if (fullNameMatch?.[1]) patientName = fullNameMatch[1].trim();
  }

  return { patientName, dob, doctorName, department };
}

function normalizeDate(s: string): string {
  const m = s.match(/(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{2,4})/);
  if (!m) return s;
  const [, d, mo, y] = m;
  const year = y.length === 2 ? (parseInt(y, 10) > 50 ? `19${y}` : `20${y}`) : y;
  return `${year}-${mo.padStart(2, "0")}-${d.padStart(2, "0")}`;
}

export async function extractDataFromPdf(
  formData: FormData
): Promise<ExtractedData> {
  const file = formData.get("file") as File | null;
  if (!file || !(file instanceof File)) {
    return {
      patientName: null,
      dob: null,
      doctorName: null,
      department: null,
      rawText: "",
    };
  }

  const buffer = Buffer.from(await file.arrayBuffer());

  const parser = new PDFParse({ data: buffer });
  const result = await parser.getText();
  await parser.destroy();

  const rawText = result?.text ?? "";
  const parsed = parseExtractedData(rawText);

  return {
    ...parsed,
    rawText,
  };
}
