"use client";

import { useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Inter } from "next/font/google";
import { Database, Loader2 } from "lucide-react";
import { DEMO_CASES } from "@/lib/demo-dataset";
import { DEMO_REQUEST_FORMS, demoRequestUrl } from "@/lib/demo-forms";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

const DAY_MS = 24 * 60 * 60 * 1000;

async function activePathologistNames(): Promise<string[]> {
  const { data } = await supabase
    .from("pathologists")
    .select("name")
    .eq("is_active", true)
    .order("name");
  if (data?.length) return (data as { name: string }[]).map((p) => p.name);
  const fallback = await supabase.from("doctors").select("name").order("name");
  return (fallback.data as { name: string }[] | null)?.map((d) => d.name) ?? [];
}

export default function SeedPage() {
  const [pdfUrl, setPdfUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSeed = useCallback(async () => {
    setLoading(true);
    setError(null);
    setSuccess(false);

    try {
      setProgress("Fetching pathologists...");
      const names = await activePathologistNames();
      const now = Date.now();
      const pdf = pdfUrl.trim() || null;
      const ids = DEMO_CASES.map((c) => c.id);

      setProgress(`Writing ${DEMO_CASES.length} cases...`);
      const { error: caseErr } = await supabase.from("cases").upsert(
        DEMO_CASES.map((c) => {
          const receivedAt = new Date(now - c.daysAgo * DAY_MS - 2 * 60 * 60 * 1000);
          return {
            id: c.id,
            patient_name: c.patientName,
            dob: c.dob,
            status: c.status,
            billing_status: c.billingStatus,
            specimen_type: c.specimenType,
            specimen_count: c.specimens.length,
            origin_department: c.department,
            is_urgent: c.urgent,
            priority: c.urgent ? "urgent" : "routine",
            assigned_pathologist:
              c.pathologist !== null && names.length > 0
                ? names[c.pathologist % names.length]
                : null,
            clinical_info: c.clinicalInfo,
            macroscopic_description: c.macro ?? null,
            immuno_text: c.immuno ?? null,
            molecular_text: null,
            diagnosis_text: c.diagnosis ?? null,
            request_url: pdf ?? demoRequestUrl(c.specimenType),
            created_at: receivedAt.toISOString(),
            date_received: receivedAt.toISOString().slice(0, 10),
          };
        }),
        { onConflict: "id" }
      );
      if (caseErr) throw new Error(`Cases: ${caseErr.message}`);

      setProgress("Writing specimens...");
      const { data: existing, error: specReadErr } = await supabase
        .from("specimens")
        .select("id, case_id, label")
        .in("case_id", ids);
      if (specReadErr) throw new Error(`Specimens: ${specReadErr.message}`);

      const specimenIds = new Map<string, string>();
      for (const s of (existing ?? []) as { id: string; case_id: string; label: string }[]) {
        specimenIds.set(`${s.case_id}:${s.label}`, s.id);
      }
      const missing = DEMO_CASES.flatMap((c) =>
        c.specimens
          .filter((s) => !specimenIds.has(`${c.id}:${s.label}`))
          .map((s) => ({ case_id: c.id, label: s.label, description: s.description }))
      );
      if (missing.length > 0) {
        const { data: created, error: specErr } = await supabase
          .from("specimens")
          .insert(missing)
          .select("id, case_id, label");
        if (specErr) throw new Error(`Specimens: ${specErr.message}`);
        for (const s of (created ?? []) as { id: string; case_id: string; label: string }[]) {
          specimenIds.set(`${s.case_id}:${s.label}`, s.id);
        }
      }

      setProgress("Rebuilding blocks and slides...");
      const allSpecimenIds = [...specimenIds.values()];
      const { error: delErr } = await supabase
        .from("blocks")
        .delete()
        .in("specimen_id", allSpecimenIds);
      if (delErr) throw new Error(`Blocks reset: ${delErr.message}`);

      const blockPayload = DEMO_CASES.flatMap((c) =>
        c.specimens.flatMap((s) =>
          s.blocks.map((b) => ({
            specimen_id: specimenIds.get(`${c.id}:${s.label}`)!,
            label: b.label,
            status: "pending",
          }))
        )
      );
      const { data: blocks, error: blockErr } = await supabase
        .from("blocks")
        .insert(blockPayload)
        .select("id, specimen_id, label");
      if (blockErr) throw new Error(`Blocks: ${blockErr.message}`);

      const blockIds = new Map<string, string>();
      for (const b of (blocks ?? []) as { id: string; specimen_id: string; label: string }[]) {
        blockIds.set(`${b.specimen_id}:${b.label}`, b.id);
      }
      const slidePayload = DEMO_CASES.flatMap((c) =>
        c.specimens.flatMap((s) => {
          const specimenId = specimenIds.get(`${c.id}:${s.label}`)!;
          return s.blocks.flatMap((b) =>
            b.slides.map((sl) => ({
              block_id: blockIds.get(`${specimenId}:${b.label}`)!,
              stain_type: sl.stain,
              label: `${b.label}-${sl.suffix}`,
              status: sl.status,
            }))
          );
        })
      );
      const { error: slideErr } = await supabase.from("slides").insert(slidePayload);
      if (slideErr) throw new Error(`Slides: ${slideErr.message}`);

      setProgress("Done.");
      setSuccess(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [pdfUrl]);

  return (
    <div
      className={cn(
        "flex min-h-full flex-col items-center justify-center bg-zinc-950 p-6",
        inter.variable
      )}
      style={{ fontFamily: "var(--font-inter), sans-serif" }}
    >
      <div className="w-full max-w-lg space-y-6 rounded-2xl border border-zinc-700/80 bg-zinc-900/50 p-8 backdrop-blur-xl">
        <div className="flex items-center gap-2">
          <Database className="size-6 text-zinc-400" />
          <h1 className="text-xl font-bold text-zinc-100">
            Demo Data
          </h1>
        </div>
        <p className="text-sm text-zinc-500">
          Writes {DEMO_CASES.length} synthetic cases covering every step of the workflow.
          Running it again resets those cases to their starting state. Other cases are not touched.
          {process.env.NEXT_PUBLIC_DATA_STORE === "local"
            ? " This copy writes to the local file database on this machine."
            : process.env.NEXT_PUBLIC_DATA_STORE === "document"
              ? " This copy writes to the cloud case store."
              : ""}
        </p>

        <div className="space-y-2 text-sm text-zinc-400">
          <p className="font-medium text-zinc-300">Synthetic request forms</p>
          <ul className="space-y-1">
            {DEMO_REQUEST_FORMS.map((form) => (
              <li key={form.id}>
                <a href={form.href} className="text-blue-300 underline" target="_blank" rel="noreferrer">
                  {form.title}
                </a>
                <span className="text-zinc-500"> — {form.patient}</span>
              </li>
            ))}
          </ul>
          <p>Each demo case is linked to the form that matches its specimen, unless you paste another URL below.</p>
        </div>

        <div className="space-y-2">
          <label
            htmlFor="pdf-url"
            className="block text-sm font-medium text-zinc-400"
          >
            Request form PDF URL (optional, replaces the forms above)
          </label>
          <input
            id="pdf-url"
            type="url"
            value={pdfUrl}
            onChange={(e) => setPdfUrl(e.target.value)}
            placeholder="https://...supabase.co/storage/..."
            className="w-full rounded-xl border border-zinc-600 bg-zinc-800/80 px-4 py-3 text-zinc-200 placeholder:text-zinc-500 focus:border-zinc-500 focus:outline-none focus:ring-2 focus:ring-zinc-500"
          />
        </div>

        <Button
          onClick={handleSeed}
          disabled={loading}
          className="w-full rounded-full bg-blue-600 py-6 font-medium text-white hover:bg-blue-500 disabled:opacity-50"
        >
          {loading ? (
            <>
              <Loader2 className="mr-2 size-5 animate-spin" />
              Writing...
            </>
          ) : (
            "Load or reset demo cases"
          )}
        </Button>

        {progress && (
          <p className="text-center text-sm text-zinc-400">{progress}</p>
        )}

        {error && (
          <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-400">
            {error}
          </div>
        )}

        {success && (
          <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-4 text-sm text-emerald-400">
            {DEMO_CASES.length} demo cases are ready.
          </div>
        )}
      </div>
    </div>
  );
}
