import { supabase } from "@/lib/supabase";
import { DiagnosisClient } from "./diagnosis-client";

export default async function DiagnosisPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const { data: rawCase, error } = await supabase
    .from("cases")
    .select("*, blocks(*, slides(*))")
    .eq("id", id)
    .single();

  const caseData = rawCase
    ? {
        ...rawCase,
        specimen_type: rawCase.specimen_type ?? null,
        blocks: (rawCase.blocks ?? []).map(
          (b: { slides?: Array<Record<string, unknown>> }) => ({
            ...b,
            slides: (b.slides ?? []).map((s: Record<string, unknown>) => ({
              ...s,
              image_url: s.digital_image_url ?? s.image_url ?? null,
              qr_code: s.qr_code_string ?? s.qr_code ?? null,
            })),
          })
        ),
      }
    : null;

  if (error) {
    console.error("Supabase error (stringified):", JSON.stringify(error, null, 2));
    console.error("error.message:", error.message);
    console.error("error.details:", error.details);
    console.error("error.hint:", error.hint);
    const isConnectionError =
      error.message?.toLowerCase().includes("fetch") ||
      error.message?.toLowerCase().includes("network") ||
      error.message?.toLowerCase().includes("connection");
    return (
      <div className="flex h-full items-center justify-center p-6">
        <div className="max-w-md rounded-lg border border-destructive/50 bg-destructive/10 p-4 text-destructive">
          <strong>Error:</strong> {error.message}
          {isConnectionError && (
            <ul className="mt-3 list-inside list-disc text-sm">
              <li>Verifica che NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY siano in .env.local</li>
              <li>Controlla che il progetto Supabase non sia in pausa (Dashboard → Project Settings)</li>
              <li>Verifica la connessione internet</li>
            </ul>
          )}
        </div>
      </div>
    );
  }

  if (!caseData) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <div className="max-w-md rounded-lg border border-zinc-300 bg-zinc-50 p-4 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
          <p className="font-medium">Case {id} not found.</p>
          <p className="mt-2 text-sm">
            If the case exists in Supabase, Row Level Security (RLS) may be blocking reads. Run the policies in{" "}
            <code className="rounded bg-zinc-200 px-1 dark:bg-zinc-800">lib/supabase-rls-policies.sql</code>{" "}
            in the Supabase SQL Editor.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full min-h-0 overflow-hidden">
      <DiagnosisClient caseData={caseData} caseId={id} />
    </div>
  );
}
