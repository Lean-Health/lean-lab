"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Pencil } from "lucide-react";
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
import { NewCaseSheet } from "@/components/workflow/NewCaseSheet";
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

interface BlockCount {
  count: number;
}

interface CaseWithBlocks {
  id: string;
  patient_name: string;
  status: CaseStatus;
  specimen_type: string | null;
  blocks?: BlockCount[] | { id: string }[] | number;
}

function getCassetteCount(c: CaseWithBlocks): number {
  const blocks = c.blocks;
  if (blocks == null) return 0;
  if (typeof blocks === "number") return blocks;
  if (!Array.isArray(blocks)) return 0;
  const first = blocks[0] as BlockCount | undefined;
  if (first && typeof first === "object" && "count" in first) {
    return (first as BlockCount).count;
  }
  return blocks.length;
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
  const [cases, setCases] = useState<CaseWithBlocks[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [isSheetOpen, setIsSheetOpen] = useState(false);

  const loadCases = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("cases")
      .select("*, blocks(count)")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("❌ SUPABASE LOAD ERROR:", JSON.stringify(error, null, 2));
      setCases([]);
    } else {
      setCases((data ?? []) as CaseWithBlocks[]);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadCases();
  }, []);

  const handleSave = () => {
    setToast("✅ Case registered successfully");
    setTimeout(() => setToast(null), 3000);
    loadCases();
  };

  return (
    <div
      className={cn(
        "flex min-h-screen flex-col bg-zinc-950",
        inter.variable
      )}
      style={{ fontFamily: "var(--font-inter), sans-serif" }}
    >
      {/* Fixed Header - Glassmorphism */}
      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-zinc-800/80 bg-zinc-950/80 px-6 py-4 backdrop-blur-md">
        <h1 className="text-xl font-bold tracking-tight text-zinc-50">
          Acceptance
        </h1>
        <Button
          onClick={() => setIsSheetOpen(true)}
          className="rounded-full bg-blue-600 px-6 py-5 text-base font-semibold text-white shadow-lg shadow-blue-600/30 transition-all hover:bg-blue-500 hover:shadow-blue-600/40"
        >
          <Plus className="mr-2 size-5" />
          New Case (+)
        </Button>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-auto px-6 py-6">
        <div className="mx-auto max-w-6xl">
          {loading ? (
            <div className="flex items-center justify-center py-24">
              <p className="text-sm text-zinc-500">Loading cases...</p>
            </div>
          ) : cases.length === 0 ? (
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/30 py-24 text-center">
              <p className="text-zinc-500">
                No cases found. Click &quot;New Case (+)&quot; to start.
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/30">
              <Table>
                <TableHeader>
                  <TableRow className="border-zinc-800 bg-zinc-900/80 hover:bg-zinc-900/80">
                    <TableHead className="h-14 px-6 py-4 text-xs font-medium uppercase tracking-wider text-zinc-400">
                      ID
                    </TableHead>
                    <TableHead className="h-14 px-6 py-4 text-xs font-medium uppercase tracking-wider text-zinc-400">
                      Patient
                    </TableHead>
                    <TableHead className="h-14 px-6 py-4 text-xs font-medium uppercase tracking-wider text-zinc-400">
                      Specimen
                    </TableHead>
                    <TableHead className="h-14 px-6 py-4 text-xs font-medium uppercase tracking-wider text-zinc-400">
                      Status
                    </TableHead>
                    <TableHead className="h-14 px-6 py-4 text-xs font-medium uppercase tracking-wider text-zinc-400">
                      Blocks
                    </TableHead>
                    <TableHead className="h-14 px-6 py-4 text-right text-xs font-medium uppercase tracking-wider text-zinc-400">
                      Actions
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {cases.map((c) => (
                    <TableRow
                      key={c.id}
                      className="border-zinc-800/60 bg-zinc-900/50 transition-colors hover:bg-zinc-800"
                    >
                      <TableCell className="px-6 py-4 font-mono text-sm text-zinc-300">
                        {c.id}
                      </TableCell>
                      <TableCell className="px-6 py-4 font-semibold text-zinc-100">
                        {c.patient_name}
                      </TableCell>
                      <TableCell className="px-6 py-4 text-sm text-zinc-400">
                        {c.specimen_type ?? "—"}
                      </TableCell>
                      <TableCell className="px-6 py-4">
                        <Badge className="border-0 bg-blue-500/20 text-blue-400">
                          {getStatusLabel(c.status)}
                        </Badge>
                      </TableCell>
                      <TableCell className="px-6 py-4 font-mono text-sm text-zinc-400">
                        {getCassetteCount(c)}
                      </TableCell>
                      <TableCell className="px-6 py-4 text-right">
                        <Link
                          href={`/diagnosis/${c.id}`}
                          className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-100"
                        >
                          <Pencil className="size-4" />
                          Open
                        </Link>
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
        onClose={() => setIsSheetOpen(false)}
        onSave={handleSave}
      />
    </div>
  );
}
