/**
 * Synthetic-data smoke test for AI_PROVIDER=cloud_demo.
 * Does not print secrets or patient data.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function loadEnvLocal() {
  const path = resolve(process.cwd(), ".env.local");
  const text = readFileSync(path, "utf8");
  for (const line of text.split("\n")) {
    const m = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
    if (!m) continue;
    const key = m[1];
    let val = m[2] ?? "";
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = val;
  }
}

loadEnvLocal();

const provider = (process.env.AI_PROVIDER ?? "none").trim().toLowerCase();
console.log("AI_PROVIDER=", provider);
if (provider !== "cloud_demo") {
  console.error("FAIL: expected AI_PROVIDER=cloud_demo");
  process.exit(1);
}
if (!process.env.OPENAI_API_KEY) {
  console.error("FAIL: OPENAI_API_KEY missing");
  process.exit(1);
}

const syntheticPolish = "nevo atipico";
const syntheticMacro = "cute rossa con buco di 2 cm";

async function testOpenAIPolish() {
  const OpenAI = (await import("openai")).default;
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const completion = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      {
        role: "system",
        content:
          "Sei un correttore bozze medico. Output SOLO il testo riscritto.",
      },
      { role: "user", content: syntheticPolish },
    ],
    temperature: 0,
  });
  const out = completion.choices[0]?.message?.content?.trim() ?? "";
  if (out.length < 3) throw new Error("OpenAI polish empty");
  console.log("OK diagnosis polish length=", out.length);
}

async function testOpenAIRefine() {
  const OpenAI = (await import("openai")).default;
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const completion = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      {
        role: "system",
        content:
          "Detect language. Refine as pathologist in same language. Return only refined text.",
      },
      { role: "user", content: syntheticMacro },
    ],
    temperature: 0.2,
  });
  const out = completion.choices[0]?.message?.content?.trim() ?? "";
  if (out.length < 3) throw new Error("OpenAI refine empty");
  console.log("OK macro refine (OpenAI fallback) length=", out.length);
}

async function testOpenAIScan() {
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
    "base64"
  );
  const OpenAI = (await import("openai")).default;
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const completion = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    temperature: 0.1,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content:
          'Return JSON only with keys patient_name,dob,fiscal_code,doctor_name,clinical_notes,specimen_type (nulls OK).',
      },
      {
        role: "user",
        content: [
          {
            type: "image_url",
            image_url: {
              url: `data:image/png;base64,${png.toString("base64")}`,
            },
          },
        ],
      },
    ],
  });
  const text = completion.choices[0]?.message?.content?.trim() ?? "";
  JSON.parse(text);
  console.log("OK scan-request (OpenAI vision) JSON parse");
}

try {
  await testOpenAIPolish();
  await testOpenAIRefine();
  await testOpenAIScan();
  console.log("ALL_AI_SMOKE_OK");
} catch (err) {
  console.error("FAIL:", err instanceof Error ? err.message : String(err));
  process.exit(1);
}
