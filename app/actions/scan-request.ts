"use server";

import { GoogleGenerativeAI } from "@google/generative-ai";

export interface ScannedMedicalData {
  patient_name: string | null;
  dob: string | null;
  fiscal_code: string | null;
  doctor_name: string | null;
  clinical_notes: string | null;
  specimen_type: string | null;
}

const EXTRACTION_PROMPT = `You are a data extraction assistant for a pathology lab. Analyze this medical request image/PDF.

CRITICAL: Your response MUST be a valid JSON object only. No markdown, no code fences, no explanation, no extra text before or after. Output strict JSON that can be parsed by JSON.parse().

Extract these exact keys:
{
  "patient_name": "Full Name and Surname",
  "dob": "YYYY-MM-DD",
  "fiscal_code": "Codice Fiscale if present or null",
  "doctor_name": "Referring doctor name or null",
  "clinical_notes": "Any clinical question or diagnosis written by hand or typed, or null",
  "specimen_type": "Organ/tissue type e.g. Skin, Colon, Liver, or null"
}

Rules:
- dob must be YYYY-MM-DD format. If you see DD/MM/YYYY, convert it.
- Extract handwritten and typed text.
- Use null for missing fields.
- Output ONLY the raw JSON object.`;

export async function scanMedicalRequest(
  formData: FormData
): Promise<ScannedMedicalData> {
  console.log("API Key present:", !!process.env.GOOGLE_GENERATIVE_AI_API_KEY);

  const file = formData.get("file") as File | null;
  if (!file || !(file instanceof File)) {
    return {
      patient_name: null,
      dob: null,
      fiscal_code: null,
      doctor_name: null,
      clinical_notes: null,
      specimen_type: null,
    };
  }

  const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  if (!apiKey) {
    console.error("GOOGLE_GENERATIVE_AI_API_KEY is not set");
    throw new Error("Google AI API key not configured.");
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const base64 = buffer.toString("base64");
  const mimeType =
    file.type ||
    (file.name.toLowerCase().endsWith(".pdf")
      ? "application/pdf"
      : "image/jpeg");

  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({
    model: "gemini-2.5-flash",
    generationConfig: {
      responseMimeType: "application/json",
      temperature: 0.1,
    },
  });

  let text: string;
  try {
    const result = await model.generateContent([
      { text: EXTRACTION_PROMPT },
      {
        inlineData: {
          mimeType,
          data: base64,
        },
      },
    ]);
    text = result.response.text();
  } catch (err) {
    console.error("Gemini API error:", err);
    const msg = err instanceof Error ? err.message : String(err);
    const isQuota =
      msg.includes("429") ||
      msg.toLowerCase().includes("quota") ||
      msg.toLowerCase().includes("resource exhausted");
    if (isQuota) {
      const quotaError = new Error("AI_QUOTA_EXCEEDED");
      (quotaError as Error & { code?: number }).code = 429;
      throw quotaError;
    }
    throw err;
  }

  if (!text) {
    throw new Error("API returned empty response.");
  }

  try {
    const parsed = JSON.parse(text.trim()) as ScannedMedicalData;
    return {
      patient_name: parsed.patient_name ?? null,
      dob: parsed.dob ?? null,
      fiscal_code: parsed.fiscal_code ?? null,
      doctor_name: parsed.doctor_name ?? null,
      clinical_notes: parsed.clinical_notes ?? null,
      specimen_type: parsed.specimen_type ?? null,
    };
  } catch {
    throw new Error("API returned invalid JSON.");
  }
}
