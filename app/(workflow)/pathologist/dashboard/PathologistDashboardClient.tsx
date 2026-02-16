"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { Inter } from "next/font/google";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export interface CaseRow {
  id: string;
  patient_name: string;
  status: string;
  priority?: string | null;
  results_ready?: boolean | null;
  created_at: string;
  specimen_type?: string | null;
}

interface PathologistDashboardClientProps {
  initialCases: CaseRow[];
  doctors: { id: string; name: string }[];
}

function getSpecimenDisplay(c: CaseRow): string {
  return c.specimen_type ?? "—";
}

function getStatusLabel(status: string): string {
  const labels: Record<string, string> = {
    registered: "Registrato",
    assigned: "Assegnato",
    in_progress: "In corso",
    pending_review: "Da revisionare",
    pending_lab: "In laboratorio",
    macro_done: "Macro Completato",
    processing: "In elaborazione",
    diagnosis_pending: "In attesa diagnosi",
    reported: "Refertato",
    archived: "Archiviato",
    finalized: "Finalizzato",
  };
  return labels[status] ?? status;
}

export function PathologistDashboardClient({
  initialCases,
  doctors,
}: PathologistDashboardClientProps) {
  const [searchQuery, setSearchQuery] = useState("");

  // Strict 3 buckets (no duplicates)
  const daIniziare = useMemo(() => {
    const list = initialCases.filter(
      (c) => c.status === "assigned" || c.status === "registered"
    );
    return list;
  }, [initialCases]);

  const azioneRichiesta = useMemo(() => {
    const list = initialCases.filter(
      (c) => c.status === "in_progress" || c.status === "pending_review"
    );
    return list;
  }, [initialCases]);

  const inAttesa = useMemo(() => {
    const list = initialCases.filter((c) => c.status === "pending_lab");
    return list;
  }, [initialCases]);

  const filterBySearch = (items: CaseRow[]) => {
    if (!searchQuery.trim()) return items;
    const q = searchQuery.toLowerCase().trim();
    return items.filter(
      (c) =>
        c.patient_name.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q) ||
        getSpecimenDisplay(c).toLowerCase().includes(q)
    );
  };

  const daIniziareFiltered = filterBySearch(daIniziare);
  const azioneRichiestaFiltered = filterBySearch(azioneRichiesta);
  const inAttesaFiltered = filterBySearch(inAttesa);

  // KPI counts (real data)
  const casiAperti = daIniziare.length + azioneRichiesta.length;
  const risultatiProntiCount = initialCases.filter(
    (c) => c.results_ready === true
  ).length;
  const urgentCount = initialCases.filter(
    (c) => (c.priority ?? "").toLowerCase() === "urgent"
  ).length;

  const CaseCardComponent = ({
    caseItem,
    variant,
  }: {
    caseItem: CaseRow;
    variant: "inbox" | "action" | "parking";
  }) => {
    const isUrgent = (caseItem.priority ?? "").toLowerCase() === "urgent";
    const hasResultsReady = caseItem.results_ready === true;

    return (
      <Link
        href={`/diagnosis/${caseItem.id}`}
        className={cn(
          "block rounded-xl border p-4 transition-all hover:shadow-lg",
          variant === "inbox" &&
            "border-zinc-700 bg-zinc-800/80 text-white hover:bg-zinc-800 hover:border-zinc-600",
          variant === "action" &&
            "border-emerald-500/50 bg-emerald-500/5 shadow-[0_0_20px_rgba(16,185,129,0.15)] hover:bg-emerald-500/10 hover:border-emerald-400/60",
          variant === "parking" &&
            "border-zinc-700/80 bg-zinc-800/50 text-zinc-400 opacity-70 hover:opacity-90"
        )}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="font-semibold text-zinc-100">{caseItem.patient_name}</p>
            <p className="mt-0.5 font-mono text-xs font-normal text-zinc-500">
              {caseItem.id}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap justify-end gap-1">
            {hasResultsReady && (
              <Badge className="border-0 bg-emerald-500/20 text-emerald-400">
                🧪 Risultati Pronti
              </Badge>
            )}
            {variant === "action" && isUrgent && (
              <Badge className="border-0 bg-red-500/20 text-red-400">
                🚨 Urgente
              </Badge>
            )}
          </div>
        </div>
        <p className="mt-2 text-sm text-zinc-400">
          {getSpecimenDisplay(caseItem)}
        </p>
        <Badge
          variant="outline"
          className={cn(
            "mt-2 text-xs",
            variant === "action"
              ? "border-emerald-500/40 text-emerald-400"
              : variant === "parking"
                ? "border-zinc-600 text-zinc-500"
                : "border-zinc-600 text-zinc-400"
          )}
        >
          {getStatusLabel(caseItem.status)}
        </Badge>
      </Link>
    );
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
      <header className="flex shrink-0 items-center justify-between border-b border-zinc-800 px-6 py-4">
        <div className="flex items-center gap-2">
          <span className="text-lg font-bold text-zinc-100">Lean Lab</span>
        </div>
        <div className="flex items-center gap-3">
          <Avatar className="size-9 border border-zinc-700 bg-zinc-800">
            <AvatarFallback className="bg-zinc-700 text-xs text-zinc-200">
              {(doctors[0]?.name ?? "P")
                .split(" ")
                .map((n) => n[0])
                .join("")
                .slice(0, 2)
                .toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <span className="text-sm font-medium text-zinc-300">
            {doctors[0]?.name ?? "Dr. Pathologist"}
          </span>
        </div>
      </header>

      {/* KPI Header - The Pulse */}
      <section className="border-b border-zinc-800/80 px-6 py-6">
        <div className="grid grid-cols-3 gap-4">
          <div className="rounded-xl border border-zinc-700/80 bg-zinc-800/40 px-5 py-4 backdrop-blur-sm">
            <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">
              Casi Aperti
            </p>
            <p className="mt-1 text-3xl font-bold text-zinc-100">
              {casiAperti}
            </p>
          </div>
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-5 py-4 backdrop-blur-sm">
            <p className="text-xs font-medium uppercase tracking-wider text-emerald-400/90">
              Risultati Pronti
            </p>
            <p className="mt-1 text-3xl font-bold text-emerald-400">
              {risultatiProntiCount}
            </p>
          </div>
          <div className="rounded-xl border border-zinc-700/80 bg-zinc-800/40 px-5 py-4 backdrop-blur-sm">
            <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">
              Urgenze
            </p>
            <p className="mt-1 text-3xl font-bold text-zinc-100">
              {urgentCount}
            </p>
          </div>
        </div>
      </section>

      {/* Hero Search */}
      <section className="flex flex-col items-center justify-center px-6 py-8">
        <div className="relative w-full max-w-2xl">
          <Search className="absolute left-4 top-1/2 size-5 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            placeholder="🔍 Cerca Paziente, ID Caso o Codice a Barre..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-xl border border-zinc-700 bg-zinc-900/80 py-3 pl-12 pr-4 text-zinc-100 placeholder:text-zinc-500 focus:border-blue-500/50 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
        </div>
      </section>

      {/* Smart Workflow Grid */}
      <section className="flex-1 px-6 pb-24">
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Column 1: Da Iniziare */}
          <div className="flex flex-col gap-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
              Da Iniziare
            </h2>
            <div className="flex flex-col gap-3">
              {daIniziareFiltered.map((c) => (
                <CaseCardComponent key={c.id} caseItem={c} variant="inbox" />
              ))}
              {daIniziareFiltered.length === 0 && (
                <p className="rounded-xl border border-dashed border-zinc-700 bg-zinc-800/30 py-8 text-center text-sm text-zinc-500">
                  Nessun caso
                </p>
              )}
            </div>
          </div>

          {/* Column 2: Azione Richiesta */}
          <div className="flex flex-col gap-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-emerald-400">
              ⚡ Azione Richiesta / Risultati Pronti
            </h2>
            <div className="flex flex-col gap-3">
              {azioneRichiestaFiltered.map((c) => (
                <CaseCardComponent key={c.id} caseItem={c} variant="action" />
              ))}
              {azioneRichiestaFiltered.length === 0 && (
                <p className="rounded-xl border border-dashed border-emerald-500/30 bg-emerald-500/5 py-8 text-center text-sm text-zinc-500">
                  Nessun caso
                </p>
              )}
            </div>
          </div>

          {/* Column 3: In Attesa / Laboratorio */}
          <div className="flex flex-col gap-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-500">
              In Attesa / Laboratorio
            </h2>
            <div className="flex flex-col gap-3">
              {inAttesaFiltered.map((c) => (
                <CaseCardComponent key={c.id} caseItem={c} variant="parking" />
              ))}
              {inAttesaFiltered.length === 0 && (
                <p className="rounded-xl border border-dashed border-zinc-700 bg-zinc-800/30 py-8 text-center text-sm text-zinc-500">
                  Nessun caso
                </p>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
