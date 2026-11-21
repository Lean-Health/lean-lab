"use client";

import { useEffect, useMemo, useState } from "react";
import { Plus, Pencil, AlertTriangle, Trash2 } from "lucide-react";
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
import { DueMark } from "@/components/workflow/DueMark";
import { supabase } from "@/lib/supabase";
import { NewCaseSheet } from "@/components/workflow/NewCaseSheet";
import {
  accessionStatusCounts,
  isInAccessionWindow,
  matchesAccessionSearch,
  type AccessionWindow,
} from "@/core/domain/demo-flow";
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

interface SpecimenRow {
  id: string;
  label: string;
  description?: string | null;
}

interface CaseWithSpecimens {
  id: string;
  patient_name: string;
  status: CaseStatus;
  specimen_type: string | null;
  dob?: string | null;
  is_urgent?: boolean;
  request_url?: string | null;
  clinical_info?: string | null;
  origin?: string | null;
  created_at?: string | null;
  due_at?: string | null;
  specimens?: SpecimenRow[];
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

function calculateAge(dob: string | null | undefined): number | null {
  if (!dob) return null;
  const birth = new Date(dob);
  const today = new Date();
  if (isNaN(birth.getTime())) return null;
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
  return age;
}

function getSpecimenDisplay(c: CaseWithSpecimens): string {
  const specs = c.specimens ?? [];
  if (specs.length === 0) return "—";
  const labels = specs.map((s) => s.label).filter(Boolean);
  return labels.length > 0 ? labels.join(", ") : "—";
}

function getSpecimenCount(c: CaseWithSpecimens): number {
  return (c.specimens ?? []).length;
}

function getStatusLabel(status: CaseStatus): string {
  const labels: Record<string, string> = {
    registered: "Registered",
    macro_done: "Macro",
    processing: "Processing",
    diagnosis_pending: "Pending",
    reported: "Reported",
    archived: "Archived",
    finalized: "Finalized",
  };
  return labels[status] ?? status;
}

export default function AcceptanceStationPage() {
  const [cases, setCases] = useState<CaseWithSpecimens[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [windowFilter, setWindowFilter] = useState<AccessionWindow>("today");
  const [query, setQuery] = useState("");
  const [editingCase, setEditingCase] = useState<CaseWithSpecimens | null>(null);

  const loadCases = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("cases")
      .select("*, specimens(id, label, description)")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("❌ SUPABASE LOAD ERROR:", JSON.stringify(error, null, 2));
      setCases([]);
    } else {
      setCases((data ?? []) as CaseWithSpecimens[]);
    }
    setLoading(false);
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadCases();
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const handleSave = () => {
    setToast(editingCase ? "✅ Case updated successfully" : "✅ Case registered successfully");
    setTimeout(() => setToast(null), 3000);
    setEditingCase(null);
    loadCases();
  };

  const openForEdit = (c: CaseWithSpecimens) => {
    setEditingCase(c);
    setIsSheetOpen(true);
  };

  const openForNew = () => {
    setEditingCase(null);
    setIsSheetOpen(true);
  };

  const closeSheet = () => {
    setIsSheetOpen(false);
    setEditingCase(null);
  };

  const visibleCases = useMemo(
    () =>
      cases.filter(
        (c) =>
          isInAccessionWindow(c.created_at, windowFilter, new Date()) &&
          matchesAccessionSearch(c, query)
      ),
    [cases, query, windowFilter]
  );
  const statusCounts = useMemo(() => accessionStatusCounts(visibleCases), [visibleCases]);
  const windowLabel = windowFilter === "today" ? "today" : windowFilter === "week" ? "this week" : "the archive";

  const handleDeleteCase = async (caseId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const confirmed = window.confirm("Are you sure you want to delete this case? This action cannot be undone.");
    if (!confirmed) return;
    const { error } = await supabase.from("cases").delete().eq("id", caseId);
    if (error) {
      console.error("Delete case error:", JSON.stringify(error, null, 2));
      setToast("❌ Failed to delete case");
      setTimeout(() => setToast(null), 3000);
      return;
    }
    setToast("✅ Case deleted");
    setTimeout(() => setToast(null), 3000);
    loadCases();
  };

  return (
    <div
      className={cn(
        "flex min-h-full flex-col bg-zinc-950",
        inter.variable
      )}
      style={{ fontFamily: "var(--font-inter), sans-serif" }}
    >
      {/* Fixed Header - Glassmorphism */}
      <header className="sticky top-0 z-40 border-b border-zinc-800/80 bg-zinc-950/90 px-5 py-4 backdrop-blur-md">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-xl font-bold tracking-tight text-zinc-50">
            Accessioning
          </h1>
          <Button
            onClick={openForNew}
            className="h-10 shrink-0 rounded-full bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-500"
          >
            <Plus className="mr-2 size-4" />
            New Case
          </Button>
        </div>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Name, case or specimen"
            aria-label="Search accessioned cases"
            className="h-10 w-full rounded-full border border-zinc-700 bg-zinc-900 px-4 text-sm text-zinc-100 placeholder:text-zinc-500 sm:max-w-xs"
          />
          <div className="grid grid-cols-3 gap-2 sm:flex">
            {(["today", "week", "all"] as const).map((value) => (
              <Button
                key={value}
                type="button"
                variant="outline"
                aria-pressed={windowFilter === value}
                onClick={() => setWindowFilter(value)}
                className={cn(
                  "h-10 rounded-full border-zinc-700 bg-transparent text-zinc-200 hover:bg-zinc-800",
                  windowFilter === value && "border-blue-500 bg-blue-600/20 text-white"
                )}
              >
                {value === "today" ? "Today" : value === "week" ? "This week" : "All"}
              </Button>
            ))}
          </div>
        </div>
      </header>

      {/* Case list */}
      <main className="min-w-0 flex-1 overflow-auto px-6 py-6">
        <div className="w-full pr-4">
          {!loading && (
            <div className="mb-4 flex flex-wrap gap-2" aria-label={`Cases ${windowLabel}`}>
              {statusCounts.length === 0 ? (
                <span className="rounded-full border border-zinc-800 px-3 py-1 text-xs text-zinc-500">
                  0 cases {windowLabel}
                </span>
              ) : (
                statusCounts.map((row) => (
                  <span
                    key={row.status}
                    className="rounded-full border border-zinc-700 bg-zinc-900 px-3 py-1 text-xs text-zinc-300"
                  >
                    {getStatusLabel(row.status as CaseStatus)} {row.count}
                  </span>
                ))
              )}
            </div>
          )}
          {loading ? (
            <div className="flex items-center justify-center py-24">
              <p className="text-sm text-zinc-500">Loading cases...</p>
            </div>
          ) : visibleCases.length === 0 ? (
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/30 py-24 text-center">
              <p className="text-zinc-500">
                {query.trim()
                  ? `No cases match “${query.trim()}” for ${windowLabel}.`
                  : windowFilter === "all"
                    ? "No cases found. Click \"New Case (+)\" to start."
                    : `No cases registered ${windowLabel}. Switch window, or register a new one.`}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-zinc-800 bg-zinc-900/30 pr-2" role="region" aria-label="Cases table">
              <Table className="min-w-[920px]">
                <TableHeader>
                  <TableRow className="border-zinc-800 bg-zinc-900/80 hover:bg-zinc-900/80">
                    <TableHead className="h-14 px-6 py-4 text-xs font-medium uppercase tracking-wider text-zinc-400">
                      ID
                    </TableHead>
                    <TableHead className="h-14 px-6 py-4 text-xs font-medium uppercase tracking-wider text-zinc-400">
                      Patient
                    </TableHead>
                    <TableHead className="h-14 px-6 py-4 text-xs font-medium uppercase tracking-wider text-zinc-400">
                      Birth Date
                    </TableHead>
                    <TableHead className="h-14 px-6 py-4 text-xs font-medium uppercase tracking-wider text-zinc-400">
                      Age
                    </TableHead>
                    <TableHead className="h-14 px-6 py-4 text-xs font-medium uppercase tracking-wider text-zinc-400">
                      Specimen
                    </TableHead>
                    <TableHead className="h-14 px-6 py-4 text-xs font-medium uppercase tracking-wider text-zinc-400">
                      Status
                    </TableHead>
                    <TableHead className="h-14 px-6 py-4 text-xs font-medium uppercase tracking-wider text-zinc-400">
                      Specimens
                    </TableHead>
                    <TableHead className="h-14 px-6 py-4 text-xs font-medium uppercase tracking-wider text-zinc-400">
                      Urgent
                    </TableHead>
                    <TableHead className="h-14 w-[150px] min-w-[150px] shrink-0 px-6 py-4 text-right text-xs font-medium uppercase tracking-wider text-zinc-400 whitespace-nowrap">
                      Actions
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visibleCases.map((c) => (
                    <TableRow
                      key={c.id}
                      className="group cursor-pointer border-zinc-800/60 bg-zinc-900/50 transition-colors hover:bg-zinc-800"
                      onClick={() => openForEdit(c)}
                    >
                      <TableCell className="px-6 py-4 font-mono text-sm text-zinc-300">
                        {c.id}
                      </TableCell>
                      <TableCell className="px-6 py-4 font-semibold text-zinc-100">
                        {c.patient_name} <DueMark dueAt={c.due_at} />
                      </TableCell>
                      <TableCell className="px-6 py-4 text-sm text-zinc-400">
                        {formatDob(c.dob)}
                      </TableCell>
                      <TableCell className="px-6 py-4 text-sm text-zinc-400">
                        {calculateAge(c.dob) != null
                          ? `${calculateAge(c.dob)} y`
                          : "—"}
                      </TableCell>
                      <TableCell className="px-6 py-4 text-sm text-zinc-400">
                        {c.specimen_type ?? "—"}
                      </TableCell>
                      <TableCell className="px-6 py-4">
                        <Badge className="border-0 bg-blue-500/20 text-blue-400">
                          {getStatusLabel(c.status)}
                        </Badge>
                      </TableCell>
                      <TableCell className="px-6 py-4 text-sm text-zinc-400">
                        {getSpecimenDisplay(c)} ({getSpecimenCount(c)})
                      </TableCell>
                      <TableCell className="px-6 py-4">
                        {c.is_urgent ? (
                          <Badge
                            variant="destructive"
                            className="inline-flex items-center gap-1 border-0 bg-red-500/20 text-red-400"
                          >
                            <AlertTriangle className="size-3" />
                            Urgent
                          </Badge>
                        ) : (
                          "—"
                        )}
                      </TableCell>
                      <TableCell
                        className="w-[150px] min-w-[150px] shrink-0 px-6 py-4 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openForEdit(c)}
                            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm text-blue-400 transition-colors hover:bg-blue-500/20 hover:text-blue-300"
                          >
                            <Pencil className="size-4 shrink-0" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleDeleteCase(c.id, e)}
                            className="inline-flex items-center justify-center rounded-lg p-2 text-red-400 transition-colors hover:bg-red-900/20 hover:text-red-300"
                            title="Delete case"
                          >
                            <Trash2 className="size-4 shrink-0" />
                          </button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </div>
      </main>

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-24 left-1/2 z-[110] -translate-x-1/2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-semibold text-white shadow-xl">
          {toast}
        </div>
      )}

      <NewCaseSheet
        isOpen={isSheetOpen}
        onClose={closeSheet}
        onSave={handleSave}
        existingCase={
          editingCase
            ? {
                id: editingCase.id,
                patient_name: editingCase.patient_name,
                dob: editingCase.dob,
                specimen_type: editingCase.specimen_type,
                specimens: editingCase.specimens?.map((s) => ({
                  id: s.id,
                  label: s.label,
                  description: s.description,
                })),
                request_url: editingCase.request_url,
                clinical_info: editingCase.clinical_info,
                origin: editingCase.origin,
                is_urgent: editingCase.is_urgent,
              }
            : null
        }
      />
    </div>
  );
}
