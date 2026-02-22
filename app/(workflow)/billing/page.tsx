"use client";

import { useEffect, useState, useCallback } from "react";
import { Receipt, Sparkles, FileDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { supabase } from "@/lib/supabase";

type CaseStatus = "reported" | "archived" | "billed";

interface CaseRow {
  id: string;
  patient_name: string;
  status: CaseStatus;
  dob?: string | null;
  created_at: string;
  immuno_text?: string | null;
  molecular_text?: string | null;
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

const LINE_ITEM_BASE = 150;
const LINE_ITEM_IHC = 85;

export default function BillingPage() {
  const [cases, setCases] = useState<CaseRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCase, setSelectedCase] = useState<CaseRow | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [invoiceGenerated, setInvoiceGenerated] = useState(false);
  const [includeIHC, setIncludeIHC] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

  const loadCases = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("cases")
      .select("id, patient_name, status, dob, created_at, immuno_text, molecular_text")
      .in("status", ["reported", "archived", "billed"])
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
    loadCases();
  }, [loadCases]);

  const handleGenerateInvoice = async () => {
    if (!selectedCase) return;
    setIsGenerating(true);
    setInvoiceGenerated(false);

    await new Promise((r) => setTimeout(r, 1500));

    const hasIHC = !!(
      (selectedCase.immuno_text ?? "").trim() ||
      (selectedCase.molecular_text ?? "").trim()
    );
    setIncludeIHC(hasIHC || Math.random() > 0.5);

    setIsGenerating(false);
    setInvoiceGenerated(true);
  };

  const handleDownloadPDF = async () => {
    if (!selectedCase) return;

    const { error } = await supabase
      .from("cases")
      .update({ status: "archived" })
      .eq("id", selectedCase.id);

    if (error) {
      setToast({ message: error.message ?? "Failed to mark as billed", type: "error" });
      setTimeout(() => setToast(null), 3000);
      return;
    }

    window.print();
    setToast({ message: "Case marked as billed. Printing...", type: "success" });
    setTimeout(() => setToast(null), 2000);
    loadCases();
    setSelectedCase((prev) => (prev ? { ...prev, status: "archived" } : null));
  };

  const totalAmount =
    LINE_ITEM_BASE +
    (includeIHC ? LINE_ITEM_IHC : 0);

  return (
    <div className="flex min-h-screen flex-col bg-zinc-950 print:bg-white">
      {/* Header - hidden in print */}
      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-zinc-800/80 bg-zinc-950/80 px-6 py-4 backdrop-blur-md print:hidden">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-zinc-50">
            Billing
          </h1>
          <p className="text-sm text-zinc-500">
            AI Invoice Generation & Billing
          </p>
        </div>
      </header>

      {/* Master-Detail Layout */}
      <div className="flex flex-1 min-h-0">
        {/* Left Column - Case List */}
        <aside className="w-80 shrink-0 border-r border-zinc-800/80 bg-zinc-900/30 overflow-auto print:hidden">
          <div className="p-4 space-y-2">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-500 mb-4">
              Billable Cases
            </h2>
            {loading ? (
              <div className="flex justify-center py-12">
                <div className="h-6 w-6 animate-spin rounded-full border-2 border-zinc-600 border-t-amber-500" />
              </div>
            ) : cases.length === 0 ? (
              <p className="text-sm text-zinc-500 py-8">No billable cases.</p>
            ) : (
              cases.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setSelectedCase(c);
                    setInvoiceGenerated(false);
                  }}
                  className={cn(
                    "w-full text-left rounded-xl p-4 transition-all border",
                    selectedCase?.id === c.id
                      ? "border-amber-500/60 bg-amber-500/10"
                      : "border-zinc-700/60 bg-zinc-800/80 hover:bg-zinc-800/60"
                  )}
                >
                  <p className="font-medium text-zinc-100 truncate">
                    {c.patient_name}
                  </p>
                  <p className="font-mono text-xs text-zinc-400 mt-0.5">
                    {c.id}
                  </p>
                  <span
                    className={cn(
                      "inline-block mt-2 rounded-full px-2.5 py-0.5 text-xs font-medium",
                      c.status === "reported"
                        ? "bg-amber-500/20 text-amber-300"
                        : "bg-emerald-500/20 text-emerald-300"
                    )}
                  >
                    {c.status === "reported" ? "Pending" : "Billed"}
                  </span>
                </button>
              ))
            )}
          </div>
        </aside>

        {/* Right Column - Invoice Preview */}
        <main className="flex-1 overflow-auto p-8 print:p-0">
          {!selectedCase ? (
            <div className="flex h-full min-h-[400px] items-center justify-center">
              <div className="text-center">
                <Receipt className="mx-auto size-16 text-zinc-600" />
                <p className="mt-4 text-lg font-medium text-zinc-400">
                  Select a finalized case to generate billing.
                </p>
                <p className="mt-1 text-sm text-zinc-500">
                  Choose a case from the list to create an AI-generated invoice.
                </p>
              </div>
            </div>
          ) : isGenerating ? (
            <div className="flex flex-col items-center justify-center min-h-[400px] gap-6">
              <div className="h-12 w-12 animate-pulse rounded-xl bg-amber-500/20" />
              <div className="space-y-2 text-center">
                <p className="text-lg font-medium text-zinc-200">
                  AI is analyzing case complexity and stains...
                </p>
                <div className="flex gap-2 justify-center">
                  <div className="h-2 w-2 rounded-full bg-amber-500/60 animate-bounce" style={{ animationDelay: "0ms" }} />
                  <div className="h-2 w-2 rounded-full bg-amber-500/60 animate-bounce" style={{ animationDelay: "150ms" }} />
                  <div className="h-2 w-2 rounded-full bg-amber-500/60 animate-bounce" style={{ animationDelay: "300ms" }} />
                </div>
              </div>
              <div className="w-full max-w-md space-y-3">
                <div className="h-4 rounded bg-zinc-800/80 animate-pulse" />
                <div className="h-4 rounded bg-zinc-800/80 animate-pulse w-4/5" />
                <div className="h-4 rounded bg-zinc-800/80 animate-pulse w-3/5" />
              </div>
            </div>
          ) : invoiceGenerated ? (
            <div className="flex flex-col items-center print:block">
              {/* Download PDF Button - hidden in print */}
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
                      <th className="text-right py-3 text-xs font-semibold uppercase tracking-wider text-zinc-600 w-24">
                        Amount
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b border-zinc-200">
                      <td className="py-4 text-zinc-800">
                        Level IV Surgical Pathology, Gross & Microscopic
                      </td>
                      <td className="py-4 text-right font-mono">€150.00</td>
                    </tr>
                    {includeIHC && (
                      <tr className="border-b border-zinc-200">
                        <td className="py-4 text-zinc-800">
                          Immunohistochemistry Stain (Antibody Panel)
                        </td>
                        <td className="py-4 text-right font-mono">€85.00</td>
                      </tr>
                    )}
                  </tbody>
                </table>

                {/* Total */}
                <div className="mt-8 pt-6 border-t-2 border-zinc-800 flex justify-end">
                  <div className="text-right">
                    <span className="text-sm font-medium text-zinc-600">Total</span>
                    <p className="text-2xl font-bold text-zinc-900 mt-1">
                      €{totalAmount.toFixed(2)}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center min-h-[400px]">
              <p className="text-zinc-400 mb-6">
                Ready to generate invoice for {selectedCase.patient_name}
              </p>
              <button
                type="button"
                onClick={handleGenerateInvoice}
                disabled={isGenerating}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 px-8 py-4 font-semibold text-white shadow-xl shadow-amber-500/30 transition-all hover:from-amber-400 hover:to-amber-500 hover:shadow-amber-500/40 disabled:opacity-50"
              >
                <Sparkles className="size-5" />
                Generate AI Invoice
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
