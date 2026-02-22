"use client";

import type { ComponentType } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Plus, Scissors, Microscope, Users, Eye, Receipt } from "lucide-react";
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

type CaseStatus =
  | "registered"
  | "macro_done"
  | "processing"
  | "diagnosis_pending"
  | "reported"
  | "archived";

interface CaseRow {
  id: string;
  patient_name: string;
  status: CaseStatus;
  priority?: string | null;
  assigned_to?: string | null;
  created_at: string;
  specimen_type?: string | null;
}

interface Doctor {
  id: string;
  name: string;
}

function isToday(isoDate: string): boolean {
  const d = new Date(isoDate);
  const today = new Date();
  return (
    d.getDate() === today.getDate() &&
    d.getMonth() === today.getMonth() &&
    d.getFullYear() === today.getFullYear()
  );
}

function getSpecimenDisplay(c: CaseRow): string {
  return c.specimen_type ?? "—";
}

function getStatusBadgeClass(status: CaseStatus): string {
  switch (status) {
    case "registered":
      return "bg-amber-500/20 text-amber-400 border-amber-500/40";
    case "macro_done":
    case "processing":
      return "bg-blue-500/20 text-blue-400 border-blue-500/40";
    case "diagnosis_pending":
      return "bg-violet-500/20 text-violet-400 border-violet-500/40";
    case "reported":
    case "archived":
      return "bg-emerald-500/20 text-emerald-400 border-emerald-500/40";
    default:
      return "bg-zinc-500/20 text-zinc-400 border-zinc-500/40";
  }
}

function getPriorityBadgeClass(priority: string | null | undefined): string {
  return (priority ?? "").toLowerCase() === "urgent"
    ? "bg-red-500/20 text-red-400 border-red-500/40"
    : "bg-zinc-500/20 text-zinc-400 border-zinc-500/40";
}

function getStatusLabel(status: CaseStatus): string {
  const labels: Record<CaseStatus, string> = {
    registered: "Registered",
    macro_done: "Macro Done",
    processing: "Processing",
    diagnosis_pending: "Ready for Review",
    reported: "Reported",
    archived: "Archived",
  };
  return labels[status] ?? status;
}

async function assignDoctor(
  caseId: string,
  doctorId: string | null
): Promise<{ ok: boolean; error?: string }> {
  const { error } = await supabase
    .from("cases")
    .update({ assigned_to: doctorId })
    .eq("id", caseId);

  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true };
}

function RoleDashboard({ role }: { role: string }) {
  const [cases, setCases] = useState<CaseRow[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [assignedTo, setAssignedTo] = useState<Record<string, string>>({});
  const [toast, setToast] = useState<{
    message: string;
    type: "success" | "error";
  } | null>(null);
  const toastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    async function fetchDoctors() {
      const { data, error } = await supabase
        .from("doctors")
        .select("id, name")
        .order("name");

      if (error) {
        console.error("Supabase doctors error:", error);
        setDoctors([]);
      } else {
        setDoctors((data ?? []) as Doctor[]);
      }
    }
    fetchDoctors();
  }, []);

  useEffect(() => {
    async function fetchCases() {
      setLoading(true);
      const { data, error } = await supabase
        .from("cases")
        .select("id, patient_name, status, priority, assigned_to, created_at, specimen_type")
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Supabase error:", error);
        setCases([]);
      } else {
        const rows = (data ?? []) as CaseRow[];
        setCases(rows);
        setAssignedTo(
          Object.fromEntries(
            rows.map((c) => [c.id, c.assigned_to ?? ""])
          )
        );
      }
      setLoading(false);
    }
    fetchCases();
  }, []);

  const filteredCases = useMemo(() => {
    switch (role) {
      case "acceptance":
        return cases.filter(
          (c) => c.status === "registered" || isToday(c.created_at)
        );
      case "macro":
        return cases.filter((c) => c.status === "registered");
      case "micro":
        return cases.filter(
          (c) => c.status === "macro_done" || c.status === "processing"
        );
      case "coordinator":
        return cases.filter(
          (c) => c.status !== "reported" && c.status !== "archived"
        );
      case "pathologist":
        return cases.filter((c) => c.status === "diagnosis_pending");
      case "billing":
        return cases.filter(
          (c) => c.status === "reported" || c.status === "archived"
        );
      default:
        return cases;
    }
  }, [role, cases]);

  const { title, subtitle, Icon } = useMemo(() => {
    const config: Record<
      string,
      { title: string; subtitle: string; Icon: ComponentType<{ className?: string }> }
    > = {
      acceptance: {
        title: "Accessioning Station",
        subtitle: "Cases created today or registered",
        Icon: Plus,
      },
      macro: {
        title: "Macro Station",
        subtitle: "Cases awaiting grossing",
        Icon: Scissors,
      },
      micro: {
        title: "Lab Station",
        subtitle: "Cases ready for slide processing",
        Icon: Microscope,
      },
      coordinator: {
        title: "Coordinator Tower",
        subtitle: "All active cases",
        Icon: Users,
      },
      pathologist: {
        title: "My Worklist",
        subtitle: "Cases ready for diagnosis",
        Icon: Eye,
      },
      billing: {
        title: "Billing",
        subtitle: "Completed cases for billing",
        Icon: Receipt,
      },
    };
    return (
      config[role] ?? {
        title: "Dashboard",
        subtitle: "Select a role",
        Icon: Users,
      }
    );
  }, [role]);

  const getActionHref = (id: string) => {
    switch (role) {
      case "macro":
        return `/macro/${id}`;
      case "micro":
        return `/micro/${id}`;
      case "pathologist":
        return `/diagnosis/${id}?role=${role}`;
      default:
        return `/diagnosis/${id}?role=${role}`;
    }
  };

  const getActionLabel = () => {
    switch (role) {
      case "macro":
        return "Start Grossing";
      case "micro":
        return "Process Slides";
      case "pathologist":
        return "Open Case";
      default:
        return "View";
    }
  };

  const showActionButton =
    role === "macro" || role === "micro" || role === "pathologist";

  const getDoctorName = (doctorId: string) =>
    doctors.find((d) => d.id === doctorId)?.name ?? null;

  const handleAssignmentChange = async (caseId: string, doctorId: string) => {
    const previous = assignedTo[caseId] ?? "";
    const newDoctorId = doctorId || null;
    setAssignedTo((prev) => ({ ...prev, [caseId]: doctorId }));

    const result = await assignDoctor(caseId, newDoctorId);

    if (result.ok) {
      const doctorName = newDoctorId ? getDoctorName(newDoctorId) : null;
      setToast({
        message: doctorName
          ? `Assigned to ${doctorName}`
          : "Unassigned",
        type: "success",
      });
      setCases((prev) =>
        prev.map((c) =>
          c.id === caseId ? { ...c, assigned_to: newDoctorId } : c
        )
      );
    } else {
      setAssignedTo((prev) => ({ ...prev, [caseId]: previous }));
      setToast({
        message: result.error ?? "Failed to update assignment",
        type: "error",
      });
    }

    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    toastTimeoutRef.current = setTimeout(() => {
      setToast(null);
      toastTimeoutRef.current = null;
    }, 3000);
  };

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center p-6">
        <p className="text-zinc-500">Loading cases...</p>
      </div>
    );
  }

  return (
    <div className="relative flex flex-1 flex-col gap-6 p-6">
      {/* Toast */}
      {toast && (
        <div
          className={cn(
            "fixed bottom-24 left-1/2 z-[110] -translate-x-1/2 rounded-lg px-4 py-2 text-sm font-medium shadow-lg transition-opacity",
            toast.type === "success"
              ? "bg-emerald-600/95 text-white"
              : "bg-red-600/95 text-white"
          )}
        >
          {toast.message}
        </div>
      )}

      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold text-zinc-100">
            <Icon className="size-6 text-zinc-500" />
            {title}
          </h1>
          <p className="mt-1 text-sm text-zinc-500">{subtitle}</p>
        </div>
        {role === "acceptance" && (
          <Button
            size="lg"
            className="bg-blue-600 hover:bg-blue-700 text-white"
            asChild
          >
            <Link href="/dashboard?role=acceptance">
              <Plus className="size-5" />
              New Case
            </Link>
          </Button>
        )}
      </div>

      <div className="rounded-lg border border-zinc-800 bg-black overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="border-zinc-800 hover:bg-transparent">
              <TableHead className="text-zinc-400 text-xs font-medium uppercase tracking-wider border-b border-zinc-800 px-4 py-3">
                Case ID
              </TableHead>
              <TableHead className="text-zinc-400 text-xs font-medium uppercase tracking-wider border-b border-zinc-800 px-4 py-3">
                Patient
              </TableHead>
              <TableHead className="text-zinc-400 text-xs font-medium uppercase tracking-wider border-b border-zinc-800 px-4 py-3">
                Specimen
              </TableHead>
              <TableHead className="text-zinc-400 text-xs font-medium uppercase tracking-wider border-b border-zinc-800 px-4 py-3">
                Status
              </TableHead>
              <TableHead className="text-zinc-400 text-xs font-medium uppercase tracking-wider border-b border-zinc-800 px-4 py-3">
                Priority
              </TableHead>
              {role === "coordinator" && (
                <TableHead className="text-zinc-400 text-xs font-medium uppercase tracking-wider border-b border-zinc-800 px-4 py-3">
                  Assign Pathologist
                </TableHead>
              )}
              {showActionButton && (
                <TableHead className="text-zinc-400 text-xs font-medium uppercase tracking-wider border-b border-zinc-800 px-4 py-3 w-[140px]">
                  Action
                </TableHead>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredCases.map((c) => (
              <TableRow
                key={c.id}
                className="border-b border-zinc-800/50 text-zinc-200 hover:bg-zinc-900 transition-colors"
              >
                <TableCell className="font-mono text-sm px-4 py-3">
                  {c.id}
                </TableCell>
                <TableCell className="px-4 py-3">{c.patient_name}</TableCell>
                <TableCell className="px-4 py-3">
                  {getSpecimenDisplay(c)}
                </TableCell>
                <TableCell className="px-4 py-3">
                  <Badge
                    variant="outline"
                    className={cn(
                      "border text-xs font-medium",
                      getStatusBadgeClass(c.status)
                    )}
                  >
                    {getStatusLabel(c.status)}
                  </Badge>
                </TableCell>
                <TableCell className="px-4 py-3">
                  <Badge
                    variant="outline"
                    className={cn(
                      "border text-xs font-medium",
                      getPriorityBadgeClass(c.priority)
                    )}
                  >
                    {c.priority ?? "—"}
                  </Badge>
                </TableCell>
                {role === "coordinator" && (
                  <TableCell className="px-4 py-3">
                    <select
                      value={assignedTo[c.id] ?? ""}
                      onChange={(e) =>
                        handleAssignmentChange(c.id, e.target.value)
                      }
                      className="w-full max-w-[160px] rounded border border-zinc-700 bg-zinc-900 px-2 py-1.5 text-sm text-zinc-200 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    >
                      <option value="">Unassigned</option>
                      {doctors.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </TableCell>
                )}
                {showActionButton && (
                  <TableCell className="px-4 py-3">
                    <Button
                      variant="outline"
                      size="sm"
                      className="border-zinc-600 text-zinc-300 hover:bg-zinc-800 hover:text-zinc-100"
                      asChild
                    >
                      <Link href={getActionHref(c.id)}>{getActionLabel()}</Link>
                    </Button>
                  </TableCell>
                )}
              </TableRow>
            ))}
            {filteredCases.length === 0 && (
              <TableRow className="border-b border-zinc-800/50 hover:bg-transparent">
                <TableCell
                  colSpan={
                    role === "coordinator"
                      ? 6
                      : showActionButton
                        ? 6
                        : 5
                  }
                  className="py-12 text-center text-zinc-500"
                >
                  No cases found.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const role = searchParams.get("role");

  // Redirect macro role to dedicated Macro Station page
  useEffect(() => {
    if (role === "macro") {
      router.replace("/macro");
    }
  }, [role, router]);

  if (!role) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8">
        <p className="text-zinc-500">No role selected.</p>
        <Button asChild variant="outline" className="border-zinc-600">
          <Link href="/dashboard?role=acceptance">
            Go to Accessioning Station
          </Link>
        </Button>
      </div>
    );
  }

  const validRoles = [
    "acceptance",
    "macro",
    "micro",
    "coordinator",
    "pathologist",
    "billing",
  ];

  if (!validRoles.includes(role)) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8">
        <p className="text-zinc-500">Unknown role: {role}</p>
        <Button asChild variant="outline" className="border-zinc-600">
          <Link href="/dashboard?role=acceptance">
            Go to Accessioning Station
          </Link>
        </Button>
      </div>
    );
  }

  // Show loading while redirecting macro to /macro
  if (role === "macro") {
    return (
      <div className="flex flex-1 items-center justify-center p-6">
        <p className="text-zinc-500">Redirecting to Macro Station...</p>
      </div>
    );
  }

  return <RoleDashboard role={role} />;
}
