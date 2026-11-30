"use server";

import { fillRequestFromImage } from "@/app/actions/scan-request";
import { pdfPlainText } from "@/lib/pdf-text";
import { readRequestFields, requestHasFields, type RequestFields } from "@/lib/request-form";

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
  let fields = readRequestFields(rawText);
  if (!requestHasFields(fields)) {
    const mimeType = file.type || "application/pdf";
    const seen = await fillRequestFromImage(buffer, mimeType);
    if (seen && requestHasFields(seen)) fields = seen;
  }
  return { ...fields, department: null, rawText };
}
