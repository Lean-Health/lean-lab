"use client";

import { useEffect, useState, useCallback } from "react";
import { CheckCircle, Printer, Box, Layers } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { supabase } from "@/lib/supabase";
import QRCode from "react-qr-code";
import { CaseLabels } from "@/components/workflow/CaseLabels";
import { collectCaseLabels, slideCode } from "@/lib/case-labels";
import { Inter } from "next/font/google";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

interface Slide {
  id: string;
  block_id: string;
  stain_type: string;
  label?: string | null;
  status: string;
  qr_code_string?: string | null;
  created_at?: string;
}

interface Block {
  id: string;
  label: string;
  specimen_id: string;
  qr_code_string?: string | null;
  slides?: Slide[];
}

interface Specimen {
  id: string;
  label: string;
  qr_code_string?: string | null;
  blocks?: Block[];
}

export interface MicroCaseData {
  id: string;
  patient_name: string;
  clinical_info?: string | null;
  specimens?: Specimen[];
}

function slideBadgeClasses(stain: string): string {
  switch (stain.toUpperCase()) {
    case "HE":
      return "bg-pink-500/20 text-pink-300 border border-pink-500/30";
    case "PAS":
      return "bg-fuchsia-500/20 text-fuchsia-300 border border-fuchsia-500/30";
    case "EVG":
      return "bg-purple-500/20 text-purple-300 border border-purple-500/30";
    case "Fe":
      return "bg-blue-500/20 text-blue-300 border border-blue-500/30";
    case "IHC":
      return "bg-amber-500/20 text-amber-300 border border-amber-500/30";
    case "MOLECULAR":
      return "bg-teal-500/20 text-teal-300 border border-teal-500/30";
    case "SPECIAL_STAIN":
      return "bg-orange-500/20 text-orange-300 border border-orange-500/30";
    default:
      return "bg-zinc-500/20 text-zinc-300 border border-zinc-500/30";
  }
}

export function MicroClient({
  caseData,
  caseId,
}: {
  caseData: MicroCaseData;
  caseId: string;
}) {
  const [specimens, setSpecimens] = useState<Specimen[]>(caseData.specimens ?? []);
  const [finishing, setFinishing] = useState(false);
  const [processedIds, setProcessedIds] = useState<Set<string>>(new Set());
  const [toast, setToast] = useState<{ label: string; qrValue: string } | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      localStorage.setItem("lastMicroCaseId", caseId);
      window.dispatchEvent(
        new CustomEvent("lastMicroCaseIdUpdated", { detail: caseId })
      );
    }
  }, [caseId]);

  const allSlides = specimens.flatMap((s) =>
    (s.blocks ?? []).flatMap((b) => (b.slides ?? []).map((slide) => ({ slide, block: b })))
  );
  const allReady = allSlides.every(
    ({ slide }) => slide.status === "ready" || processedIds.has(slide.id)
  );
  const pendingCount = allSlides.filter(
    ({ slide }) => slide.status !== "ready" && !processedIds.has(slide.id)
  ).length;

  const handleFinishCase = async () => {
    if (!allReady && pendingCount > 0) return;
    setFinishing(true);
    const { error } = await supabase
      .from("cases")
      .update({ status: "diagnosis_pending" })
      .eq("id", caseId);
    if (error) {
      console.error("Finish case error:", JSON.stringify(error, null, 2));
      setFinishing(false);
      return;
    }
    await fetch("/api/foundation", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "completeOpenOrders", caseId }),
    }).catch(() => undefined);
    setFinishing(false);
    window.location.href = "/micro";
  };

  const handlePrintProcess = useCallback(
    async (slide: Slide, blockLabel: string) => {
      const label = slide.label ?? `${blockLabel}-${slide.stain_type}`;
      const qrValue = slide.qr_code_string?.trim() || slideCode(caseId, label);

      const { error } = await supabase
        .from("slides")
        .update({ status: "ready", qr_code_string: qrValue })
        .eq("id", slide.id);

      if (error) {
        console.error("Slide update error:", JSON.stringify(error, null, 2));
        return;
      }

      setSpecimens((prev) =>
        prev.map((s) => ({
          ...s,
          blocks: (s.blocks ?? []).map((b) =>
            b.id === slide.block_id
              ? {
                  ...b,
                  slides: (b.slides ?? []).map((sl) =>
                    sl.id === slide.id ? { ...sl, status: "ready" } : sl
                  ),
                }
              : b
          ),
        }))
      );
      setProcessedIds((prev) => new Set(prev).add(slide.id));
      const zpl = `^XA\n^FO20,20^A0N,28,28^FD${label}^FS\n^FO20,60^A0N,22,22^FD${caseId}^FS\n^FO20,100^BQN,2,4^FDLA,${qrValue}^FS\n^XZ\n`;
      const blob = new Blob([zpl], { type: "text/plain" });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = `${label}.zpl`;
      link.click();
      setToast({ label, qrValue });
      setTimeout(() => setToast(null), 4000);
    },
    [caseId]
  );

  return (
    <div
      className={cn("flex h-full flex-col bg-zinc-950", inter.variable)}
      style={{ fontFamily: "var(--font-inter), sans-serif" }}
    >
      {/* Header */}
      <header className="flex shrink-0 items-center justify-between border-b border-zinc-500 bg-zinc-950/90 px-6 py-4 backdrop-blur-md">
        <div className="flex items-baseline gap-3 text-sm">
          <span className="font-bold text-zinc-200">{caseData.patient_name}</span>
          <span className="text-zinc-500">|</span>
          <span className="font-mono font-medium text-zinc-200">{caseId}</span>
        </div>
        <Button
          onClick={handleFinishCase}
          disabled={finishing || (pendingCount > 0 && !allReady)}
          className="rounded-full bg-emerald-600 px-5 font-medium text-white hover:bg-emerald-500 disabled:opacity-60"
          title={
            pendingCount > 0
              ? `Process all ${pendingCount} pending slide(s) first`
              : undefined
          }
        >
          <CheckCircle className="mr-2 size-4" />
          {finishing ? "Finishing..." : "Finish Lab Case"}
        </Button>
      </header>

      {/* Body - Two-column layout */}
      <main className="flex flex-1 min-h-0 overflow-auto">
        {/* Left - Clinical Information (read-only) */}
        <aside className="w-80 shrink-0 border-r border-zinc-700 bg-zinc-900/30 p-4">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-500">
            Clinical Information
          </h3>
          <div className="rounded-lg border border-zinc-600 bg-zinc-900/50 p-4 text-sm text-zinc-300 whitespace-pre-wrap">
            {caseData.clinical_info || "—"}
          </div>
        </aside>

        {/* Main - Slide Checklist */}
        <section className="flex-1 overflow-auto p-6">
          <div className="mb-6">
            <CaseLabels labels={collectCaseLabels(caseId, specimens)} />
          </div>
          <h2 className="mb-4 text-lg font-bold text-zinc-200">
            Slide Checklist
          </h2>

          {allSlides.length === 0 ? (
            <div className="rounded-2xl border border-zinc-700 bg-zinc-900/50 p-12 text-center text-zinc-500">
              No slides requested for this case.
            </div>
          ) : (
            <div className="space-y-4">
              {specimens.map((spec) => (
                <div
                  key={spec.id}
                  className="rounded-2xl border border-zinc-700 bg-zinc-900/50 p-4"
                >
                  <div className="mb-3 flex items-center gap-2">
                    <Box className="size-5 text-zinc-400" />
                    <span className="font-bold text-zinc-200">
                      Specimen {spec.label}
                    </span>
                  </div>
                  <div className="space-y-3">
                    {(spec.blocks ?? []).map((block) => (
                      <div
                        key={block.id}
                        className="rounded-xl border border-zinc-600 bg-zinc-800/40 p-3"
                      >
                        <div className="mb-2 flex items-center gap-2">
                          <Layers className="size-4 text-zinc-500" />
                          <span className="font-mono text-sm font-semibold text-zinc-300">
                            Block {block.label}
                          </span>
                        </div>
                        <div className="space-y-2">
                          {(block.slides ?? []).map((slide) => {
                            const isReady =
                              slide.status === "ready" ||
                              processedIds.has(slide.id);
                            const displayLabel =
                              slide.label ??
                              `${block.label}-${slide.stain_type}`;

                            return (
                              <div
                                key={slide.id}
                                className="flex items-center justify-between gap-4 rounded-lg border border-zinc-600 bg-zinc-900/50 px-4 py-3"
                              >
                                <span className="flex flex-col gap-1">
                                  <span
                                    className={cn(
                                      "inline-flex w-fit items-center rounded-lg px-3 py-1.5 text-sm font-medium",
                                      slideBadgeClasses(slide.stain_type)
                                    )}
                                  >
                                    {displayLabel}
                                  </span>
                                  <span className="font-mono text-[11px] text-zinc-500">
                                    {slide.qr_code_string?.trim() || slideCode(caseId, displayLabel)}
                                  </span>
                                </span>
                                {isReady ? (
                                  <Button
                                    size="sm"
                                    disabled
                                    className="rounded-full bg-emerald-600/30 text-emerald-400"
                                  >
                                    <CheckCircle className="mr-2 size-4" />
                                    ✅ Processed
                                  </Button>
                                ) : (
                                  <Button
                                    size="sm"
                                    onClick={() =>
                                      handlePrintProcess(slide, block.label)
                                    }
                                    className="rounded-full bg-blue-600 px-4 font-medium text-white hover:bg-blue-500"
                                  >
                                    <Printer className="mr-2 size-4" />
                                    Print & Process
                                  </Button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>

      {/* Toast - QR label preview */}
      {toast && (
        <div className="fixed bottom-8 left-1/2 z-[110] -translate-x-1/2 animate-in fade-in slide-in-from-bottom-2 rounded-xl border border-zinc-600 bg-zinc-900 p-4 shadow-xl">
          <p className="mb-2 text-center text-xs font-medium text-zinc-400">
            Label printed
          </p>
          <div className="flex items-center gap-4">
            <div className="rounded-lg border border-zinc-500 bg-white p-2">
              <QRCode
                value={toast.qrValue}
                size={64}
                level="M"
              />
            </div>
            <span className="font-mono text-sm font-semibold text-zinc-200">
              {toast.label}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
