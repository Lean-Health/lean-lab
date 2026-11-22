"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { DueMark } from "@/components/workflow/DueMark";
import { cn } from "@/lib/utils";
import {
  Search,
  Inbox,
  Microscope,
  Stethoscope,
  CheckCircle2,
  Loader2,
  LogOut,
} from "lucide-react";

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
  dob?: string | null;
  assigned_pathologist?: string | null;
  due_at?: string | null;
}

function getStatusDisplay(status: CaseStatus): {
  label: string;
  icon: React.ElementType;
  className: string;
} {
  switch (status) {
    case "registered":
      return {
        label: "Awaiting Macro",
        icon: Inbox,
        className: "bg-amber-500/20 text-amber-300 border-amber-500/30",
      };
    case "macro_done":
      return {
        label: "Awaiting Lab",
        icon: Microscope,
        className: "bg-blue-500/20 text-blue-300 border-blue-500/30",
      };
    case "processing":
    case "diagnosis_pending":
      return {
        label: "With Pathologist",
        icon: Stethoscope,
        className: "bg-violet-500/20 text-violet-300 border-violet-500/30",
      };
    case "reported":
    case "archived":
    case "finalized":
      return {
        label: "Completed",
        icon: CheckCircle2,
        className: "bg-emerald-500/20 text-emerald-300 border-emerald-500/30",
      };
    default:
      return {
        label: status,
        icon: Inbox,
        className: "bg-zinc-500/20 text-zinc-300 border-zinc-500/30",
      };
  }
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

const DEBOUNCE_MS = 300;

export default function LandingPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedTerm, setDebouncedTerm] = useState("");
  const [results, setResults] = useState<CaseRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState("");
  const [roleLabel, setRoleLabel] = useState("");

  useEffect(() => {
    let ignore = false;
    fetch("/api/session")
      .then((response) => response.json())
      .then((body) => {
        if (ignore) return;
        setName(typeof body.session?.name === "string" ? body.session.name : "");
        const role = body.session?.role;
        setRoleLabel(typeof role === "string" && role.length > 0 ? role.charAt(0).toUpperCase() + role.slice(1) : "");
      })
      .catch(() => undefined);
    return () => {
      ignore = true;
    };
  }, []);

  const signOut = () => {
    void fetch("/api/session", { method: "DELETE" }).then(() => {
      window.location.href = "/login";
    });
  };

  useEffect(() => {
    const t = setTimeout(() => setDebouncedTerm(searchTerm.trim()), DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [searchTerm]);

  const search = useCallback(async () => {
    if (!debouncedTerm) {
      setResults([]);
      return;
    }
    setLoading(true);
    const { data, error } = await supabase
      .from("cases")
      .select("id, patient_name, status, dob, assigned_pathologist, due_at")
      .or(`id.ilike.%${debouncedTerm}%,patient_name.ilike.%${debouncedTerm}%`)
      .order("created_at", { ascending: false })
      .limit(20);

    if (error) {
      console.error("Search error:", JSON.stringify(error, null, 2));
      setResults([]);
    } else {
      setResults((data ?? []) as CaseRow[]);
    }
    setLoading(false);
  }, [debouncedTerm]);

  useEffect(() => {
    const first = window.setTimeout(() => {
      void search();
    }, 0);
    return () => window.clearTimeout(first);
  }, [search]);

  return (
    <div className="flex min-h-full flex-col bg-zinc-950">
      <header className="flex items-center justify-between border-b border-zinc-800/80 px-6 py-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-zinc-50">
            {name ? `Welcome back, ${name}` : "Welcome back"}
          </h1>
          <p className="text-sm text-zinc-500">{roleLabel}</p>
        </div>
        <button
          type="button"
          onClick={signOut}
          className="inline-flex items-center rounded-full px-3 py-1.5 text-sm text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
        >
          <LogOut className="mr-2 size-4" />
          Sign out
        </button>
      </header>
      <div className="mx-auto w-full max-w-2xl px-6 pt-16">
        <div className="mb-12 text-center">
          <p className="bg-gradient-to-r from-zinc-100 via-zinc-200 to-zinc-100 bg-clip-text text-4xl font-bold tracking-tight text-transparent drop-shadow-[0_0_24px_rgba(255,255,255,0.15)]">
            LeanLab
          </p>
          <p className="mt-2 text-sm text-zinc-500">
            Pathology OS
          </p>
        </div>

        {/* Search Bar */}
        <div className="relative">
          <div className="flex items-center gap-3 rounded-2xl border border-zinc-700/80 bg-white/5 px-6 py-4 shadow-xl backdrop-blur-xl transition-all focus-within:border-zinc-500 focus-within:bg-white/10 focus-within:shadow-[0_0_24px_rgba(255,255,255,0.06)]">
            {loading ? (
              <Loader2 className="size-6 shrink-0 animate-spin text-zinc-400" />
            ) : (
              <Search className="size-6 shrink-0 text-zinc-400" />
            )}
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by Case ID or Patient Name..."
              className="flex-1 bg-transparent text-lg text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
              autoFocus
            />
          </div>
        </div>

        {/* Results */}
        <div className="mt-8 space-y-3">
          {debouncedTerm && results.length === 0 && !loading && (
            <p className="text-center text-sm text-zinc-500">
              No cases found.
            </p>
          )}
          {!debouncedTerm && (
            <p className="text-center text-sm text-zinc-500">
              Start typing to search.
            </p>
          )}
          {results.map((c) => {
            const { label, icon: Icon, className } = getStatusDisplay(c.status);
            return (
              <Link
                key={c.id}
                href={`/diagnosis/${c.id}`}
                className="block rounded-2xl border border-zinc-700/60 bg-white/5 p-5 transition-all hover:border-zinc-600 hover:bg-white/10 hover:shadow-lg"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 shrink">
                    <p className="font-mono text-sm font-medium text-zinc-400">
                      {c.id}
                    </p>
                    <p className="mt-1 text-lg font-semibold text-zinc-100">
                      {c.patient_name} <DueMark dueAt={c.due_at} />
                    </p>
                    <p className="mt-1 text-sm text-zinc-500">
                      DOB: {formatDob(c.dob)}
                    </p>
                    {c.assigned_pathologist && (
                      <p className="mt-2 text-xs text-zinc-400">
                        Assigned to {c.assigned_pathologist}
                      </p>
                    )}
                  </div>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium",
                      className
                    )}
                  >
                    <Icon className="size-3.5" />
                    {label}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
