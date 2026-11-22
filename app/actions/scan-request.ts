"use server";

import OpenAI from "openai";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { geminiApiKey } from "@/core/ai/gemini-secret";
import { assertAiHost, isAiEnabled } from "@/core/ai/provider";
import { aiDemoUnlocked } from "@/core/ai/demo-access";
import { chooseScanRoute, GEMINI_SCAN_MODELS, isRetryableGeminiError } from "@/core/domain/demo-flow";
import { readSyntheticRequest } from "@/lib/demo-forms";

export interface ScannedMedicalData {
  patient_name: string | null;
  dob: string | null;
  fiscal_code: string | null;
  doctor_name: string | null;
  clinical_notes: string | null;
  specimen_type: string | null;
  ai_locked?: boolean;
}

const EMPTY_SCAN: ScannedMedicalData = {
  patient_name: null,
  dob: null,
  fiscal_code: null,
  doctor_name: null,
  clinical_notes: null,
  specimen_type: null,
};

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

function parseScannedJson(text: string): ScannedMedicalData {
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  const parsed = JSON.parse(cleaned) as ScannedMedicalData;
  return {
    patient_name: parsed.patient_name ?? null,
    dob: parsed.dob ?? null,
    fiscal_code: parsed.fiscal_code ?? null,
    doctor_name: parsed.doctor_name ?? null,
    clinical_notes: parsed.clinical_notes ?? null,
    specimen_type: parsed.specimen_type ?? null,
  };
}

async function scanWithGemini(
  base64: string,
  mimeType: string
): Promise<string> {
  const apiKey = geminiApiKey();
  if (!apiKey) throw new Error("Gemini API key is not set");
  assertAiHost("generativelanguage.googleapis.com");

  const genAI = new GoogleGenerativeAI(apiKey);
  let lastError: unknown;

  for (const modelName of GEMINI_SCAN_MODELS) {
    try {
      const model = genAI.getGenerativeModel({
        model: modelName,
        generationConfig: {
          responseMimeType: "application/json",
          temperature: 0.1,
        },
      });
      const result = await model.generateContent([
        { text: EXTRACTION_PROMPT },
        {
          inlineData: {
            mimeType,
            data: base64,
          },
        },
      ]);
      const text = result.response.text();
      if (text.trim()) return text;
    } catch (error) {
      lastError = error;
      const message = error instanceof Error ? error.message : String(error);
      if (!isRetryableGeminiError(message)) throw error;
    }
  }

  throw lastError instanceof Error ? lastError : new Error("Gemini scan failed");
}

async function scanWithOpenAI(
  base64: string,
  mimeType: string
): Promise<string> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("OPENAI_API_KEY is not set");
  assertAiHost("api.openai.com");

  // PDF vision via data URL is unreliable on OpenAI; images are supported.
  if (mimeType === "application/pdf") {
    throw new Error(
      "PDF scan requires Gemini; OpenAI fallback supports images only."
    );
  }

  const openai = new OpenAI({ apiKey });
  const completion = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    temperature: 0.1,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: EXTRACTION_PROMPT },
      {
        role: "user",
        content: [
          {
            type: "image_url",
            image_url: { url: `data:${mimeType};base64,${base64}` },
          },
        ],
      },
    ],
  });
  return completion.choices[0]?.message?.content ?? "";
}

function pdfLiteralText(buffer: Buffer): string {
  const raw = buffer.toString("latin1");
  const lines: string[] = [];
  const pattern = /\((?:\\[()\\]|[^\\)])*\)\s*Tj/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(raw))) {
    const inner = match[0].slice(1, match[0].lastIndexOf(")"));
    lines.push(inner.replace(/\\([()\\])/g, "$1"));
  }
  return lines.join("\n");
}

async function pdfPlainText(buffer: Buffer): Promise<string> {
  const literals = pdfLiteralText(buffer);
  try {
    const loaded = await import("pdf-parse");
    const Parser = "PDFParse" in loaded ? loaded.PDFParse : null;
    if (!Parser) return literals;
    const parser = new Parser({ data: buffer });
    const result = await parser.getText();
    const parsed = typeof result?.text === "string" ? result.text : "";
    return parsed.trim() ? parsed : literals;
  } catch {
    return literals;
  }
}

export async function scanMedicalRequest(
  formData: FormData
): Promise<ScannedMedicalData> {
  const file = formData.get("file") as File | null;
  if (!file || !(file instanceof File)) {
    return EMPTY_SCAN;
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const base64 = buffer.toString("base64");
  const mimeType =
    file.type ||
    (file.name.toLowerCase().endsWith(".pdf")
      ? "application/pdf"
      : "image/jpeg");

  const plain = mimeType === "application/pdf" ? await pdfPlainText(buffer) : buffer.toString("utf8");
  const known = readSyntheticRequest(plain);
  if (known) return known;
  if (!isAiEnabled()) return EMPTY_SCAN;
  if (!(await aiDemoUnlocked())) return { ...EMPTY_SCAN, ai_locked: true };

  let text: string | undefined;
  let lastError: unknown;

  const route = chooseScanRoute({
    hasOpenAi: Boolean(process.env.OPENAI_API_KEY),
    hasGemini: Boolean(geminiApiKey()),
    mimeType,
  });

  if (route === "gemini") {
    try {
      text = await scanWithGemini(base64, mimeType);
    } catch (err) {
      console.error("Gemini scan error:", err);
      lastError = err;
    }
  }

  if (!text && process.env.OPENAI_API_KEY && mimeType !== "application/pdf") {
    try {
      text = await scanWithOpenAI(base64, mimeType);
    } catch (err) {
      console.error("OpenAI scan error:", err);
      lastError = err;
    }
  }

  if (!text) {
    const msg = lastError instanceof Error ? lastError.message : String(lastError ?? "");
    const isQuota =
      msg.includes("429") ||
      msg.includes("402") ||
      msg.toLowerCase().includes("quota") ||
      msg.toLowerCase().includes("resource exhausted") ||
      msg.toLowerCase().includes("prepayment");
    if (isQuota) {
      const quotaError = new Error("AI_QUOTA_EXCEEDED");
      (quotaError as Error & { code?: number }).code = 429;
      throw quotaError;
    }
    throw lastError instanceof Error
      ? lastError
      : new Error("API returned empty response.");
  }

  try {
    return parseScannedJson(text);
  } catch {
    throw new Error("API returned invalid JSON.");
  }
}
