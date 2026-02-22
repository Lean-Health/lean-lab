import Link from "next/link";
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
    .select("*, specimens(*, blocks(*, slides(*)))")
    .eq("id", id)
    .maybeSingle();

  const caseData = rawCase
    ? {
        ...rawCase,
        specimen_type: rawCase.specimen_type ?? null,
        specimens: (rawCase.specimens ?? []).map(
          (spec: {
            blocks?: Array<{
              label?: string;
              slides?: Array<Record<string, unknown>>;
            }>;
          }) => ({
            ...spec,
            blocks: (spec.blocks ?? []).map(
              (b: { label?: string; slides?: Array<Record<string, unknown>> }) => ({
                ...b,
                slides: (b.slides ?? []).map((s: Record<string, unknown>) => ({
                  ...s,
                  image_url: s.digital_image_url ?? s.image_url ?? null,
                  qr_code: s.qr_code_string ?? s.qr_code ?? null,
                  status: s.status ?? "cut",
                  label: s.label ?? null,
                })),
              })
            ),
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
      <div className="flex h-full flex-col items-center justify-center gap-4 p-6">
        <div className="max-w-md rounded-lg border border-zinc-300 bg-zinc-50 p-6 text-center text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
          <p className="font-medium">
            Case not found or not ready for diagnosis.
          </p>
          <p className="mt-2 text-sm">
            Please ensure the Micro stage is completed.
          </p>
        </div>
        <Link
          href="/dashboard"
          className="rounded-full bg-zinc-800 px-5 py-2.5 text-sm font-medium text-zinc-200 hover:bg-zinc-700"
        >
          Back to Dashboard
        </Link>
      </div>
    );
  }

  return (
    <div className="h-full min-h-0 overflow-hidden">
      <DiagnosisClient caseData={caseData} caseId={id} />
    </div>
  );
}
