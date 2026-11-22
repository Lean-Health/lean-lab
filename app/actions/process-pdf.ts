"use server";

import { pdfPlainText } from "@/lib/pdf-text";
import { readRequestFields, type RequestFields } from "@/lib/request-form";

export interface ExtractedData extends RequestFields {
  department: string | null;
  rawText: string;
}

export async function extractDataFromPdf(formData: FormData): Promise<ExtractedData> {
  const file = formData.get("file");
  if (!(file instanceof File)) {
    return { patientName: null, dob: null, doctorName: null, specimenType: null, clinicalNotes: null, department: null, rawText: "" };
  }
  const buffer = Buffer.from(await file.arrayBuffer());
  const rawText = await pdfPlainText(buffer);
  return { ...readRequestFields(rawText), department: null, rawText };
}
