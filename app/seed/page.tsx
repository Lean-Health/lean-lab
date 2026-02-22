"use client";

import { useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Inter } from "next/font/google";
import { Database, Loader2 } from "lucide-react";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

const FIRST_NAMES = [
  "Mario",
  "Luigi",
  "Anna",
  "Maria",
  "Giuseppe",
  "Rosa",
  "Elena",
  "Paolo",
  "Francesca",
  "Johanna",
  "Giovanni",
  "Andrea",
];

const LAST_NAMES = [
  "Rossi",
  "Bianchi",
  "Verdi",
  "Colombo",
  "Ferrari",
  "Russo",
  "Romano",
  "Gallo",
  "Costa",
  "Fontana",
];

const STATUSES = [
  "registered",
  "macro_done",
  "processing",
  "diagnosis_pending",
  "reported",
  "archived",
] as const;

const SPECIMEN_TYPES = [
  "Skin Biopsy",
  "Gastric Biopsy",
  "Resection",
  "Lymph Node",
];

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]!;
}

function randomDob(): string {
  const year = 1940 + Math.floor(Math.random() * 80);
  const month = String(1 + Math.floor(Math.random() * 12)).padStart(2, "0");
  const day = String(1 + Math.floor(Math.random() * 28)).padStart(2, "0");
  return `${year}-${month}-${day}`;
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
      const { data: pathologists } = await supabase
        .from("pathologists")
        .select("name")
        .eq("is_active", true);

      const fallback = await supabase.from("doctors").select("name");
      const doctors = (pathologists ?? []).length > 0
        ? (pathologists as { name: string }[]).map((p) => p.name)
        : (fallback.data as { name: string }[] | null)?.map((d) => d.name) ?? [];

      const pdf = pdfUrl.trim() || null;
      let inserted = 0;

      for (let i = 1; i <= 100; i++) {
        const caseId = `SEED-2026-${String(i).padStart(4, "0")}`;
        setProgress(`Creating case ${i}/100: ${caseId}`);

        const status = pick([...STATUSES]);
        const patientName = `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`;
        const dob = randomDob();
        const specimenType = pick(SPECIMEN_TYPES);
        const assignedPathologist =
          (status === "diagnosis_pending" || status === "reported") &&
          doctors.length > 0
            ? pick(doctors)
            : null;

        const { error: caseErr } = await supabase.from("cases").insert({
          id: caseId,
          patient_name: patientName,
          status,
          dob,
          specimen_type: specimenType,
          request_url: pdf,
        });

        if (caseErr) {
          setError(`Case ${caseId}: ${caseErr.message}`);
          setLoading(false);
          return;
        }

        const { data: specimenRows, error: specErr } = await supabase
          .from("specimens")
          .insert({ case_id: caseId, label: "A" })
          .select("id")
          .limit(1);

        if (specErr || !specimenRows?.[0]) {
          setError(`Specimen for ${caseId}: ${specErr?.message ?? "failed"}`);
          setLoading(false);
          return;
        }

        const specimenId = specimenRows[0].id as string;

        const { data: blockRows, error: blockErr } = await supabase
          .from("blocks")
          .insert({
            specimen_id: specimenId,
            label: "A1",
            status: "pending",
          })
          .select("id")
          .limit(1);

        if (blockErr || !blockRows?.[0]) {
          setError(`Block for ${caseId}: ${blockErr?.message ?? "failed"}`);
          setLoading(false);
          return;
        }

        const blockId = blockRows[0].id as string;
        const slideStatus =
          status === "diagnosis_pending" || status === "reported"
            ? "ready"
            : "pending";

        const { error: slideErr } = await supabase.from("slides").insert({
          block_id: blockId,
          stain_type: "HE",
          label: "A1-HE",
          status: slideStatus,
        });

        if (slideErr) {
          setError(`Slide for ${caseId}: ${slideErr.message}`);
          setLoading(false);
          return;
        }

        inserted++;
      }

      setProgress("Done!");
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
        "flex min-h-screen flex-col items-center justify-center bg-zinc-950 p-6",
        inter.variable
      )}
      style={{ fontFamily: "var(--font-inter), sans-serif" }}
    >
      <div className="w-full max-w-lg space-y-6 rounded-2xl border border-zinc-700/80 bg-zinc-900/50 p-8 backdrop-blur-xl">
        <div className="flex items-center gap-2">
          <Database className="size-6 text-zinc-400" />
          <h1 className="text-xl font-bold text-zinc-100">
            Database Seed
          </h1>
        </div>
        <p className="text-sm text-zinc-500">
          Generate 100 mock cases with specimens, blocks, and slides.
        </p>

        <div className="space-y-2">
          <label
            htmlFor="pdf-url"
            className="block text-sm font-medium text-zinc-400"
          >
            Mock PDF URL (Optional)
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
              Generating...
            </>
          ) : (
            "Generate 100 Mock Cases"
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
            100 cases created successfully.
          </div>
        )}
      </div>
    </div>
  );
}
