"use client";

import { useEffect, useState, useCallback } from "react";
import { Receipt, FileText, FileDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { usesFoundationApi } from "@/lib/data-mode";
import { supabase } from "@/lib/supabase";
import { DueMark } from "@/components/workflow/DueMark";
import type { BillingStatus } from "@/core/domain/case-lifecycle";
import {
  buildInvoiceLines,
  invoiceTotal,
  type BillableSpecimen,
  type InvoiceLine,
} from "@/lib/billing";

interface CaseRow {
  id: string;
  patient_name: string;
  billing_status: BillingStatus;
  dob?: string | null;
  created_at: string;
  due_at?: string | null;
  specimens?: BillableSpecimen[] | null;
}

function formatDate(iso: string): string {
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return "—";
    return d.toLocaleDateString("en-US", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return "—";
  }
}

function formatDob(dob: string | null | undefined): string {
  if (!dob) return "—";
  try {
    const d = new Date(dob);
    if (isNaN(d.getTime())) return "—";
    return d.toLocaleDateString("en-US", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  } catch {
    return "—";
  }
}

function formatEuro(amount: number): string {
  return `€${amount.toFixed(2)}`;
}

export default function BillingPage() {
  const [cases, setCases] = useState<CaseRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCase, setSelectedCase] = useState<CaseRow | null>(null);
  const [invoiceLines, setInvoiceLines] = useState<InvoiceLine[] | null>(null);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

  const loadCases = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("cases")
      .select(
        "id, patient_name, billing_status, dob, created_at, due_at, specimens(label, description, blocks(slides(stain_type)))"
      )
      .eq("status", "reported")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Billing load error:", JSON.stringify(error, null, 2));
      setCases([]);
    } else {
      setCases((data ?? []) as CaseRow[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    const first = window.setTimeout(() => {
      void loadCases();
    }, 0);
    return () => window.clearTimeout(first);
  }, [loadCases]);

  const handlePrepareInvoice = async () => {
    if (!selectedCase) return;
    if (usesFoundationApi()) {
      const response = await fetch("/api/foundation", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "invoice", caseId: selectedCase.id }),
      });
      const body = await response.json();
      if (response.ok && Array.isArray(body.lines)) {
        setInvoiceLines(body.lines);
        return;
      }
    }
    setInvoiceLines(buildInvoiceLines(selectedCase.specimens ?? []));
  };

  const handleDownloadPDF = async () => {
    if (!selectedCase) return;

    if (selectedCase.billing_status !== "billed") {
      const { error } = await supabase
        .from("cases")
        .update({ billing_status: "billed" })
        .eq("id", selectedCase.id);

      if (error) {
        setToast({ message: error.message ?? "Failed to mark as billed", type: "error" });
        setTimeout(() => setToast(null), 3000);
        return;
      }
    }

    window.print();
    setToast({ message: "Case marked as billed. Printing...", type: "success" });
    setTimeout(() => setToast(null), 2000);
    loadCases();
    setSelectedCase((prev) => (prev ? { ...prev, billing_status: "billed" } : null));
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-zinc-950 print:bg-white">
      {/* Header - hidden in print */}
      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-zinc-800/80 bg-zinc-950/80 px-6 py-4 backdrop-blur-md print:hidden">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-zinc-50">
            Billing
          </h1>
          <p className="text-sm text-zinc-500">
            Invoices built from the specimens and stains of each signed case
          </p>
        </div>
      </header>

      {/* Master-Detail Layout */}
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* Left Column - Case List */}
        <aside className="w-full shrink-0 overflow-auto border-b border-zinc-800/80 bg-zinc-900/30 print:hidden lg:w-80 lg:border-b-0 lg:border-r">
          <div className="p-4 space-y-2">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-500 mb-4">
              Signed Cases
            </h2>
            {loading ? (
              <div className="flex justify-center py-12">
                <div className="h-6 w-6 animate-spin rounded-full border-2 border-zinc-600 border-t-amber-500" />
              </div>
            ) : cases.length === 0 ? (
              <p className="text-sm text-zinc-500 py-8">No signed cases yet.</p>
            ) : (
              cases.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setSelectedCase(c);
                    setInvoiceLines(null);
                  }}
                  className={cn(
                    "w-full text-left rounded-xl p-4 transition-all border",
                    selectedCase?.id === c.id
                      ? "border-amber-500/60 bg-amber-500/10"
                      : "border-zinc-700/60 bg-zinc-800/80 hover:bg-zinc-800/60"
                  )}
                >
                  <p className="font-medium text-zinc-100 truncate">
                    {c.patient_name} <DueMark dueAt={c.due_at} />
                  </p>
                  <p className="font-mono text-xs text-zinc-400 mt-0.5">
                    {c.id}
                  </p>
                  <span
                    className={cn(
                      "inline-block mt-2 rounded-full px-2.5 py-0.5 text-xs font-medium",
                      c.billing_status === "billed"
                        ? "bg-emerald-500/20 text-emerald-300"
                        : "bg-amber-500/20 text-amber-300"
                    )}
                  >
                    {c.billing_status === "billed" ? "Billed" : "To bill"}
                  </span>
                </button>
              ))
            )}
          </div>
        </aside>

        {/* Right Column - Invoice Preview */}
        <main className="min-h-0 flex-1 overflow-auto p-6 print:overflow-visible print:p-0 sm:p-8">
          {!selectedCase ? (
            <div className="flex h-full min-h-[400px] items-center justify-center">
              <div className="text-center">
                <Receipt className="mx-auto size-16 text-zinc-600" />
                <p className="mt-4 text-lg font-medium text-zinc-400">
                  Select a signed case to prepare its invoice.
                </p>
                <p className="mt-1 text-sm text-zinc-500">
                  Line items come from the specimens and stains recorded on the case.
                </p>
              </div>
            </div>
          ) : invoiceLines ? (
            <div className="flex flex-col items-center print:block">
              {/* Download PDF Button - hidden in print */}
              <p className="mb-4 w-full max-w-2xl rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-2 text-sm text-amber-200 print:hidden">
                Demo price list. Not a real fee schedule.
              </p>
              <div className="w-full max-w-2xl mb-6 print:hidden flex justify-end">
                <button
                  type="button"
                  onClick={handleDownloadPDF}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 font-semibold text-white shadow-lg shadow-emerald-500/25 transition-all hover:bg-emerald-500"
                >
                  <FileDown className="size-4" />
                  Download / Print PDF
                </button>
              </div>

              {/* A4 Invoice Paper */}
              <div className="bg-white text-black p-10 max-w-2xl w-full mx-auto shadow-2xl rounded-sm print:shadow-none print:p-0 print:max-w-none">
                {/* Header */}
                <div className="border-b-2 border-zinc-800 pb-6 mb-6">
                  <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
                    PATHOLOGY LAB INVOICE
                  </h1>
                  <p className="text-sm text-zinc-600 mt-1">
                    LeanLab Systems
                  </p>
                  <div className="flex justify-between mt-4 text-sm text-zinc-600">
                    <span>Date: {formatDate(new Date().toISOString())}</span>
                    <span className="font-mono">Case ID: {selectedCase.id}</span>
                  </div>
                </div>

                {/* Patient Info */}
                <div className="mb-8">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-2">
                    Patient Information
                  </h2>
                  <p className="font-medium text-zinc-900">{selectedCase.patient_name}</p>
                  <p className="text-sm text-zinc-600">DOB: {formatDob(selectedCase.dob)}</p>
                </div>

                {/* Line Items Table */}
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="border-b-2 border-zinc-300">
                      <th className="text-left py-3 text-xs font-semibold uppercase tracking-wider text-zinc-600">
                        Description
                      </th>
                      <th className="text-right py-3 text-xs font-semibold uppercase tracking-wider text-zinc-600 w-16">
                        Qty
                      </th>
                      <th className="text-right py-3 text-xs font-semibold uppercase tracking-wider text-zinc-600 w-24">
                        Unit
                      </th>
                      <th className="text-right py-3 text-xs font-semibold uppercase tracking-wider text-zinc-600 w-24">
                        Amount
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {invoiceLines.map((line) => (
                      <tr key={line.description} className="border-b border-zinc-200">
                        <td className="py-4 text-zinc-800">{line.description}</td>
                        <td className="py-4 text-right font-mono">{line.quantity}</td>
                        <td className="py-4 text-right font-mono">{formatEuro(line.unitPrice)}</td>
                        <td className="py-4 text-right font-mono">{formatEuro(line.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {/* Total */}
                <div className="mt-8 pt-6 border-t-2 border-zinc-800 flex items-end justify-between">
                  <p className="text-xs text-zinc-500">
                    Demo price list. Not a real fee schedule.
                  </p>
                  <div className="text-right">
                    <span className="text-sm font-medium text-zinc-600">Total</span>
                    <p className="text-2xl font-bold text-zinc-900 mt-1">
                      {formatEuro(invoiceTotal(invoiceLines))}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center min-h-[400px]">
              <p className="text-zinc-400 mb-6">
                Ready to prepare the invoice for {selectedCase.patient_name}
              </p>
              <button
                type="button"
                onClick={handlePrepareInvoice}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 px-8 py-4 font-semibold text-white shadow-xl shadow-amber-500/30 transition-all hover:from-amber-400 hover:to-amber-500 hover:shadow-amber-500/40"
              >
                <FileText className="size-5" />
                Prepare invoice
              </button>
            </div>
          )}
        </main>
      </div>

      {/* Toast */}
      {toast && (
        <div
          className={cn(
            "fixed bottom-24 left-1/2 z-[110] -translate-x-1/2 rounded-xl px-4 py-3 text-sm font-medium shadow-lg print:hidden",
            toast.type === "success"
              ? "bg-emerald-600 text-white"
              : "bg-red-600 text-white"
          )}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
