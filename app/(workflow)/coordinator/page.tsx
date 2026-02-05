"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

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
  origin_department?: string | null;
  date_received?: string | null;
}

function getStatusLabel(status: CaseStatus): string {
  if (status === "diagnosis_pending") return "Ready for Review";
  return status
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export default function CoordinatorPage() {
  const [cases, setCases] = useState<CaseRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchCases() {
      setLoading(true);
      const { data, error } = await supabase
        .from("cases")
        .select("id, patient_name, status, priority, origin_department, date_received")
        .order("date_received", { ascending: false });

      if (error) {
        console.error("Supabase error:", error);
        setCases([]);
      } else {
        setCases((data ?? []) as CaseRow[]);
      }
      setLoading(false);
    }
    fetchCases();
  }, []);

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center p-6">
        <p className="text-zinc-500">Loading cases...</p>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-6 p-6">
      <div>
        <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-50">
          Coordinator Dashboard
        </h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Workload per pathologist
        </p>
      </div>

      <div className="space-y-6">
        <div className="rounded-lg border p-4">
          <h2 className="mb-3 font-medium text-zinc-900 dark:text-zinc-50">
            Unassigned
          </h2>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Case</TableHead>
                <TableHead>Patient</TableHead>
                <TableHead>Status</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {cases.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="font-medium">{c.id}</TableCell>
                  <TableCell>{c.patient_name}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{getStatusLabel(c.status)}</Badge>
                  </TableCell>
                  <TableCell>
                    <Button asChild size="sm" variant="outline">
                      <Link href={`/diagnosis/${c.id}`}>Open</Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
              {cases.length === 0 && (
                <TableRow>
                  <TableCell colSpan={4} className="text-zinc-500">
                    No cases found
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
}
