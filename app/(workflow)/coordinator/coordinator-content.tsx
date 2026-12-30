"use client";

import { useEffect, useState, useMemo, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import { usesFoundationApi } from "@/lib/data-mode";
import { supabase } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Inter } from "next/font/google";
import { Users, Scissors, Microscope, Stethoscope, Sparkles, Pencil, AlertTriangle, Lightbulb, CheckCircle2 } from "lucide-react";
import {
  CASE_STATUSES,
  CASE_STATUS_LABELS,
  normalizeStatus,
} from "@/core/domain/case-lifecycle";
import { DueMark } from "@/components/workflow/DueMark";
import {
  averageAgeOfOpenCases,
  bottleneck as findBottleneck,
  buildInsights,
  daysSinceIntake,
  isInPeriod,
  isOpen,
  openLoadByPathologist,
  planDistribution,
  type Period,
} from "@/lib/coordinator-metrics";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

interface Pathologist {
  id: string;
  name: string;
  is_active: boolean;
}

interface CaseRow {
  id: string;
  patient_name: string;
  status: string;
  specimen_type?: string | null;
  assigned_pathologist?: string | null;
  dob?: string | null;
  created_at?: string | null;
  is_urgent?: boolean | null;
  due_at?: string | null;
}

function formatDob(dob: string | null | undefined): string {
  if (!dob) return "—";
  const d = new Date(dob);
  if (isNaN(d.getTime())) return "—";
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
}

const statCardBase =
  "rounded-2xl border border-zinc-800/60 bg-white/5 px-6 py-6 shadow-lg shadow-black/20 backdrop-blur-md";

export function CoordinatorContent() {
  const [cases, setCases] = useState<CaseRow[]>([]);
  const [pathologists, setPathologists] = useState<Pathologist[]>([]);
  const [loading, setLoading] = useState(true);
  const [assigning, setAssigning] = useState<string | null>(null);
  const [distributing, setDistributing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [selectedPathologist, setSelectedPathologist] = useState<
    Record<string, string>
  >({});
  const [reassigningCaseId, setReassigningCaseId] = useState<string | null>(null);
  const [reassignPathologist, setReassignPathologist] = useState<
    Record<string, string>
  >({});
  const [suggestionReasons, setSuggestionReasons] = useState<Record<string, string>>({});
  const searchParams = useSearchParams();
  const view = (searchParams?.get("view") as "desk" | "analytics" | "explorer") || "desk";
  const [timePeriod, setTimePeriod] = useState<Period>("this_month");
  const [loadedAt, setLoadedAt] = useState(() => new Date());
  const [explorerPathologist, setExplorerPathologist] = useState("");
  const [explorerStatus, setExplorerStatus] = useState("");
  const [explorerIntakeDate, setExplorerIntakeDate] = useState("");

  const loadPathologists = useCallback(async () => {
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
      return;
    }
    setPathologists((data ?? []) as Pathologist[]);
  }, []);

  const loadCases = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    const { data, error } = await supabase
      .from("cases")
      .select("id, patient_name, status, specimen_type, assigned_pathologist, dob, created_at, is_urgent, due_at, complexity")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Coordinator load error:", JSON.stringify(error, null, 2));
      setCases([]);
    } else {
      setCases((data ?? []) as CaseRow[]);
    }
    setLoadedAt(new Date());
    setLoading(false);
  }, []);

  useEffect(() => {
    const first = window.setTimeout(() => {
      void loadCases();
    }, 0);
    const timer = setInterval(() => loadCases(true), 2000);
    return () => {
      window.clearTimeout(first);
      clearInterval(timer);
    };
  }, [loadCases]);

  useEffect(() => {
    const first = window.setTimeout(() => {
      void loadPathologists();
    }, 0);
    return () => window.clearTimeout(first);
  }, [loadPathologists]);

  const awaitingMacro = useMemo(
    () => cases.filter((c) => c.status === "registered"),
    [cases]
  );
  const awaitingMicro = useMemo(
    () => cases.filter((c) => c.status === "macro_done"),
    [cases]
  );
  const readyForDiagnosis = useMemo(
    () => cases.filter((c) => c.status === "diagnosis_pending"),
    [cases]
  );

  const unassignedCases = useMemo(
    () =>
      cases.filter(
        (c) => c.status === "diagnosis_pending" && !c.assigned_pathologist
      ),
    [cases]
  );

  const unassignedKey = unassignedCases.map((item) => item.id).join(",");

  useEffect(() => {
    const ids = unassignedKey ? unassignedKey.split(",") : [];
    if (!usesFoundationApi() || ids.length === 0) {
      setSuggestionReasons({});
      return;
    }
    let ignore = false;
    void Promise.all(
      ids.map(async (caseId) => {
        const response = await fetch("/api/foundation", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ action: "suggest", caseId, apply: false }),
        });
        const body = await response.json().catch(() => ({}));
        const reason = typeof body.reason === "string" ? body.reason : typeof body.data?.reason === "string" ? body.data.reason : "";
        return [caseId, reason] as const;
      })
    ).then((rows) => {
      if (ignore) return;
      setSuggestionReasons(Object.fromEntries(rows.filter((row) => row[1])));
    });
    return () => {
      ignore = true;
    };
  }, [unassignedKey]);

  const assignedCases = useMemo(
    () =>
      cases.filter(
        (c) =>
          c.assigned_pathologist != null &&
          (c.status === "processing" || c.status === "diagnosis_pending")
      ),
    [cases]
  );

  const pathologistWorkload = useMemo(
    () => openLoadByPathologist(cases, pathologists.map((p) => p.name)),
    [cases, pathologists]
  );

  const liveBottleneck = useMemo(() => findBottleneck(cases), [cases]);

  const periodCases = useMemo(
    () => cases.filter((c) => isInPeriod(c, timePeriod, loadedAt)),
    [cases, timePeriod, loadedAt]
  );

  const analyticsKpis = useMemo(() => {
    const open = periodCases.filter(isOpen);
    const ages = open
      .map((c) => daysSinceIntake(c, loadedAt))
      .filter((d): d is number => d !== null);
    return {
      averageAge: averageAgeOfOpenCases(periodCases, loadedAt),
      oldestAge: ages.length ? Math.max(...ages) : null,
      received: periodCases.length,
      signed: periodCases.length - open.length,
    };
  }, [periodCases, loadedAt]);

  const analyticsPathologistWorkload = useMemo(
    () =>
      pathologists.map((p) => {
        const assigned = periodCases.filter((c) => c.assigned_pathologist === p.name);
        return {
          name: p.name,
          count: assigned.length,
          open: assigned.filter(isOpen).length,
        };
      }),
    [periodCases, pathologists]
  );

  const analyticsMaxLoad = useMemo(
    () => Math.max(...analyticsPathologistWorkload.map((p) => p.count), 1),
    [analyticsPathologistWorkload]
  );

  const insights = useMemo(
    () => buildInsights(cases, pathologists.map((p) => p.name), loadedAt),
    [cases, pathologists, loadedAt]
  );

  const explorerCases = useMemo(() => {
    let filtered = [...cases];
    if (explorerPathologist) {
      filtered = filtered.filter((c) => c.assigned_pathologist === explorerPathologist);
    }
    if (explorerStatus) {
      filtered = filtered.filter((c) => normalizeStatus(c.status) === explorerStatus);
    }
    if (explorerIntakeDate) {
      const period: Period =
        explorerIntakeDate === "today" ? "today" : explorerIntakeDate === "week" ? "this_week" : "this_month";
      filtered = filtered.filter((c) => isInPeriod(c, period, loadedAt));
    }
    return filtered;
  }, [cases, explorerPathologist, explorerStatus, explorerIntakeDate, loadedAt]);

  const handleAutoDistribute = useCallback(async () => {
    if (unassignedCases.length === 0) return;
    setDistributing(true);
    if (usesFoundationApi()) {
      const reasons: string[] = [];
      for (const item of unassignedCases) {
        const response = await fetch("/api/foundation", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ action: "suggest", caseId: item.id, apply: true }),
        });
        const body = await response.json();
        const reason = typeof body.reason === "string" ? body.reason : body.data?.reason;
        if (reason) reasons.push(`${item.id}: ${reason}`);
      }
      await loadCases(true);
      setToast(reasons[0] ?? "No pathologist was available.");
      setTimeout(() => setToast(null), 4000);
      setDistributing(false);
      return;
    }
    const activePathologists = pathologists.filter((p) => p.is_active);
    if (unassignedCases.length === 0 || activePathologists.length === 0) return;

    setDistributing(true);
    const plan = planDistribution(
      unassignedCases,
      openLoadByPathologist(cases, activePathologists.map((p) => p.name))
    );

    const results = await Promise.all(
      [...plan].map(([caseId, name]) =>
        supabase
          .from("cases")
          .update({ assigned_pathologist: name })
          .eq("id", caseId)
      )
    );
    const hasError = results.some((r) => r.error);
    if (hasError) {
      console.error("Auto-distribute error:", results.find((r) => r.error));
      setDistributing(false);
      return;
    }

    setCases((prev) =>
      prev.map((c) => {
        const name = plan.get(c.id);
        return name ? { ...c, assigned_pathologist: name } : c;
      })
    );
    setSelectedPathologist({});
    setToast("Cases assigned to the least loaded pathologists, urgent first.");
    setTimeout(() => setToast(null), 3000);
    setDistributing(false);
  }, [unassignedCases, pathologists, cases, loadCases]);

  const handleAssign = async (caseId: string) => {
    const pathologist = selectedPathologist[caseId];
    if (!pathologist) return;

    setAssigning(caseId);
    const { error } = await supabase
      .from("cases")
      .update({ assigned_pathologist: pathologist })
      .eq("id", caseId);

    if (error) {
      console.error("Assign error:", JSON.stringify(error, null, 2));
      setAssigning(null);
      return;
    }

    setCases((prev) =>
      prev.map((c) =>
        c.id === caseId ? { ...c, assigned_pathologist: pathologist } : c
      )
    );
    setSelectedPathologist((prev) => {
      const next = { ...prev };
      delete next[caseId];
      return next;
    });
    setAssigning(null);
  };

  const handleReassign = async (caseId: string) => {
    const pathologist = reassignPathologist[caseId];
    if (!pathologist) return;

    setReassigningCaseId(caseId);
    const { error } = await supabase
      .from("cases")
      .update({ assigned_pathologist: pathologist })
      .eq("id", caseId);

    if (error) {
      console.error("Reassign error:", JSON.stringify(error, null, 2));
      setReassigningCaseId(null);
      return;
    }

    setCases((prev) =>
      prev.map((c) =>
        c.id === caseId ? { ...c, assigned_pathologist: pathologist } : c
      )
    );
    setReassignPathologist((prev) => {
      const next = { ...prev };
      delete next[caseId];
      return next;
    });
    setReassigningCaseId(null);
    setToast("Reassigned successfully.");
    setTimeout(() => setToast(null), 2000);
  };

  return (
    <div
      className={cn(
        "flex min-h-full flex-col bg-zinc-950",
        inter.variable
      )}
      style={{ fontFamily: "var(--font-inter), sans-serif" }}
    >
      {/* Header - Dynamic based on view */}
      <header className="sticky top-0 z-40 flex flex-col gap-2 border-b border-zinc-800/80 bg-zinc-950/80 px-6 py-4 backdrop-blur-md">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-zinc-50">
              {view === "desk" && "Coordinator Tower"}
              {view === "analytics" && "Operations Center"}
              {view === "explorer" && "Case Explorer"}
            </h1>
            <p className="text-sm text-zinc-500">
              {view === "desk" && "Case flow and pathologist assignment"}
              {view === "analytics" && "Analytics, KPIs and operations insights"}
              {view === "explorer" && "Global case search and filtering"}
            </p>
          </div>
        </div>
      </header>

      {/* Main - Two columns (desk) or full width (analytics/explorer) */}
      <div className="flex min-h-0 flex-1 flex-col xl:flex-row">
        {view === "desk" && (
          <>
        {/* Left - Main content */}
        <main className="min-w-0 flex-1 overflow-auto px-6 py-8 xl:px-8 xl:py-10">
          <div className="mx-auto max-w-4xl space-y-10">
            {/* KPI Ribbon */}
            <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 min-[1100px]:grid-cols-3">
              <div
                className={cn(
                  statCardBase,
                  "flex flex-col gap-2"
                )}
              >
                <span className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-zinc-500">
                  <Scissors className="size-4" />
                  Awaiting Macro
                </span>
                <span className="text-4xl font-bold tracking-tight text-zinc-50">
                  {awaitingMacro.length}
                </span>
              </div>
              <div
                className={cn(
                  statCardBase,
                  "flex flex-col gap-2"
                )}
              >
                <span className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-zinc-500">
                  <Microscope className="size-4" />
                  Awaiting Lab
                </span>
                <span className="text-4xl font-bold tracking-tight text-zinc-50">
                  {awaitingMicro.length}
                </span>
              </div>
              <div
                className={cn(
                  statCardBase,
                  "flex flex-col gap-2"
                )}
              >
                <span className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-zinc-500">
                  <Stethoscope className="size-4" />
                  Ready for Diagnosis
                </span>
                <span className="text-4xl font-bold tracking-tight text-zinc-50">
                  {readyForDiagnosis.length}
                </span>
              </div>
            </section>

            {/* Assignment Desk */}
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <h2 className="text-base font-semibold text-zinc-100">
                  Assignment Desk
                </h2>
                <Button
                  onClick={handleAutoDistribute}
                  disabled={
                    distributing ||
                    unassignedCases.length === 0 ||
                    pathologists.length === 0
                  }
                  className={cn(
                    "rounded-full border border-amber-500/40 bg-amber-500/10 px-5 font-medium text-amber-300 shadow-[0_0_20px_rgba(245,158,11,0.15)] transition-all hover:bg-amber-500/20 hover:border-amber-500/60 hover:shadow-[0_0_24px_rgba(245,158,11,0.25)] disabled:opacity-50 disabled:hover:bg-amber-500/10 disabled:hover:border-amber-500/40"
                  )}
                >
                  <Sparkles className="mr-2 size-4" />
                  {distributing ? "Distributing..." : "Auto-Distribute Workload"}
                </Button>
              </div>
              <div className="overflow-hidden rounded-2xl border border-zinc-700 bg-zinc-900/50 backdrop-blur-md">
                {loading ? (
                  <div className="flex items-center justify-center py-16">
                    <p className="text-sm text-zinc-500">Loading...</p>
                  </div>
                ) : unassignedCases.length === 0 ? (
                  <div className="py-16 text-center text-sm text-zinc-500">
                    No cases awaiting assignment
                  </div>
                ) : (
                  <div className="divide-y divide-zinc-700">
                    {unassignedCases.map((c) => (
                      <div
                        key={c.id}
                        className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 transition-colors hover:bg-zinc-800/30"
                      >
                        <div className="min-w-0 shrink">
                          <p className="font-medium text-zinc-100">
                            {c.patient_name || c.id} <DueMark dueAt={c.due_at} />
                          </p>
                          <p className="font-mono text-sm text-zinc-500">
                            {c.id}
                          </p>
                          <p className="mt-0.5 text-sm text-zinc-400">
                            {c.specimen_type ?? "—"}
                          </p>
                          {suggestionReasons[c.id] && (
                            <p className="mt-1 text-xs text-amber-200">{suggestionReasons[c.id]}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <select
                            value={selectedPathologist[c.id] ?? ""}
                            onChange={(e) =>
                              setSelectedPathologist((prev) => ({
                                ...prev,
                                [c.id]: e.target.value,
                              }))
                            }
                            className="rounded-lg border border-zinc-600 bg-zinc-800/80 px-4 py-2 text-sm text-zinc-200 focus:border-zinc-500 focus:outline-none focus:ring-1 focus:ring-zinc-500"
                          >
                            <option value="">Select pathologist</option>
                            {pathologists.map((p) => (
                              <option key={p.id} value={p.name}>
                                {p.name}
                              </option>
                            ))}
                          </select>
                          <Button
                            size="sm"
                            disabled={
                              !selectedPathologist[c.id] ||
                              assigning === c.id
                            }
                            onClick={() => handleAssign(c.id)}
                            className="rounded-full bg-blue-600 px-4 font-medium text-white hover:bg-blue-500 disabled:opacity-50"
                          >
                            {assigning === c.id ? "Assigning..." : "Assign"}
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Active Assignments */}
              <h2 className="mt-8 text-base font-semibold text-zinc-100">
                Active Assignments
              </h2>
              <div className="overflow-hidden rounded-2xl border border-zinc-700 bg-zinc-900/50 backdrop-blur-md">
                {loading ? (
                  <div className="flex items-center justify-center py-12">
                    <p className="text-sm text-zinc-500">Loading...</p>
                  </div>
                ) : assignedCases.length === 0 ? (
                  <div className="py-12 text-center text-sm text-zinc-500">
                    No assigned cases in progress
                  </div>
                ) : (
                  <div className="divide-y divide-zinc-700">
                    {assignedCases.map((c) => (
                      <div
                        key={c.id}
                        className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 transition-colors hover:bg-zinc-800/30"
                      >
                        <div className="min-w-0 shrink space-y-1">
                          <div className="flex items-baseline gap-2">
                            <p className="font-mono text-sm font-medium text-zinc-300">
                              {c.id}
                            </p>
                            <p className="font-medium text-zinc-100">
                              {c.patient_name || c.id} <DueMark dueAt={c.due_at} />
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-3 text-sm text-zinc-400">
                            <span>{c.specimen_type ?? "—"}</span>
                            <span>•</span>
                            <span>DOB: {formatDob(c.dob)}</span>
                            {c.status === "processing" && (
                              <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-xs font-medium text-amber-300">
                                {CASE_STATUS_LABELS.processing}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {reassigningCaseId === c.id ? (
                            <div className="flex items-center gap-2">
                              <select
                                value={reassignPathologist[c.id] ?? c.assigned_pathologist ?? ""}
                                onChange={(e) =>
                                  setReassignPathologist((prev) => ({
                                    ...prev,
                                    [c.id]: e.target.value,
                                  }))
                                }
                                className="rounded-lg border border-zinc-600 bg-zinc-800/80 px-3 py-1.5 text-sm text-zinc-200 focus:border-zinc-500 focus:outline-none focus:ring-1 focus:ring-zinc-500"
                              >
                                {[
                                  ...pathologists,
                                  ...(c.assigned_pathologist &&
                                  !pathologists.some((p) => p.name === c.assigned_pathologist)
                                    ? [{ id: "current", name: c.assigned_pathologist, is_active: true }]
                                    : []),
                                ].map((p) => (
                                  <option key={p.id} value={p.name}>
                                    {p.name}
                                  </option>
                                ))}
                              </select>
                              <Button
                                size="sm"
                                onClick={() => handleReassign(c.id)}
                                className="rounded-full bg-blue-600 px-3 text-xs hover:bg-blue-500"
                              >
                                Save
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => {
                                  setReassigningCaseId(null);
                                  setReassignPathologist((prev) => {
                                    const next = { ...prev };
                                    delete next[c.id];
                                    return next;
                                  });
                                }}
                                className="rounded-full px-3 text-xs text-zinc-400 hover:text-zinc-200"
                              >
                                Cancel
                              </Button>
                            </div>
                          ) : (
                            <>
                              <span className="rounded-full bg-violet-500/20 px-3 py-1 text-xs font-medium text-violet-300">
                                {c.assigned_pathologist}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setReassigningCaseId(c.id);
                                  setReassignPathologist((prev) => ({
                                    ...prev,
                                    [c.id]: c.assigned_pathologist ?? "",
                                  }));
                                }}
                                className="rounded-lg p-1.5 text-zinc-500 transition-colors hover:bg-zinc-700/60 hover:text-zinc-300"
                                title="Reassign"
                              >
                                <Pencil className="size-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          </div>
        </main>

        {/* Right - Pathologist Workload */}
        <aside className="w-full shrink-0 border-t border-zinc-800/80 bg-zinc-950/50 p-6 backdrop-blur-sm xl:w-72 xl:border-l xl:border-t-0">
          <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-zinc-500">
            <Users className="size-4" />
            Pathologist Workload
          </h3>
          <div className="space-y-3">
            {pathologistWorkload.length === 0 ? (
              <p className="text-sm text-zinc-500">
                No pathologists. Run the pathologists migration.
              </p>
            ) : (
              pathologistWorkload.map(({ name, count }) => (
              <div
                key={name}
                className="flex items-center justify-between rounded-xl border border-zinc-700/60 bg-white/5 px-4 py-3"
              >
                <span className="text-sm font-medium text-zinc-200">
                  {name}
                </span>
                <span
                  className={cn(
                    "rounded-full px-2.5 py-0.5 text-xs font-medium",
                    count > 0
                      ? "bg-blue-500/20 text-blue-300"
                      : "bg-zinc-700/60 text-zinc-500"
                  )}
                >
                  {count} open
                </span>
              </div>
            ))
            )}
          </div>
        </aside>
          </>
        )}

        {view === "analytics" && (
          <main className="flex-1 overflow-auto px-8 py-10">
            <div className="mx-auto max-w-6xl space-y-8">
              {/* Time Period Filter */}
              <div className="flex items-center gap-2">
                <span className="text-sm text-zinc-500">Time Period:</span>
                <select
                  value={timePeriod}
                  onChange={(e) => setTimePeriod(e.target.value as Period)}
                  className="rounded-lg border border-zinc-600 bg-zinc-800/80 px-4 py-2 text-sm text-zinc-200 focus:border-zinc-500 focus:outline-none focus:ring-1 focus:ring-zinc-500"
                >
                  <option value="today">Today</option>
                  <option value="this_week">This Week</option>
                  <option value="this_month">This Month</option>
                  <option value="last_month">Last Month</option>
                </select>
              </div>

              {/* KPI Cards */}
              <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 min-[1100px]:grid-cols-3">
                <div className={cn(statCardBase, "flex flex-col gap-2 border-emerald-500/20 bg-emerald-500/5")}>
                  <span className="text-xs font-medium uppercase tracking-wider text-emerald-400">
                    Average Age of Open Cases
                  </span>
                  <span className="text-4xl font-bold text-emerald-300">
                    {analyticsKpis.averageAge === null ? "—" : `${analyticsKpis.averageAge} Days`}
                  </span>
                  <span className="text-xs text-emerald-400/80">
                    {analyticsKpis.oldestAge === null
                      ? "No open cases received in this period"
                      : `Oldest open case: ${analyticsKpis.oldestAge} days`}
                  </span>
                </div>
                <div className={cn(statCardBase, "flex flex-col gap-2 border-blue-500/20 bg-blue-500/5")}>
                  <span className="text-xs font-medium uppercase tracking-wider text-blue-400">
                    Signed Cases
                  </span>
                  <span className="text-4xl font-bold text-blue-300">{analyticsKpis.signed}</span>
                  <span className="text-xs text-zinc-500">
                    Out of {analyticsKpis.received} received in this period
                  </span>
                </div>
                <div className={cn(statCardBase, "flex flex-col gap-2 border-red-500/20 bg-red-500/5")}>
                  <span className="text-xs font-medium uppercase tracking-wider text-red-400">
                    Current Bottleneck
                  </span>
                  <span className="text-2xl font-bold text-red-300">
                    {liveBottleneck.count > 0 ? liveBottleneck.name : "None"}
                  </span>
                  <span className="text-xs text-red-400/80">
                    {liveBottleneck.count} cases waiting now
                  </span>
                </div>
              </section>

              {/* Pathologist Workload + AI Insights */}
              <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
                <div className="lg:col-span-2 space-y-4">
                  <h2 className="text-base font-semibold text-zinc-100">
                    Pathologist Workload
                  </h2>
                  <div className="space-y-3">
                    {analyticsPathologistWorkload.map(({ name, count, open }) => (
                      <div key={name} className="rounded-xl border border-zinc-700/60 bg-zinc-900/30 p-4">
                        <div className="mb-2 flex items-center justify-between text-sm">
                          <span className="font-medium text-zinc-200">{name}</span>
                          <span className="text-zinc-400">
                            {count} cases, {open} open
                          </span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-zinc-800">
                          <div
                            className="h-full rounded-full bg-blue-500 transition-all"
                            style={{ width: `${(count / analyticsMaxLoad) * 100}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-violet-500/20 bg-violet-500/5 p-6 shadow-[0_0_24px_rgba(139,92,246,0.15)] backdrop-blur-md">
                  <h2 className="mb-4 flex items-center gap-2 text-base font-semibold text-violet-300">
                    <Lightbulb className="size-4" />
                    Operations Insights
                  </h2>
                  <p className="mb-4 -mt-2 text-xs text-zinc-500">Computed from the live queues</p>
                  <div className="space-y-3">
                    {insights.map((insight) => (
                      <div
                        key={insight.text}
                        className={cn(
                          "flex gap-2 rounded-lg border px-4 py-3",
                          insight.tone === "warning" && "border-amber-500/20 bg-amber-500/10",
                          insight.tone === "info" && "border-blue-500/20 bg-blue-500/10",
                          insight.tone === "ok" && "border-emerald-500/20 bg-emerald-500/10"
                        )}
                      >
                        {insight.tone === "warning" && (
                          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-400" />
                        )}
                        {insight.tone === "info" && (
                          <Lightbulb className="mt-0.5 size-4 shrink-0 text-blue-400" />
                        )}
                        {insight.tone === "ok" && (
                          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-400" />
                        )}
                        <p
                          className={cn(
                            "text-sm",
                            insight.tone === "warning" && "text-amber-200",
                            insight.tone === "info" && "text-blue-200",
                            insight.tone === "ok" && "text-emerald-200"
                          )}
                        >
                          {insight.text}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </main>
        )}

        {view === "explorer" && (
          <main className="flex-1 overflow-auto px-8 py-10">
            <div className="mx-auto max-w-6xl space-y-6">
              {/* Filters */}
              <div className="flex flex-wrap items-center gap-4">
                <select
                  value={explorerPathologist}
                  onChange={(e) => setExplorerPathologist(e.target.value)}
                  className="rounded-lg border border-zinc-600 bg-zinc-800/80 px-4 py-2 text-sm text-zinc-200 focus:border-zinc-500 focus:outline-none focus:ring-1 focus:ring-zinc-500"
                >
                  <option value="">All Pathologists</option>
                  {pathologists.map((p) => (
                    <option key={p.id} value={p.name}>{p.name}</option>
                  ))}
                </select>
                <select
                  value={explorerStatus}
                  onChange={(e) => setExplorerStatus(e.target.value)}
                  className="rounded-lg border border-zinc-600 bg-zinc-800/80 px-4 py-2 text-sm text-zinc-200 focus:border-zinc-500 focus:outline-none focus:ring-1 focus:ring-zinc-500"
                >
                  <option value="">All Statuses</option>
                  {CASE_STATUSES.map((s) => (
                    <option key={s} value={s}>{CASE_STATUS_LABELS[s]}</option>
                  ))}
                </select>
                <select
                  value={explorerIntakeDate}
                  onChange={(e) => setExplorerIntakeDate(e.target.value)}
                  className="rounded-lg border border-zinc-600 bg-zinc-800/80 px-4 py-2 text-sm text-zinc-200 focus:border-zinc-500 focus:outline-none focus:ring-1 focus:ring-zinc-500"
                >
                  <option value="">All Dates</option>
                  <option value="today">Today</option>
                  <option value="week">This Week</option>
                  <option value="month">This Month</option>
                </select>
              </div>

              {/* Case Table */}
              <div className="overflow-hidden rounded-2xl border border-zinc-700 bg-zinc-900/50 backdrop-blur-md">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-zinc-700 bg-zinc-800/80">
                        <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-zinc-400">Case ID</th>
                        <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-zinc-400">Patient Name</th>
                        <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-zinc-400">Current Status</th>
                        <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-zinc-400">Assigned Pathologist</th>
                        <th className="px-6 py-3 text-right text-xs font-medium uppercase tracking-wider text-zinc-400">Since Intake</th>
                      </tr>
                    </thead>
                    <tbody>
                      {explorerCases.map((c) => {
                        const status = normalizeStatus(c.status);
                        const days = daysSinceIntake(c, loadedAt);
                        return (
                          <tr key={c.id} className="border-b border-zinc-700/60 transition-colors hover:bg-zinc-800/30">
                            <td className="px-6 py-4 font-mono text-sm text-zinc-300">{c.id}</td>
                            <td className="px-6 py-4 font-medium text-zinc-100">{c.patient_name || c.id} <DueMark dueAt={c.due_at} /></td>
                            <td className="px-6 py-4">
                              <span className={cn(
                                "inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium",
                                status === "registered" && "bg-amber-500/20 text-amber-300",
                                status === "macro_done" && "bg-blue-500/20 text-blue-300",
                                (status === "processing" || status === "diagnosis_pending") && "bg-violet-500/20 text-violet-300",
                                status === "reported" && "bg-emerald-500/20 text-emerald-300"
                              )}>
                                {CASE_STATUS_LABELS[status]}
                              </span>
                            </td>
                            <td className="px-6 py-4 text-sm text-zinc-400">{c.assigned_pathologist ?? "—"}</td>
                            <td className="px-6 py-4 text-right font-mono text-sm text-zinc-400">
                              {days === null ? "—" : `${days} days`}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                {explorerCases.length === 0 && (
                  <div className="py-16 text-center text-sm text-zinc-500">
                    No cases match the filters.
                  </div>
                )}
              </div>
            </div>
          </main>
        )}
      </div>

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-8 left-1/2 z-[110] -translate-x-1/2 rounded-xl border border-emerald-500/40 bg-emerald-500/20 px-6 py-3 text-sm font-medium text-emerald-300 shadow-lg backdrop-blur-md">
          {toast}
        </div>
      )}
    </div>
  );
}
