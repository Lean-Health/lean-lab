"use client";

import { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { CheckCircle2, Play, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { DueMark } from "@/components/workflow/DueMark";
import { cn } from "@/lib/utils";
import { supabase } from "@/lib/supabase";
import { Inter } from "next/font/google";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

type CaseStatus =
  | "registered"
  | "macro_done"
  | "processing"
  | "diagnosis_pending"
  | "reported"
  | "archived"
  | "finalized";

interface CaseRow {
  id: string;
  patient_name: string;
  status: CaseStatus;
  specimen_type: string | null;
  is_urgent?: boolean;
  created_at: string;
  due_at?: string | null;
}

const COMPLETED_STATUSES: CaseStatus[] = ["macro_done", "processing"];

export default function MacroStationPage() {
  const [cases, setCases] = useState<CaseRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const loadCases = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("cases")
      .select("id, patient_name, status, specimen_type, is_urgent, created_at, due_at")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Macro load error:", error);
      setCases([]);
    } else {
      setCases((data ?? []) as CaseRow[]);
    }
    setLastUpdated(new Date());
    setLoading(false);
  };

  useEffect(() => {
    const first = window.setTimeout(() => {
      void loadCases();
    }, 0);
    return () => window.clearTimeout(first);
  }, []);

  const pendingCases = useMemo(
    () =>
      [...cases]
        .filter((c) => c.status === "registered")
        .sort((a, b) => {
          const aUrgent = Boolean(a.is_urgent);
          const bUrgent = Boolean(b.is_urgent);
          if (aUrgent && !bUrgent) return -1;
          if (!aUrgent && bUrgent) return 1;
          return 0;
        }),
    [cases]
  );

  const completedCases = useMemo(
    () =>
      cases.filter((c) =>
        COMPLETED_STATUSES.includes(c.status)
      ),
    [cases]
  );

  const urgentCount = useMemo(
    () => pendingCases.filter((c) => c.is_urgent === true).length,
    [pendingCases]
  );

  const statCardBase =
    "rounded-2xl border border-zinc-800/60 bg-white/5 px-6 py-6 shadow-lg shadow-black/20 backdrop-blur-md";

  const formatLastUpdated = (d: Date | null) => {
    if (!d) return "—";
    return d.toLocaleTimeString("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  };

  return (
    <div
      className={cn(
        "flex min-h-screen flex-col bg-zinc-950",
        inter.variable
      )}
      style={{ fontFamily: "var(--font-inter), sans-serif" }}
    >
      {/* Header */}
      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-zinc-800/80 bg-zinc-950/80 px-6 py-4 backdrop-blur-md">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-zinc-50">
            Macro Station
          </h1>
          <p className="text-sm text-zinc-500">
            Gross specimens and generate blocks
          </p>
        </div>
        <p className="text-xs text-zinc-500">
          Last updated: {formatLastUpdated(lastUpdated)}
        </p>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-auto px-8 py-10">
        <div className="mx-auto max-w-5xl space-y-12">
          {/* KPI Top Bar - Glassmorphism */}
          <section className="grid grid-cols-1 gap-6 sm:grid-cols-3">
            <div
              className={cn(
                statCardBase,
                "flex flex-col gap-2"
              )}
            >
              <span className="text-xs font-medium uppercase tracking-wider text-zinc-500">
                Awaiting Grossing
              </span>
              <span className="text-4xl font-bold tracking-tight text-zinc-50">
                {pendingCases.length}
              </span>
            </div>
            <div
              className={cn(
                statCardBase,
                "flex flex-col gap-2"
              )}
            >
              <span className="text-xs font-medium uppercase tracking-wider text-zinc-500">
                Urgent
              </span>
              <span className="text-4xl font-bold tracking-tight text-red-400">
                {urgentCount}
              </span>
            </div>
            <div
              className={cn(
                statCardBase,
                "flex flex-col gap-2"
              )}
            >
              <span className="text-xs font-medium uppercase tracking-wider text-zinc-500">
                Grossing done
              </span>
              <span className="text-4xl font-bold tracking-tight text-zinc-50">
                {completedCases.length}
              </span>
            </div>
          </section>

          {/* Section A: Active Queue - High Contrast */}
          <section className="space-y-4">
            <h2 className="text-base font-semibold text-zinc-100">
              Active Queue
            </h2>
            <div className="overflow-hidden rounded-2xl border border-zinc-700 bg-zinc-900/50 backdrop-blur-md">
              {loading ? (
                <div className="flex items-center justify-center py-16">
                  <p className="text-sm text-zinc-500">Loading...</p>
                </div>
              ) : pendingCases.length === 0 ? (
                <div className="py-16 text-center text-sm text-zinc-500">
                  No cases awaiting grossing
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="border-zinc-700 bg-zinc-800/80 hover:bg-zinc-800/80">
                      <TableHead className="h-12 px-6 py-3 text-xs font-medium uppercase tracking-wider text-zinc-400">
                        ID
                      </TableHead>
                      <TableHead className="h-12 px-6 py-3 text-xs font-medium uppercase tracking-wider text-zinc-400">
                        Patient
                      </TableHead>
                      <TableHead className="h-12 px-6 py-3 text-xs font-medium uppercase tracking-wider text-zinc-400">
                        Specimen
                      </TableHead>
                      <TableHead className="h-12 px-6 py-3 text-xs font-medium uppercase tracking-wider text-zinc-400">
                        Priority
                      </TableHead>
                      <TableHead className="h-12 px-6 py-3 text-right text-xs font-medium uppercase tracking-wider text-zinc-400">
                        Action
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pendingCases.map((c) => (
                      <TableRow
                        key={c.id}
                        className={cn(
                          "border-zinc-700/80 transition-colors hover:bg-zinc-800/60",
                          c.is_urgent && "bg-red-950/20"
                        )}
                      >
                        <TableCell className="px-6 py-4 font-mono text-sm text-zinc-300">
                          {c.id}
                        </TableCell>
                        <TableCell className="px-6 py-4 font-medium text-zinc-100">
                          {c.patient_name} <DueMark dueAt={c.due_at} />
                        </TableCell>
                        <TableCell className="px-6 py-4 text-sm text-zinc-400">
                          {c.specimen_type ?? "—"}
                        </TableCell>
                        <TableCell className="px-6 py-4">
                          {c.is_urgent ? (
                            <Badge className="inline-flex items-center gap-1.5 border-0 bg-red-500/30 text-red-400 shadow-[0_0_12px_rgba(248,113,113,0.4)]">
                              <span className="size-2 rounded-full bg-red-400 animate-pulse" />
                              URGENT
                            </Badge>
                          ) : (
                            <span className="text-sm text-zinc-500">
                              Routine
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="px-6 py-4 text-right">
                          <Button
                            asChild
                            size="sm"
                            className="rounded-full bg-blue-600 px-4 font-medium text-white hover:bg-blue-500"
                          >
                            <Link href={`/macro/${c.id}`}>
                              <Play className="mr-2 size-4" />
                              Start Grossing
                            </Link>
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </div>
          </section>

          {/* Section B: Recent History - Lower Contrast */}
          <section className="space-y-4 opacity-80">
            <h2 className="flex items-center gap-2 text-base font-semibold text-zinc-500">
              <CheckCircle2 className="size-4" />
              Recent History
            </h2>
            <div className="overflow-hidden rounded-2xl border border-zinc-800/60 bg-white/5 backdrop-blur-md">
              {loading ? (
                <div className="flex items-center justify-center py-12">
                  <p className="text-sm text-zinc-500">Loading...</p>
                </div>
              ) : completedCases.length === 0 ? (
                <div className="py-12 text-center text-sm text-zinc-500">
                  No completed cases yet
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="border-zinc-800/60 bg-zinc-900/30 hover:bg-zinc-900/30">
                      <TableHead className="h-12 px-6 py-3 text-xs font-medium uppercase tracking-wider text-zinc-500">
                        ID
                      </TableHead>
                      <TableHead className="h-12 px-6 py-3 text-xs font-medium uppercase tracking-wider text-zinc-500">
                        Patient
                      </TableHead>
                      <TableHead className="h-12 px-6 py-3 text-xs font-medium uppercase tracking-wider text-zinc-500">
                        Specimen
                      </TableHead>
                      <TableHead className="h-12 px-6 py-3 text-xs font-medium uppercase tracking-wider text-zinc-500">
                        Status
                      </TableHead>
                      <TableHead className="h-12 px-6 py-3 text-right text-xs font-medium uppercase tracking-wider text-zinc-500">
                        Action
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {completedCases.map((c) => (
                      <TableRow
                        key={c.id}
                        className="border-zinc-800/40 bg-zinc-900/20 transition-colors hover:bg-zinc-800/30"
                      >
                        <TableCell className="px-6 py-3 font-mono text-sm text-zinc-500">
                          {c.id}
                        </TableCell>
                        <TableCell className="px-6 py-3 font-medium text-zinc-400">
                          {c.patient_name} <DueMark dueAt={c.due_at} />
                        </TableCell>
                        <TableCell className="px-6 py-3 text-sm text-zinc-500">
                          {c.specimen_type ?? "—"}
                        </TableCell>
                        <TableCell className="px-6 py-3">
                          <Badge className="border-0 bg-emerald-500/20 text-emerald-400">
                            {c.status === "macro_done" ? "Grossed" : "Processing"}
                          </Badge>
                        </TableCell>
                        <TableCell className="px-6 py-3 text-right">
                          <Button
                            asChild
                            variant="outline"
                            size="sm"
                            className="rounded-full border-zinc-600 bg-transparent text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                          >
                            <Link href={`/macro/${c.id}`}>
                              <Eye className="mr-2 size-4" />
                              Edit / View
                            </Link>
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
