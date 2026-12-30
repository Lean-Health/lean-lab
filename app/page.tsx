"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { DueMark } from "@/components/workflow/DueMark";
import { cn } from "@/lib/utils";
import { isRole, type Role } from "@/core/domain/foundation";
import { caseHrefForRole, homeWorkForRole, type HomeCase, type HomeReason } from "@/lib/home-work";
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

interface CaseRow extends HomeCase {
  status: CaseStatus;
  dob?: string | null;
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

function reasonLabel(reason: HomeReason): string {
  if (reason === "late") return "Late";
  if (reason === "urgent") return "Urgent";
  if (reason === "held") return "Held";
  if (reason === "due") return "Due soon";
  return "Open";
}

const DEBOUNCE_MS = 300;

export default function LandingPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedTerm, setDebouncedTerm] = useState("");
  const [results, setResults] = useState<CaseRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState("");
  const [role, setRole] = useState<Role | null>(null);
  const [roleLabel, setRoleLabel] = useState("");
  const [cases, setCases] = useState<HomeCase[]>([]);
  const [workLoading, setWorkLoading] = useState(true);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let ignore = false;
    fetch("/api/session")
      .then((response) => response.json())
      .then((body) => {
        if (ignore) return;
        setName(typeof body.session?.name === "string" ? body.session.name : "");
        const nextRole = body.session?.role;
        if (typeof nextRole === "string" && isRole(nextRole)) {
          setRole(nextRole);
          setRoleLabel(nextRole.charAt(0).toUpperCase() + nextRole.slice(1));
        }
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

  useEffect(() => {
    const blurSearch = () => {
      if (document.activeElement === searchRef.current) searchRef.current?.blur();
    };
    blurSearch();
    const first = window.setTimeout(blurSearch, 0);
    return () => window.clearTimeout(first);
  }, []);

  const loadWork = useCallback(async () => {
    setWorkLoading(true);
    const { data, error } = await supabase
      .from("cases")
      .select("id, patient_name, status, assigned_pathologist, is_urgent, due_at, billing_status, created_at")
      .order("created_at", { ascending: false });
    if (error) {
      console.error("Home work error:", JSON.stringify(error, null, 2));
      setCases([]);
    } else {
      setCases((data ?? []) as HomeCase[]);
    }
    setWorkLoading(false);
  }, []);

  useEffect(() => {
    const first = window.setTimeout(() => {
      void loadWork();
    }, 0);
    return () => window.clearTimeout(first);
  }, [loadWork]);

  const search = useCallback(async () => {
    if (!debouncedTerm) {
      setResults([]);
      return;
    }
    setLoading(true);
    const hideIdentity = role === "technician" || role === "coordinator";
    const filter = hideIdentity
      ? `id.ilike.%${debouncedTerm}%`
      : `id.ilike.%${debouncedTerm}%,patient_name.ilike.%${debouncedTerm}%`;
    const { data, error } = await supabase
      .from("cases")
      .select("id, patient_name, status, dob, assigned_pathologist, due_at, is_urgent, billing_status, created_at")
      .or(filter)
      .order("created_at", { ascending: false })
      .limit(20);

    if (error) {
      console.error("Search error:", JSON.stringify(error, null, 2));
      setResults([]);
    } else {
      setResults((data ?? []) as CaseRow[]);
    }
    setLoading(false);
  }, [debouncedTerm, role]);

  useEffect(() => {
    const first = window.setTimeout(() => {
      void search();
    }, 0);
    return () => window.clearTimeout(first);
  }, [search]);

  const work = role ? homeWorkForRole(role, name, cases, new Date()) : null;
  const hideIdentity = work?.hideIdentity ?? false;

  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto bg-zinc-950">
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
      <div className="mx-auto w-full max-w-2xl px-6 pt-10 pb-24">
        <div className="mb-8 text-center">
          <p className="bg-gradient-to-r from-zinc-100 via-zinc-200 to-zinc-100 bg-clip-text text-3xl font-bold tracking-tight text-transparent drop-shadow-[0_0_24px_rgba(255,255,255,0.15)]">
            LeanLab
          </p>
          <p className="mt-1 text-sm text-zinc-500">
            Pathology OS
          </p>
        </div>

        <div className="relative">
          <div className="flex items-center gap-3 rounded-2xl border border-zinc-700/80 bg-white/5 px-6 py-4 shadow-xl backdrop-blur-xl transition-all focus-within:border-zinc-500 focus-within:bg-white/10 focus-within:shadow-[0_0_24px_rgba(255,255,255,0.06)]">
            {loading ? (
              <Loader2 className="size-6 shrink-0 animate-spin text-zinc-400" />
            ) : (
              <Search className="size-6 shrink-0 text-zinc-400" />
            )}
            <input
              ref={searchRef}
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={hideIdentity ? "Search by Case ID..." : "Search by Case ID or Patient Name..."}
              autoComplete="off"
              autoFocus={false}
              className="flex-1 bg-transparent text-lg text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
            />
          </div>
        </div>

        {debouncedTerm ? (
        <div className="mt-8 space-y-3">
          {results.length === 0 && !loading && (
            <p className="text-center text-sm text-zinc-500">
              No cases found.
            </p>
          )}
          {results.map((c) => {
            const { label, icon: Icon, className } = getStatusDisplay(c.status);
            const href = role ? caseHrefForRole(role, c) : "/";
            return (
              <Link
                key={c.id}
                href={href}
                className="block rounded-2xl border border-zinc-700/60 bg-white/5 p-5 transition-all hover:border-zinc-600 hover:bg-white/10 hover:shadow-lg"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 shrink">
                    <p className="font-mono text-sm font-medium text-zinc-400">
                      {c.id} <DueMark dueAt={c.due_at} />
                    </p>
                    <p className="mt-1 text-lg font-semibold text-zinc-100">
                      {hideIdentity ? label : c.patient_name}
                    </p>
                    {!hideIdentity && (
                      <p className="mt-1 text-sm text-zinc-500">
                        DOB: {formatDob(c.dob)}
                      </p>
                    )}
                    {c.assigned_pathologist && !hideIdentity && (
                      <p className="mt-2 text-xs text-zinc-400">
                        Assigned to {c.assigned_pathologist}
                      </p>
                    )}
                  </div>
                  {!hideIdentity && (
                    <span
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium",
                        className
                      )}
                    >
                      <Icon className="size-3.5" />
                      {label}
                    </span>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
        ) : null}

        <section className="mt-10" aria-labelledby="home-work-heading">
          <div className="mb-4 flex items-end justify-between gap-3">
            <div>
              <h2 id="home-work-heading" className="text-lg font-semibold text-zinc-100">
                Your work
              </h2>
              <p className="text-sm text-zinc-500">The next cases for this role. Late and urgent first.</p>
            </div>
            {work && (
              <Link href={work.worklistHref} className="text-sm text-zinc-300 hover:text-white hover:underline">
                {work.worklistLabel}
              </Link>
            )}
          </div>

          {workLoading || !work ? (
            <p className="text-sm text-zinc-500">Loading your work…</p>
          ) : (
            <>
              <div className="mb-4 grid grid-cols-3 gap-3">
                {work.counts.map((count) => (
                  <Link
                    key={count.label}
                    href={count.href}
                    className="rounded-2xl border border-zinc-800/60 bg-white/5 px-4 py-4 transition-all hover:border-zinc-600 hover:bg-white/10"
                  >
                    <p className="text-xs uppercase tracking-wider text-zinc-500">{count.label}</p>
                    <p className="mt-2 text-3xl font-semibold tracking-tight text-zinc-50">{count.value}</p>
                  </Link>
                ))}
              </div>

              <div className="space-y-3">
                {work.items.length === 0 && (
                  <p className="rounded-2xl border border-zinc-800/60 bg-white/5 px-5 py-4 text-sm text-zinc-500">
                    Nothing is waiting for you.
                  </p>
                )}
                {work.items.map((item) => {
                  const { label, icon: Icon, className } = getStatusDisplay(item.status as CaseStatus);
                  return (
                    <Link
                      key={item.id}
                      href={item.href}
                      className="block rounded-2xl border border-zinc-700/60 bg-white/5 p-5 transition-all hover:border-zinc-600 hover:bg-white/10 hover:shadow-lg"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="min-w-0 shrink">
                          <p className="font-mono text-sm font-medium text-zinc-400">
                            {item.id} <DueMark dueAt={item.due_at} />
                          </p>
                          <p className="mt-1 text-lg font-semibold text-zinc-100">
                            {hideIdentity ? label : item.title}
                          </p>
                          {item.reason === "urgent" || item.reason === "held" ? (
                            <p className="mt-1 text-sm text-zinc-500">{reasonLabel(item.reason)}</p>
                          ) : null}
                        </div>
                        {!hideIdentity && (
                          <span
                            className={cn(
                              "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium",
                              className
                            )}
                          >
                            <Icon className="size-3.5" />
                            {label}
                          </span>
                        )}
                      </div>
                    </Link>
                  );
                })}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
