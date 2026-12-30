"use client";

import { useEffect, useState, useCallback } from "react";
import {
  Box,
  Layers,
  Printer,
  FileText,
  CheckCircle,
  Mic,
  Sparkles,
  X,
  Check,
  XCircle,
  Plus,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { supabase } from "@/lib/supabase";
import { refineMacroDescriptionAction } from "@/app/actions/ai-polish";
import { ensureAiAccess } from "@/components/workflow/AiGate";
import { isAiEnabled } from "@/core/ai/provider";
import { organOf } from "@/core/domain/foundation";
import { grossingFinishRefusal, unprocessedReason } from "@/core/domain/grossing-finish";
import { TextBlockPicker } from "@/components/workflow/TextBlockPicker";
import { GrossCamera } from "@/components/workflow/GrossCamera";
import { JargonHints } from "@/components/workflow/JargonHints";
import { replaceHeard } from "@/lib/jargon";
import { CaseLabels } from "@/components/workflow/CaseLabels";
import { useFieldDictation } from "@/components/workflow/use-dictation";
import { renderQrSvg } from "@/components/workflow/render-qr";
import { blockCode, collectCaseLabels, slideCode } from "@/lib/case-labels";
import { Inter } from "next/font/google";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

async function printCassetteLabel(caseId: string, blockLabel: string, patientName: string): Promise<boolean> {
  const printWindow = window.open("", "", "width=420,height=280");
  if (!printWindow) return false;
  const code = blockCode(caseId, blockLabel);
  const qr = await renderQrSvg(code, 72);
  const safe = (value: string) =>
    value.replace(/[&<>"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[char] ?? char));
  printWindow.document.write(`<!DOCTYPE html><html><head><title>Cassette ${safe(blockLabel)}</title>
    <style>body{font-family:Arial,sans-serif;margin:24px;color:#111;display:flex;gap:16px;align-items:center}h1{font-size:28px;margin:0 0 8px}p{margin:4px 0}.code{font-family:monospace;font-size:12px}</style>
    </head><body><div>${qr}</div><div><h1>${safe(blockLabel)}</h1><p>${safe(caseId)}</p><p class="code">${safe(code)}</p><p>${safe(patientName || "—")}</p></div></body></html>`);
  printWindow.document.close();
  return true;
}

type SlideStain = "HE" | "PAS" | "EVG" | "Fe";

interface Slide {
  id: string;
  block_id: string;
  stain_type: string;
  label?: string | null;
  status?: string;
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
  unprocessed_reason?: string | null;
  blocks?: Block[];
}

const STAIN_BUTTONS: { stain: SlideStain; label: string }[] = [
  { stain: "HE", label: "HE" },
  { stain: "PAS", label: "PAS" },
  { stain: "EVG", label: "EVG" },
  { stain: "Fe", label: "Fe" },
];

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
    default:
      return "bg-zinc-500/20 text-zinc-300 border border-zinc-500/30";
  }
}

function BlockItem({
  block,
  onAddSlide,
  onDelete,
  isDeleting,
}: {
  block: Block;
  onAddSlide: (stain: SlideStain) => void;
  onDelete: () => void;
  isDeleting?: boolean;
}) {
  const [isRequestingSlide, setIsRequestingSlide] = useState(false);

  const handleStainClick = (stain: SlideStain) => {
    onAddSlide(stain);
    setIsRequestingSlide(false);
  };

  return (
    <div className="rounded-xl border border-zinc-500 bg-zinc-800/40 p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1 rounded-lg border border-zinc-400 bg-white px-3 py-1.5 text-sm font-mono font-medium text-zinc-900 shadow-sm">
          <Layers className="size-3.5 text-zinc-700" />
          {block.label}
        </span>
        <button
          type="button"
          onClick={onDelete}
          disabled={isDeleting}
          className="rounded-lg p-1.5 text-zinc-500 transition-colors hover:bg-zinc-700/60 hover:text-red-500 disabled:opacity-50 disabled:cursor-not-allowed"
          aria-label="Delete block"
        >
          <Trash2 className="size-3.5" />
        </button>
      </div>
      {(block.slides ?? []).length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1.5">
          {(block.slides ?? []).map((s) => (
            <span
              key={s.id}
              className={cn(
                "inline-flex items-center rounded-lg px-2.5 py-1 text-xs font-medium",
                slideBadgeClasses(s.stain_type)
              )}
            >
              {s.label ?? `${block.label}-${s.stain_type}`}
            </span>
          ))}
        </div>
      )}
      <div className="flex items-center gap-1.5">
        {isRequestingSlide ? (
          <>
            <div className="flex flex-wrap gap-1.5">
              {STAIN_BUTTONS.map(({ stain, label }) => (
                <button
                  key={stain}
                  type="button"
                  onClick={() => handleStainClick(stain)}
                  className={cn(
                    "rounded-lg px-2.5 py-1.5 text-xs font-medium transition-all hover:opacity-90",
                    slideBadgeClasses(stain)
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setIsRequestingSlide(false)}
              className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-700/60 hover:text-zinc-200"
              aria-label="Cancel"
            >
              <X className="size-3.5" />
            </button>
          </>
        ) : (
          <Button
            size="sm"
            variant="ghost"
            className="h-7 rounded-lg px-2.5 text-xs font-medium text-zinc-400 hover:bg-zinc-700/60 hover:text-zinc-200"
            onClick={() => setIsRequestingSlide(true)}
          >
            + Request Slide
          </Button>
        )}
      </div>
    </div>
  );
}

export interface MacroWorkspaceData {
  id: string;
  patient_name: string;
  dob?: string | null;
  clinical_info?: string | null;
  macroscopic_description?: string | null;
  request_url?: string | null;
  specimen_type?: string | null;
  specimens?: Specimen[];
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

export function MacroWorkspaceClient({
  caseData,
  caseId,
}: {
  caseData: MacroWorkspaceData;
  caseId: string;
}) {
  const aiEnabled = isAiEnabled();
  const [specimens, setSpecimens] = useState<Specimen[]>(caseData.specimens ?? []);
  const [macroscopicDescription, setMacroscopicDescription] = useState(
    caseData.macroscopic_description ?? ""
  );
  const [savingMacro, setSavingMacro] = useState(false);
  const [printToast, setPrintToast] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [finishError, setFinishError] = useState<string | null>(null);
  const [unprocessedDrafts, setUnprocessedDrafts] = useState<Record<string, string>>({});
  const [markingSpecimenId, setMarkingSpecimenId] = useState<string | null>(null);
  const [isPolishing, setIsPolishing] = useState(false);
  const [isReviewing, setIsReviewing] = useState(false);
  const [originalText, setOriginalText] = useState("");
  const [suggestedText, setSuggestedText] = useState("");
  const [isAddingBlock, setIsAddingBlock] = useState(false);
  const [deletingBlockId, setDeletingBlockId] = useState<string | null>(null);

  const saveMacroscopic = useCallback(
    async (text: string) => {
      setSavingMacro(true);
      const { error } = await supabase
        .from("cases")
        .update({ macroscopic_description: text })
        .eq("id", caseId);
      if (error) console.error("Macro save error:", JSON.stringify(error, null, 2));
      setSavingMacro(false);
    },
    [caseId]
  );

  useEffect(() => {
    if (typeof window !== "undefined") {
      localStorage.setItem("lastMacroCaseId", caseId);
      window.dispatchEvent(
        new CustomEvent("lastMacroCaseIdUpdated", { detail: caseId })
      );
    }
  }, [caseId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (macroscopicDescription !== (caseData.macroscopic_description ?? "")) {
        saveMacroscopic(macroscopicDescription);
      }
    }, 800);
    return () => clearTimeout(timer);
  }, [macroscopicDescription, caseData.macroscopic_description, saveMacroscopic]);

  const [dictationNote, setDictationNote] = useState<string | null>(null);
  const { listeningField, notice, toggle: toggleDictation } = useFieldDictation((text) => {
    void fetch("/api/foundation", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "dictate", caseId, text }),
    });
    setDictationNote("Draft sent to the secretary.");
  });

  const handleAiRefine = async () => {
    if (!macroscopicDescription.trim()) return;
    setIsPolishing(true);
    try {
      await ensureAiAccess();
      const result = await refineMacroDescriptionAction(macroscopicDescription);
      setOriginalText(macroscopicDescription);
      setSuggestedText(result);
      setIsReviewing(true);
    } catch (error) {
      console.error("AI refine error:", error);
    } finally {
      setIsPolishing(false);
    }
  };

  const handleAcceptSuggestion = async () => {
    setMacroscopicDescription(suggestedText);
    await saveMacroscopic(suggestedText);
    setIsReviewing(false);
    setOriginalText("");
    setSuggestedText("");
  };

  const handleRejectSuggestion = () => {
    setIsReviewing(false);
    setOriginalText("");
    setSuggestedText("");
  };

  const handleAddBlock = async (specimenId: string, specimenLabel: string) => {
    if (isAddingBlock) return;
    setIsAddingBlock(true);
    try {
      const specimen = specimens.find((s) => s.id === specimenId);
      if (!specimen) {
        console.error("Block insert: specimen not found", { specimenId, specimens: specimens.map((s) => s.id) });
        return;
      }
      const existingBlocks = specimen.blocks ?? [];
      const maxNum = existingBlocks.reduce((max, b) => {
        if (!b.label?.startsWith(specimenLabel)) return max;
        const suffix = b.label.slice(specimenLabel.length);
        const n = /^\d+$/.test(suffix) ? parseInt(suffix, 10) : 0;
        return Math.max(max, n);
      }, 0);
      const nextNum = maxNum + 1;
      const newLabel = `${specimenLabel}${nextNum}`;

      const cassetteCode = blockCode(caseId, newLabel);
      const insertPayload = {
        specimen_id: specimen.id,
        label: newLabel,
        status: "pending" as const,
        qr_code_string: cassetteCode,
      };

      const { data: newBlock, error: blockError } = await supabase
        .from("blocks")
        .insert(insertPayload)
        .select("id, label, specimen_id")
        .single();

      if (blockError) {
        console.error("Block insert error:", JSON.stringify(blockError, null, 2));
        return;
      }

      const heLabel = `${newBlock.label}-HE`;
      const heCode = slideCode(caseId, heLabel);
      const slidePayload = {
        block_id: newBlock.id,
        stain_type: "HE",
        label: heLabel,
        status: "pending" as const,
        qr_code_string: heCode,
      };

      const { data: newSlide, error: slideError } = await supabase
        .from("slides")
        .insert(slidePayload)
        .select("id, block_id, stain_type, label, status, created_at")
        .single();

      if (slideError) {
        console.error("Slide insert error (auto-HE):", JSON.stringify(slideError, null, 2));
      }

      const blockWithSlide: Block = {
        ...newBlock,
        qr_code_string: cassetteCode,
        slides: newSlide ? [{ ...(newSlide as Slide), qr_code_string: heCode }] : [],
      };

      setSpecimens((prev) =>
        prev.map((s) =>
          s.id === specimenId
            ? {
                ...s,
                blocks: [...(s.blocks ?? []), blockWithSlide],
              }
            : s
        )
      );

      const printed = await printCassetteLabel(caseId, newLabel, caseData.patient_name);
      setPrintToast(printed);
      setTimeout(() => setPrintToast(false), 2500);
    } finally {
      setIsAddingBlock(false);
    }
  };

  const handleDeleteBlock = async (blockId: string) => {
    if (deletingBlockId) return;
    setDeletingBlockId(blockId);
    try {
      const { error } = await supabase.from("blocks").delete().eq("id", blockId);
      if (error) {
        console.error("Block delete error:", JSON.stringify(error, null, 2));
        return;
      }
      setSpecimens((prev) =>
        prev.map((s) => ({
          ...s,
          blocks: (s.blocks ?? []).filter((b) => b.id !== blockId),
        }))
      );
    } finally {
      setDeletingBlockId(null);
    }
  };

  const handleAddSlide = async (
    blockId: string,
    blockLabel: string,
    stain: SlideStain
  ) => {
    const label = `${blockLabel}-${stain}`;
    const code = slideCode(caseId, label);
    const insertPayload = {
      block_id: blockId,
      stain_type: String(stain),
      label,
      status: "pending" as const,
      qr_code_string: code,
    };

    const { data: newSlide, error } = await supabase
      .from("slides")
      .insert(insertPayload)
      .select("id, block_id, stain_type, label, status, created_at")
      .single();

    if (error) {
      console.error("Slide insert error:", JSON.stringify(error, null, 2));
      return;
    }

    setSpecimens((prev) =>
      prev.map((s) => ({
        ...s,
        blocks: (s.blocks ?? []).map((b) =>
          b.id === blockId
            ? {
                ...b,
                slides: [...(b.slides ?? []), { ...(newSlide as Slide), qr_code_string: code }],
              }
            : b
        ),
      }))
    );
  };

  const handleMarkUnprocessed = async (specimenId: string) => {
    const reason = unprocessedReason(unprocessedDrafts[specimenId]);
    if (!reason) {
      setFinishError("A reason is required to mark a specimen not processed.");
      return;
    }
    setMarkingSpecimenId(specimenId);
    const { error } = await supabase
      .from("specimens")
      .update({ unprocessed_reason: reason })
      .eq("id", specimenId);
    if (error) {
      setFinishError(error.message);
      setMarkingSpecimenId(null);
      return;
    }
    setSpecimens((prev) =>
      prev.map((specimen) =>
        specimen.id === specimenId ? { ...specimen, unprocessed_reason: reason } : specimen
      )
    );
    setFinishError(null);
    setMarkingSpecimenId(null);
  };

  const handleFinishCase = async () => {
    const refused = grossingFinishRefusal(specimens);
    if (refused) {
      setFinishError(refused);
      return;
    }
    setFinishing(true);
    setFinishError(null);
    const { error } = await supabase
      .from("cases")
      .update({ status: "macro_done" })
      .eq("id", caseId);
    if (error) {
      setFinishError(error.message);
      setFinishing(false);
      return;
    }
    setFinishing(false);
    window.location.href = "/macro";
  };

  const age = calculateAge(caseData.dob);

  return (
    <div
      className={cn(
        "flex h-full flex-col bg-zinc-950",
        inter.variable
      )}
      style={{ fontFamily: "var(--font-inter), sans-serif" }}
    >
      {/* Top Bar - Patient Info */}
      <header className="flex shrink-0 items-center justify-between border-b border-zinc-500 bg-zinc-950/90 px-6 py-4 backdrop-blur-md">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex flex-wrap items-baseline gap-2 text-sm">
            <span className="font-bold text-white">{caseData.patient_name}</span>
            <span className="text-zinc-200">|</span>
            <span className="font-mono font-medium text-white">{caseId}</span>
            <label className="ml-4 text-xs text-zinc-300">
              Complexity
              <select
                className="ml-2 rounded-md border border-zinc-600 bg-zinc-900 px-2 py-1"
                defaultValue={String((caseData as { complexity?: number }).complexity ?? 2)}
                onChange={(event) => {
                  void fetch("/api/foundation", {
                    method: "POST",
                    headers: { "content-type": "application/json" },
                    body: JSON.stringify({ action: "setComplexity", caseId, score: Number(event.target.value) }),
                  });
                }}
              >
                <option value="1">1</option>
                <option value="2">2</option>
                <option value="3">3</option>
                <option value="4">4</option>
              </select>
            </label>
            <span className="text-zinc-200">|</span>
            <span className="text-zinc-200">
              DOB: <span className="font-medium text-white">{formatDob(caseData.dob)}</span>
            </span>
            <span className="text-zinc-200">|</span>
            <span className="text-zinc-200">
              Age: <span className="font-medium text-white">{age != null ? `${age} years` : "—"}</span>
            </span>
          </div>
        </div>
        <div className="flex flex-col items-end gap-2">
          <Button
            onClick={handleFinishCase}
            disabled={finishing}
            className="rounded-full bg-emerald-600 px-5 font-medium text-white hover:bg-emerald-500"
          >
            <CheckCircle className="mr-2 size-4" />
            {finishing ? "Finishing..." : "Finish Case"}
          </Button>
          {finishError && (
            <p className="max-w-sm text-right text-xs text-amber-300" role="alert">
              {finishError}
            </p>
          )}
        </div>
      </header>
      <div className="shrink-0 border-b border-zinc-800 px-6 py-3">
        <GrossCamera caseId={caseId} specimens={specimens.map((specimen) => ({ id: specimen.id, label: specimen.label }))} />
      </div>

      {/* Three-Column Layout */}
      <div className="flex flex-1 min-h-0">
        {/* Left Panel - Tabs */}
        <aside className="w-96 shrink-0 border-r border-zinc-500 bg-zinc-900/30 flex flex-col overflow-hidden">
          <Tabs defaultValue="scanned" className="flex flex-1 flex-col overflow-hidden">
            <TabsList className="mx-4 mt-4 shrink-0 rounded-xl bg-zinc-700/60 p-1">
              <TabsTrigger value="scanned" className="rounded-lg text-zinc-200">
                <FileText className="mr-2 size-4" />
                Scanned Form
              </TabsTrigger>
              <TabsTrigger value="specimens" className="rounded-lg text-zinc-200">
                <Box className="mr-2 size-4" />
                Specimen & Blocks
              </TabsTrigger>
            </TabsList>
            <TabsContent value="scanned" className="flex-1 overflow-hidden p-4 mt-0">
              <div className="h-full rounded-2xl border border-zinc-500 bg-zinc-950 overflow-hidden">
                {caseData.request_url ? (
                  <iframe
                    src={caseData.request_url}
                    title="Scanned Request"
                    className="w-full h-full min-h-[400px]"
                  />
                ) : (
                  <div className="flex h-64 items-center justify-center text-zinc-200">
                    No PDF uploaded
                  </div>
                )}
              </div>
            </TabsContent>
            <TabsContent value="specimens" className="flex-1 overflow-auto p-4 mt-0">
              <div className="space-y-4">
                <CaseLabels labels={collectCaseLabels(caseId, specimens)} />
                {specimens.length === 0 ? (
                  <p className="text-sm text-zinc-200">
                    No specimens for this case.
                  </p>
                ) : (
                  specimens.map((spec) => (
                    <div
                      key={spec.id}
                      className="rounded-2xl border border-zinc-500 bg-zinc-900/50 p-4 backdrop-blur-sm"
                    >
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                          <Box className="size-5 text-zinc-200" />
                          <span className="font-semibold text-white">
                            Specimen {spec.label}
                          </span>
                        </div>
                        <Button
                          size="sm"
                          disabled={isAddingBlock}
                          className="rounded-full bg-blue-600 px-4 font-medium text-white shadow-sm hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
                          onClick={() => handleAddBlock(spec.id, spec.label)}
                        >
                          <Plus className="mr-1.5 size-4" />
                          {isAddingBlock ? "Adding..." : "Add Block"}
                        </Button>
                      </div>
                      <div className="space-y-3">
                        {(spec.blocks ?? []).map((b) => (
                          <BlockItem
                            key={b.id}
                            block={b}
                            onAddSlide={(stain) =>
                              handleAddSlide(b.id, b.label, stain)
                            }
                            onDelete={() => handleDeleteBlock(b.id)}
                            isDeleting={deletingBlockId === b.id}
                          />
                        ))}
                        {(spec.blocks ?? []).length === 0 && (
                          <div className="space-y-2">
                            <span className="text-xs text-zinc-200">
                              No blocks yet
                            </span>
                            {unprocessedReason(spec.unprocessed_reason) ? (
                              <p className="text-xs text-amber-300">
                                Not processed: {unprocessedReason(spec.unprocessed_reason)}
                              </p>
                            ) : (
                              <div className="flex flex-col gap-2">
                                <Input
                                  value={unprocessedDrafts[spec.id] ?? ""}
                                  onChange={(event) =>
                                    setUnprocessedDrafts((prev) => ({
                                      ...prev,
                                      [spec.id]: event.target.value,
                                    }))
                                  }
                                  placeholder="Reason if this specimen is not processed"
                                  className="h-8 border-zinc-600 bg-zinc-900 text-xs text-white"
                                />
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  disabled={markingSpecimenId === spec.id}
                                  className="h-8 rounded-full border-zinc-500 text-xs text-zinc-100"
                                  onClick={() => void handleMarkUnprocessed(spec.id)}
                                >
                                  {markingSpecimenId === spec.id ? "Saving..." : "Mark not processed"}
                                </Button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </TabsContent>
          </Tabs>
        </aside>

        {/* Right Panel - Clinical & Macro */}
        <main className="flex-1 overflow-auto p-6">
          <div className="mx-auto max-w-2xl space-y-6">
            <section className="rounded-2xl border border-zinc-500 bg-zinc-900/50 p-6 backdrop-blur-md">
              <h3 className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-white">
                <FileText className="size-4" />
                Clinical Information
              </h3>
              <div className="rounded-lg border border-zinc-500 bg-zinc-900/70 p-4 text-sm text-white whitespace-pre-wrap">
                {caseData.clinical_info || "—"}
              </div>
            </section>
            <section className="rounded-2xl border border-zinc-500 bg-zinc-900/50 p-6 backdrop-blur-md">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-white">
                  <FileText className="size-4" />
                  Macroscopic Description
                  {savingMacro && (
                    <span className="text-xs font-normal text-zinc-200">
                      Saving...
                    </span>
                  )}
                </h3>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => void toggleDictation("macro", macroscopicDescription, setMacroscopicDescription)}
                    className={cn(
                      "group relative inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-zinc-200 transition-all hover:bg-zinc-800/80 hover:text-white",
                      listeningField === "macro" && "text-red-400"
                    )}
                    title="Dictate the description"
                  >
                    <Mic className={cn("size-3.5", listeningField === "macro" && "animate-pulse text-red-400")} />
                    {listeningField === "macro" ? "Listening" : "Dictate"}
                  </button>
                  {(notice || dictationNote) && (
                    <span className="text-xs text-zinc-300">{notice || dictationNote}</span>
                  )}
                  {aiEnabled && (
                    <button
                      type="button"
                      onClick={handleAiRefine}
                      disabled={isPolishing}
                      className={cn(
                        "group inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-all",
                        "text-zinc-200 hover:bg-zinc-800/80 hover:text-white disabled:opacity-50"
                      )}
                      title="Refine with AI"
                    >
                      <Sparkles className="size-3.5" />
                      {isPolishing ? "Refining..." : "Refine AI"}
                    </button>
                  )}
                </div>
              </div>
              <TextBlockPicker
                organ={organOf(caseData.specimen_type)}
                section="macro"
                value={macroscopicDescription}
                onChange={setMacroscopicDescription}
              />
              <Textarea
                value={macroscopicDescription}
                onChange={(e) => setMacroscopicDescription(e.target.value)}
                placeholder="Enter macroscopic findings..."
                rows={12}
                className="border-zinc-500 bg-zinc-900/70 text-white placeholder:text-zinc-400 focus:border-zinc-400"
              />
              <div className="mt-2">
                <JargonHints
                  text={macroscopicDescription}
                  onReplace={(heard, term) => setMacroscopicDescription((current) => replaceHeard(current, heard, term))}
                />
              </div>
            </section>
          </div>
        </main>
      </div>

      {/* AI Review Modal */}
      {aiEnabled && isReviewing && (
        <>
          <div
            className="fixed inset-0 z-[120] bg-black/60 backdrop-blur-md"
            onClick={handleRejectSuggestion}
            aria-hidden
          />
          <div
            className="fixed left-1/2 top-1/2 z-[121] w-full max-w-4xl -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-2xl border border-zinc-500 bg-zinc-900/95 shadow-2xl backdrop-blur-xl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="review-ai-title"
          >
            <div className="flex flex-col max-h-[85vh]">
              <div className="flex shrink-0 items-center justify-between border-b border-zinc-500 px-6 py-4">
                <h2 id="review-ai-title" className="text-lg font-semibold text-white">
                  Review Improvements
                </h2>
                <button
                  type="button"
                  onClick={handleRejectSuggestion}
                  className="rounded-lg p-2 text-zinc-200 hover:bg-zinc-800 hover:text-white"
                  aria-label="Close"
                >
                  <X className="size-5" />
                </button>
              </div>
              <div className="flex-1 overflow-auto p-6">
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-white">
                      Original
                    </label>
                    <textarea
                      readOnly
                      value={originalText}
                      rows={12}
                      className="w-full resize-none rounded-xl border border-zinc-500 bg-zinc-900/70 p-4 text-sm text-white"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-white">
                      Refined
                    </label>
                    <textarea
                      readOnly
                      value={suggestedText}
                      rows={12}
                      className="w-full resize-none rounded-xl border border-zinc-500 bg-zinc-900/70 p-4 text-sm text-white"
                    />
                  </div>
                </div>
              </div>
              <div className="flex shrink-0 justify-end gap-3 border-t border-zinc-500 bg-zinc-900/80 px-6 py-4">
                <Button
                  variant="outline"
                  onClick={handleRejectSuggestion}
                  className="rounded-full border-zinc-500 text-zinc-200 hover:bg-zinc-800 hover:text-white"
                >
                  <XCircle className="mr-2 size-4" />
                  Discard
                </Button>
                <Button
                  onClick={handleAcceptSuggestion}
                  className="rounded-full bg-emerald-600 text-white hover:bg-emerald-500"
                >
                  <Check className="mr-2 size-4" />
                  Accept Changes
                </Button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Print Toast */}
      {printToast && (
        <div className="fixed bottom-24 left-1/2 z-[110] -translate-x-1/2 flex items-center gap-2 rounded-xl border border-zinc-500 bg-zinc-900 px-6 py-3 text-sm font-medium text-white shadow-xl backdrop-blur-md">
          <Printer className="size-5 animate-pulse text-blue-400" />
          Cassette label downloaded. No printer is connected.
        </div>
      )}
    </div>
  );
}
