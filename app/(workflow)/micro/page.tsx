"use client";

import { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { CheckCircle2, Eye, Printer } from "lucide-react";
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
import { cn } from "@/lib/utils";
import { supabase } from "@/lib/supabase";
import { Inter } from "next/font/google";
import { DueMark } from "@/components/workflow/DueMark";
import { LabScanBar } from "@/components/workflow/LabScanBar";
import { isOnLabWorklist, labWorklistBadge } from "@/core/domain/demo-flow";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

type CaseStatus =
  | "registered"
  | "macro_done"
  | "processing"
  | "diagnosis_pending"
  | "reported"
  | "archived"
  | "finalized";

interface SlideRow {
  id: string;
  block_id: string;
  status: string;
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
  specimen_type: string | null;
  created_at: string;
  due_at?: string | null;
  assigned_pathologist?: string | null;
  specimens?: SpecimenRow[];
}

export default function MicroStationPage() {
  const [cases, setCases] = useState<CaseRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const loadCases = async (silent = false) => {
    if (!silent) setLoading(true);
    const { data, error } = await supabase
      .from("cases")
      .select("id, patient_name, status, specimen_type, created_at, due_at, assigned_pathologist, specimens(id, blocks(id, slides(id, block_id, status)))")
      .in("status", ["macro_done", "processing", "diagnosis_pending"])
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Micro load error:", JSON.stringify(error, null, 2));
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
    const timer = setInterval(() => loadCases(true), 2000);
    return () => {
      window.clearTimeout(first);
      clearInterval(timer);
    };
  }, []);

  const pendingSlides = (c: CaseRow): number => {
    const slides =
      c.specimens?.flatMap((s) =>
        (s.blocks ?? []).flatMap((b) => b.slides ?? [])
      ) ?? [];
    return slides.filter((s) => s.status === "pending").length;
  };

  const activeQueue = useMemo(() => {
    const visible = cases.filter((c) =>
      isOnLabWorklist({ status: c.status, pendingSlides: pendingSlides(c) })
    );
    return [
      ...visible.filter((c) => c.status === "processing"),
      ...visible.filter((c) => c.status !== "processing"),
    ];
  }, [cases]);

  const completedToday = useMemo(
    () => cases.filter((c) => c.status === "diagnosis_pending"),
    [cases]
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
            Lab
          </h1>
          <p className="text-sm text-zinc-500">
            Cut slides and print QR labels
          </p>
        </div>
        <p className="text-xs text-zinc-500">
          Last updated: {formatLastUpdated(lastUpdated)}
        </p>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-auto px-8 py-10">
        <div className="mx-auto max-w-5xl space-y-12">
          <LabScanBar />
          {/* KPI Top Bar */}
          <section className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <div className={cn(statCardBase, "flex flex-col gap-2")}>
              <span className="text-xs font-medium uppercase tracking-wider text-zinc-500">
                Active Queue
              </span>
              <span className="text-4xl font-bold tracking-tight text-zinc-50">
                {activeQueue.length}
              </span>
            </div>
            <div className={cn(statCardBase, "flex flex-col gap-2")}>
              <span className="text-xs font-medium uppercase tracking-wider text-zinc-500">
                Ready for diagnosis
              </span>
              <span className="text-4xl font-bold tracking-tight text-zinc-50">
                {completedToday.length}
              </span>
            </div>
          </section>

          {/* Active Queue */}
          <section className="space-y-4">
            <h2 className="text-base font-semibold text-zinc-100">
              Active Queue
            </h2>
            <div className="overflow-hidden rounded-2xl border border-zinc-700 bg-zinc-900/50 backdrop-blur-md">
              {loading ? (
                <div className="flex items-center justify-center py-16">
                  <p className="text-sm text-zinc-500">Loading...</p>
                </div>
              ) : activeQueue.length === 0 ? (
                <div className="py-16 text-center text-sm text-zinc-500">
                  No cases awaiting slide processing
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
                        Status
                      </TableHead>
                      <TableHead className="h-12 px-6 py-3 text-right text-xs font-medium uppercase tracking-wider text-zinc-400">
                        Action
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {activeQueue.map((c) => (
                      <TableRow
                        key={c.id}
                        className="border-zinc-700/80 transition-colors hover:bg-zinc-800/60"
                      >
                        <TableCell className="px-6 py-4 font-mono text-sm text-zinc-300">
                          {c.id}
                        </TableCell>
                        <TableCell className="px-6 py-4 font-medium text-zinc-100">
                          {c.patient_name || c.id} <DueMark dueAt={c.due_at} />
                        </TableCell>
                        <TableCell className="px-6 py-4 text-sm text-zinc-400">
                          {c.specimen_type ?? "—"}
                        </TableCell>
                        <TableCell className="px-6 py-4">
                          {labWorklistBadge({
                            status: c.status,
                            assigned: Boolean(c.assigned_pathologist),
                          }) === "additional" ? (
                            <Badge className="rounded-full bg-amber-500/30 text-amber-300 border-amber-500/50">
                              Additional Request
                            </Badge>
                          ) : labWorklistBadge({
                            status: c.status,
                            assigned: Boolean(c.assigned_pathologist),
                          }) === "new" ? (
                            <Badge className="rounded-full bg-amber-500/20 text-amber-400 border-amber-500/40">
                              New Request
                            </Badge>
                          ) : (
                            <span className="text-xs text-zinc-500">Awaiting</span>
                          )}
                        </TableCell>
                        <TableCell className="px-6 py-4 text-right">
                          <Button
                            asChild
                            size="sm"
                            className="rounded-full bg-blue-600 px-4 font-medium text-white hover:bg-blue-500"
                          >
                            <Link href={`/micro/${c.id}`}>
                              <Printer className="mr-2 size-4" />
                              Process Slides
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

          {/* Recent History */}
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
              ) : completedToday.length === 0 ? (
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
                      <TableHead className="h-12 px-6 py-3 text-right text-xs font-medium uppercase tracking-wider text-zinc-500">
                        Action
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {completedToday.map((c) => (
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
                        <TableCell className="px-6 py-3 text-right">
                          <Button
                            asChild
                            variant="outline"
                            size="sm"
                            className="rounded-full border-zinc-600 bg-transparent text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                          >
                            <Link href={`/micro/${c.id}`}>
                              <Eye className="mr-2 size-4" />
                              View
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
