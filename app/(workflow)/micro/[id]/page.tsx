import { supabase } from "@/lib/supabase";
import { MicroClient, type MicroCaseData } from "./micro-client";

export default async function MicroWorkspacePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  let rawCase: Record<string, unknown> | null = null;
  let error: { message: string } | null = null;

  const { data: fullData, error: fullError } = await supabase
    .from("cases")
    .select("*, specimens(*, blocks(*, slides(*)))")
    .eq("id", id)
    .single();

  if (fullError) {
    console.error("Micro workspace fetch error:", JSON.stringify(fullError, null, 2));
    error = fullError;
    const { data: fallbackData, error: fallbackError } = await supabase
      .from("cases")
      .select("*, specimens(*, blocks(*))")
      .eq("id", id)
      .single();
    if (!fallbackError && fallbackData) {
      rawCase = fallbackData as Record<string, unknown>;
      rawCase.specimens = (rawCase.specimens as Array<{ blocks?: Array<{ slides?: unknown[] }> }> ?? []).map(
        (s) => ({ ...s, blocks: (s.blocks ?? []).map((b) => ({ ...b, slides: [] })) })
      );
    }
  } else {
    rawCase = fullData as Record<string, unknown>;
  }

  if (error && !rawCase) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <div className="max-w-md rounded-2xl border border-amber-500/30 bg-amber-950/20 p-6 text-amber-300">
          <p className="font-medium">Error loading specific components</p>
          <p className="mt-2 text-sm text-amber-200/80">{error.message}</p>
        </div>
      </div>
    );
  }

  if (!rawCase) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <div className="max-w-md rounded-2xl border border-zinc-600 bg-zinc-900/50 p-6 text-zinc-300">
          <p className="font-medium">Case {id} not found.</p>
        </div>
      </div>
    );
  }

  const caseData: MicroCaseData = {
    id: String(rawCase.id ?? ""),
    patient_name: String(rawCase.patient_name ?? ""),
    clinical_info: (rawCase.clinical_info as string | null) ?? null,
    specimens: (Array.isArray(rawCase.specimens) ? rawCase.specimens : []).map(
      (s: { id?: string; label?: string; description?: string; blocks?: unknown[] }) => ({
        id: String(s.id ?? ""),
        label: String(s.label ?? ""),
        blocks: (Array.isArray(s.blocks) ? (s.blocks as { id?: string; label?: string; specimen_id?: string; slides?: unknown[] }[]) : []).map((b) => ({
          id: String(b.id ?? ""),
          label: String(b.label ?? ""),
          specimen_id: String(b.specimen_id ?? ""),
          slides: (Array.isArray(b.slides) ? b.slides : []) as { id: string; block_id: string; stain_type: string; label?: string | null; status: string }[],
        })),
      })
    ) as MicroCaseData["specimens"],
  };

  return (
    <div className="h-full min-h-0 overflow-hidden">
      <MicroClient caseData={caseData} caseId={id} />
    </div>
  );
}
