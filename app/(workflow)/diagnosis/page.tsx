"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Inter } from "next/font/google";
import { LogOut, ArrowRight, Clock, AlertCircle, AlertTriangle, Inbox, TestTube } from "lucide-react";
import { isCaseUrgent } from "@/core/domain/demo-flow";
import { DueMark } from "@/components/workflow/DueMark";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

const STORAGE_KEY = "currentPathologistName";

type CaseStatus =
  | "registered"
  | "macro_done"
  | "processing"
  | "diagnosis_pending"
  | "reported"
  | "archived"
  | "finalized";

interface Pathologist {
  id: string;
  name: string;
  is_active: boolean;
}

interface SlideRow {
  id: string;
  stain_type: string;
}

interface BlockRow {
  id: string;
  slides?: SlideRow[];
}

interface SpecimenRow {
  id: string;
  blocks?: BlockRow[];
}

interface CaseRow {
  id: string;
  patient_name: string;
  status: CaseStatus;
  specimen_type?: string | null;
  assigned_pathologist?: string | null;
  is_urgent?: boolean;
  due_at?: string | null;
  specimens?: SpecimenRow[];
}

const SPECIAL_STAIN_TYPES = ["IHC", "MOLECULAR", "SPECIAL_STAIN"] as const;

function caseHasSpecialStains(c: CaseRow): boolean {
  const slides =
    c.specimens?.flatMap((s) =>
      (s.blocks ?? []).flatMap((b) => b.slides ?? [])
    ) ?? [];
  const upper = (x: string) => x?.toUpperCase() ?? "";
  return slides.some((s) =>
    SPECIAL_STAIN_TYPES.some((t) => upper(s.stain_type) === t)
  );
}

const statCardBase =
  "rounded-2xl border border-zinc-800/60 bg-white/5 px-6 py-6 shadow-lg shadow-black/20 backdrop-blur-md";

export default function DiagnosisIndexPage() {
  const [pathologists, setPathologists] = useState<Pathologist[]>([]);
  const [currentName, setCurrentName] = useState<string | null>(null);
  const [selectedForLogin, setSelectedForLogin] = useState<string>("");
  const [cases, setCases] = useState<CaseRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [pathologistsLoading, setPathologistsLoading] = useState(true);
  const [hydrationDone, setHydrationDone] = useState(false);

  const loadPathologists = useCallback(async () => {
    setPathologistsLoading(true);
    const { data, error } = await supabase
      .from("pathologists")
      .select("*")
      .eq("is_active", true);

    if (error) {
      const fallback = await supabase.from("doctors").select("id, name");
      if (!fallback.error && fallback.data?.length) {
        setPathologists(
          (fallback.data as { id: string; name: string }[]).map((d) => ({
            id: d.id,
            name: d.name,
            is_active: true,
          }))
        );
      } else {
        setPathologists([]);
      }
    } else {
      setPathologists((data ?? []) as Pathologist[]);
    }
    setPathologistsLoading(false);
  }, []);

  const loadCases = useCallback(async (silent = false) => {
    if (!currentName) return;
    if (!silent) setLoading(true);
    const { data, error } = await supabase
      .from("cases")
      .select("id, patient_name, status, specimen_type, assigned_pathologist, is_urgent, due_at, complexity, specimens(id, blocks(id, slides(id, stain_type)))")
      .eq("assigned_pathologist", currentName)
      .in("status", ["diagnosis_pending", "processing"])
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Diagnosis load error:", JSON.stringify(error, null, 2));
      setCases([]);
    } else {
      setCases((data ?? []) as CaseRow[]);
    }
    setLoading(false);
  }, [currentName]);

  useEffect(() => {
    const first = window.setTimeout(() => {
      void loadPathologists();
    }, 0);
    return () => window.clearTimeout(first);
  }, [loadPathologists]);

  useEffect(() => {
    fetch("/api/session")
      .then((response) => response.json())
      .then((body) => {
        setCurrentName(body.session?.name ?? null);
        setHydrationDone(true);
      })
      .catch(() => setHydrationDone(true));
  }, []);

  useEffect(() => {
    if (!currentName) return;
    const first = window.setTimeout(() => {
      void loadCases();
    }, 0);
    const timer = setInterval(() => loadCases(true), 2000);
    return () => {
      window.clearTimeout(first);
      clearInterval(timer);
    };
  }, [currentName, loadCases]);

  const isUrgent = (c: CaseRow) => isCaseUrgent(c);

  const waitingForLab = cases.filter(
    (c) => c.status === "processing" && c.assigned_pathologist === currentName
  );
  const diagnosisPending = cases.filter(
    (c) => c.status === "diagnosis_pending" && c.assigned_pathologist === currentName
  );
  const priorityReturned = diagnosisPending
    .filter(caseHasSpecialStains)
    .sort((a, b) => (isUrgent(b) ? 1 : 0) - (isUrgent(a) ? 1 : 0));
  const newCases = diagnosisPending.filter((c) => !caseHasSpecialStains(c));
  const urgentCases = newCases.filter(isUrgent);
  const routineCases = newCases.filter((c) => !isUrgent(c));

  const handleContinue = () => {
    if (!selectedForLogin) return;
    localStorage.setItem(STORAGE_KEY, selectedForLogin);
    setCurrentName(selectedForLogin);
    setSelectedForLogin("");
    window.dispatchEvent(new CustomEvent("currentPathologistNameUpdated"));
  };

  const handleSwitchProfile = async () => {
    await fetch("/api/session", { method: "DELETE" });
    window.location.href = "/login";
  };

  // Loading during hydration
  if (!hydrationDone) {
    return (
      <div
        className={cn(
          "flex min-h-full items-center justify-center bg-zinc-950",
          inter.variable
        )}
        style={{ fontFamily: "var(--font-inter), sans-serif" }}
      >
        <p className="text-sm text-zinc-500">Loading...</p>
      </div>
    );
  }

  // Identity selection screen
  if (!currentName && !pathologistsLoading) {
    return (
      <div
        className={cn(
          "flex min-h-full flex-col items-center justify-center bg-zinc-950 p-6",
          inter.variable
        )}
        style={{ fontFamily: "var(--font-inter), sans-serif" }}
      >
        <div className="w-full max-w-md rounded-2xl border border-zinc-700/80 bg-zinc-900/50 p-8 shadow-2xl backdrop-blur-xl">
          <h2 className="mb-2 text-center text-xl font-semibold text-zinc-100">
            Welcome. Please select your profile.
          </h2>
          <p className="mb-6 text-center text-sm text-zinc-500">
            Choose your identity to view your assigned cases.
          </p>
          <select
            value={selectedForLogin}
            onChange={(e) => setSelectedForLogin(e.target.value)}
            className="mb-6 w-full rounded-xl border border-zinc-600 bg-zinc-800/80 px-4 py-3 text-zinc-200 focus:border-zinc-500 focus:outline-none focus:ring-2 focus:ring-zinc-500"
          >
            <option value="">Select pathologist</option>
            {pathologists.map((p) => (
              <option key={p.id} value={p.name}>
                {p.name}
              </option>
            ))}
          </select>
          {pathologists.length === 0 && (
            <p className="mb-4 text-center text-sm text-amber-400">
              No pathologists found. Run the pathologists migration.
            </p>
          )}
          <Button
            onClick={handleContinue}
            disabled={!selectedForLogin}
            className="w-full rounded-full bg-blue-600 py-6 font-medium text-white hover:bg-blue-500 disabled:opacity-50"
          >
            Continue
          </Button>
        </div>
      </div>
    );
  }

  // Main dashboard
  return (
    <div
      className={cn(
        "flex min-h-full flex-col bg-zinc-950",
        inter.variable
      )}
      style={{ fontFamily: "var(--font-inter), sans-serif" }}
    >
      {/* Header */}
      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-zinc-800/80 bg-zinc-950/80 px-6 py-4 backdrop-blur-md">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-zinc-50">
            Welcome back, {currentName}
          </h1>
          <p className="text-sm text-zinc-500">
            Your assigned cases
          </p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={handleSwitchProfile}
          className="rounded-full text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
        >
          <LogOut className="mr-2 size-4" />
          Switch Profile
        </Button>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-auto px-8 py-10">
        <div className="w-full space-y-8">
          {/* KPI Cards */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className={cn(statCardBase, "flex flex-col gap-2 border-amber-500/20 bg-amber-500/5")}>
              <span className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-amber-400">
                <AlertCircle className="size-4" />
                To Review
              </span>
              <span className="text-4xl font-bold tracking-tight text-amber-300">
                {priorityReturned.length}
              </span>
            </div>
            <div className={cn(statCardBase, "flex flex-col gap-2 border-blue-500/20 bg-blue-500/5")}>
              <span className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-blue-400">
                <Inbox className="size-4" />
                New Cases
              </span>
              <span className="text-4xl font-bold tracking-tight text-blue-300">
                {urgentCases.length + routineCases.length}
              </span>
            </div>
            <button
              type="button"
              onClick={() =>
                document.getElementById("in-lab-section")?.scrollIntoView({ behavior: "smooth", block: "start" })
              }
              className={cn(
                statCardBase,
                "flex flex-col gap-2 border-violet-500/20 bg-violet-500/5 cursor-pointer text-left transition-all hover:bg-violet-500/10 hover:border-violet-500/30"
              )}
            >
              <span className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-violet-400">
                <TestTube className="size-4" />
                In Lab
              </span>
              <span className="text-4xl font-bold tracking-tight text-violet-300">
                {waitingForLab.length}
              </span>
            </button>
          </section>

          {/* Section 1: Priority Review */}
          <section className="space-y-4">
            <h2 className="flex items-center gap-2 text-base font-semibold text-zinc-100">
              <AlertCircle className="size-4 text-amber-400" />
              Priority Review
            </h2>
            <div className="overflow-hidden rounded-2xl border border-amber-500/20 bg-zinc-900/50 backdrop-blur-md">
              {loading ? (
                <div className="flex items-center justify-center py-16">
                  <p className="text-sm text-zinc-500">Loading...</p>
                </div>
              ) : priorityReturned.length === 0 ? (
                <div className="py-12 text-center text-sm text-zinc-500">
                  No priority cases to review.
                </div>
              ) : (
                <div className="divide-y divide-zinc-700">
                  {priorityReturned.map((c) => (
                    <div
                      key={c.id}
                      className={cn(
                        "flex flex-wrap items-center justify-between gap-4 px-6 py-4 transition-colors hover:bg-zinc-800/30",
                        isUrgent(c) && "border-l-4 border-l-red-500 bg-red-950/10"
                      )}
                    >
                      <div className="min-w-0 shrink">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-mono text-sm font-medium text-zinc-300">
                            {c.id}
                          </p>
                          {isUrgent(c) && (
                            <span className="inline-flex items-center rounded-md border border-red-500/20 bg-red-500/10 px-2 py-1 text-xs font-semibold text-red-500">
                              <AlertTriangle className="mr-1 size-4" />
                              URGENT
                            </span>
                          )}
                          <span className="rounded-full bg-amber-500/30 px-2.5 py-0.5 text-xs font-medium text-amber-300">
                            IHC Ready
                          </span>
                        </div>
                        <p className="font-medium text-zinc-100">
                          {c.patient_name} <DueMark dueAt={c.due_at} />
                        </p>
                        <p className="mt-0.5 text-sm text-zinc-400">
                          {c.specimen_type ?? "—"}
                        </p>
                      </div>
                      <Button
                        asChild
                        size="sm"
                        className="rounded-full bg-amber-600 px-4 font-medium text-white hover:bg-amber-500"
                      >
                        <Link href={`/diagnosis/${c.id}`}>
                          <ArrowRight className="mr-2 size-4" />
                          Enter Cockpit
                        </Link>
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Section 2: Urgent Cases (only if any) */}
          {urgentCases.length > 0 && (
            <section className="space-y-4">
              <h2 className="flex items-center gap-2 text-base font-semibold text-red-400">
                <AlertTriangle className="size-4" />
                Urgent Cases
              </h2>
              <div className="overflow-hidden rounded-2xl border border-red-500/20 bg-red-950/10 backdrop-blur-md">
                {loading ? (
                  <div className="flex items-center justify-center py-12">
                    <p className="text-sm text-zinc-500">Loading...</p>
                  </div>
                ) : (
                  <div className="divide-y divide-red-900/30">
                    {urgentCases.map((c) => (
                      <div
                        key={c.id}
                        className="flex flex-wrap items-center justify-between gap-4 border-l-4 border-l-red-500 bg-red-950/5 px-6 py-4 transition-colors hover:bg-red-950/15"
                      >
                        <div className="min-w-0 shrink">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-mono text-sm font-medium text-zinc-300">
                              {c.id}
                            </p>
                            <span className="inline-flex items-center rounded-md border border-red-500/20 bg-red-500/10 px-2 py-1 text-xs font-semibold text-red-500">
                              <AlertTriangle className="mr-1 size-4" />
                              URGENT
                            </span>
                          </div>
                          <p className="font-medium text-zinc-100">
                            {c.patient_name} <DueMark dueAt={c.due_at} />
                          </p>
                          <p className="mt-0.5 text-sm text-zinc-400">
                            {c.specimen_type ?? "—"}
                          </p>
                        </div>
                        <Button
                          asChild
                          size="sm"
                          className="rounded-full bg-red-600 px-4 font-medium text-white hover:bg-red-500"
                        >
                          <Link href={`/diagnosis/${c.id}`}>
                            <ArrowRight className="mr-2 size-4" />
                            Enter Cockpit
                          </Link>
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Section 3: Routine Cases */}
          <section className="space-y-4">
            <h2 className="flex items-center gap-2 text-base font-semibold text-zinc-100">
              <Inbox className="size-4 text-blue-400" />
              Routine Cases
            </h2>
            <div className="overflow-hidden rounded-2xl border border-zinc-700 bg-zinc-900/50 backdrop-blur-md">
              {loading ? (
                <div className="flex items-center justify-center py-12">
                  <p className="text-sm text-zinc-500">Loading...</p>
                </div>
              ) : routineCases.length === 0 ? (
                <div className="py-12 text-center text-sm text-zinc-500">
                  No routine cases.
                </div>
              ) : (
                <div className="divide-y divide-zinc-700">
                  {routineCases.map((c) => (
                    <div
                      key={c.id}
                      className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 transition-colors hover:bg-zinc-800/30"
                    >
                      <div className="min-w-0 shrink">
                        <p className="font-mono text-sm font-medium text-zinc-300">
                          {c.id}
                        </p>
                        <p className="font-medium text-zinc-100">
                          {c.patient_name} <DueMark dueAt={c.due_at} />
                        </p>
                        <p className="mt-0.5 text-sm text-zinc-400">
                          {c.specimen_type ?? "—"}
                        </p>
                      </div>
                        <Button
                          asChild
                          size="sm"
                          className="shrink-0 rounded-full bg-blue-600 px-4 font-medium text-white hover:bg-blue-500"
                        >
                        <Link href={`/diagnosis/${c.id}`}>
                          <ArrowRight className="mr-2 size-4" />
                          Enter Cockpit
                        </Link>
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Section 4: Waiting for Lab Processing */}
          <section id="in-lab-section" className="space-y-4">
            <h2 className="flex items-center gap-2 text-base font-semibold text-zinc-100">
              <TestTube className="size-4 text-violet-400" />
              Waiting for Lab Processing
            </h2>
            <div className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/30 backdrop-blur-md opacity-90">
              {loading ? (
                <div className="flex items-center justify-center py-12">
                  <p className="text-sm text-zinc-500">Loading...</p>
                </div>
              ) : waitingForLab.length === 0 ? (
                <div className="py-12 text-center text-sm text-zinc-500">
                  No cases waiting for lab.
                </div>
              ) : (
                <div className="divide-y divide-zinc-800">
                  {waitingForLab.map((c) => (
                    <div
                      key={c.id}
                      className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 text-zinc-500"
                    >
                      <div className="min-w-0 shrink">
                        <p className="font-mono text-sm font-medium text-zinc-500">
                          {c.id}
                        </p>
                        <p className="font-medium text-zinc-400">
                          {c.patient_name} <DueMark dueAt={c.due_at} />
                        </p>
                        <p className="mt-0.5 text-sm text-zinc-600">
                          {c.specimen_type ?? "—"}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled
                        className="rounded-full border-zinc-600 bg-zinc-800/50 text-zinc-500"
                      >
                        <Clock className="mr-2 size-4" />
                        In Processing...
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
