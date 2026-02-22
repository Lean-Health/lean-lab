import { NextResponse } from "next/server";

const MODELS_URL = "https://generativelanguage.googleapis.com/v1beta/models";

export async function GET() {
  const apiKey =
    process.env.GEMINI_API_KEY ?? process.env.GOOGLE_GENERATIVE_AI_API_KEY;

  if (!apiKey) {
    return NextResponse.json(
      { error: "API key not configured. Set GEMINI_API_KEY or GOOGLE_GENERATIVE_AI_API_KEY." },
      { status: 500 }
    );
  }

  try {
    const res = await fetch(`${MODELS_URL}?key=${apiKey}`);
    const data = await res.json();

    if (!res.ok) {
      return NextResponse.json(
        { error: data.error?.message ?? "Failed to fetch models", raw: data },
        { status: res.status }
      );
    }

    return NextResponse.json(data);
  } catch (err) {
    console.error("test-models fetch error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Fetch failed" },
      { status: 500 }
    );
  }
}
