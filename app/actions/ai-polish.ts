"use server";

import OpenAI from "openai";
import { geminiApiKey } from "@/core/ai/gemini-secret";
import { requireAiDemo } from "@/core/ai/demo-access";
import { assertAiHost, isAiEnabled } from "@/core/ai/provider";

export async function polishTextAction(text: string) {
  if (!isAiEnabled()) return text;
  await requireAiDemo();

  assertAiHost("api.openai.com");
  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    console.error("OPENAI_API_KEY is not configured.");
    return text;
  }

  const openai = new OpenAI({
    apiKey: apiKey,
  });

  if (!text || text.trim().length < 3) return text;

  const systemPrompt = `Sei un correttore bozze medico rigoroso. Il tuo unico scopo è migliorare la forma grammaticale e lessicale.

REGOLE OBBLIGATORIE (Zero-Hallucination):

1. NON aggiungere MAI informazioni non presenti nel testo originale. Nemmeno se sembrano ovvie.

2. Se mancano le misure, NON inventarle. Se mancano i margini, NON citarli.

3. Trasforma termini colloquiali in medici (es. "buco" -> "cavità", "rosso" -> "iperemico"), ma non alterare il significato clinico.

4. Output SOLO il testo riscritto. Nessun preambolo.

ESEMPI:

Input: "nevo atipico"
Output CORRETTO: "Nevo con caratteri di atipia."
Output VIETATO: "Nevo con caratteri di atipia, margini indenni." (margini inventati - NON fare mai così)`;

  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: text },
      ],
      temperature: 0,
      top_p: 0.1,
    });

    const polishedText = completion.choices[0].message.content;
    return polishedText || text;
  } catch (error) {
    console.error("OpenAI polish error:", error);
    return text;
  }
}

async function refineWithOpenAI(text: string): Promise<string> {
  assertAiHost("api.openai.com");
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    console.error("OPENAI_API_KEY not configured for macro refine fallback.");
    return text;
  }
  const openai = new OpenAI({ apiKey });
  const completion = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      {
        role: "system",
        content:
          "Detect the language of the provided text. Refine it as a professional pathologist in that SAME language. Fix medical terms and flow. Return only the refined text.",
      },
      { role: "user", content: text },
    ],
    temperature: 0.2,
  });
  return completion.choices[0]?.message?.content?.trim() || text;
}

export async function refineMacroDescriptionAction(text: string) {
  if (!isAiEnabled()) return text;
  if (!text || text.trim().length < 3) return text;
  await requireAiDemo();

  const googleKey = geminiApiKey();
  const prompt = `Detect the language of the provided text. Refine it as a professional pathologist in that SAME language. Fix medical terms and flow. Return only the refined text.

Text to refine:

${text}`;

  if (googleKey) {
    try {
      assertAiHost("generativelanguage.googleapis.com");
      const { GoogleGenerativeAI } = await import("@google/generative-ai");
      const { GEMINI_SCAN_MODELS, isRetryableGeminiError } = await import("@/core/domain/demo-flow");
      const genAI = new GoogleGenerativeAI(googleKey);
      let lastError: unknown;
      for (const modelName of GEMINI_SCAN_MODELS) {
        try {
          const model = genAI.getGenerativeModel({
            model: modelName,
            generationConfig: { temperature: 0.2 },
          });
          const result = await model.generateContent(prompt);
          const refined = result.response.text()?.trim();
          if (refined) return refined;
        } catch (error) {
          lastError = error;
          const message = error instanceof Error ? error.message : String(error);
          if (!isRetryableGeminiError(message)) throw error;
        }
      }
      if (lastError) throw lastError;
    } catch (error) {
      console.error("Macro refine Gemini error; falling back to OpenAI:", error);
    }
  }

  try {
    return await refineWithOpenAI(text);
  } catch (error) {
    console.error("Macro refine OpenAI error:", error);
    return text;
  }
}
