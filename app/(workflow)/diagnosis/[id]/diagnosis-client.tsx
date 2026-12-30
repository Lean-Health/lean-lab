"use client";

import { useCallback, useEffect, useMemo, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  Mic,
  Sparkles,
  FileText,
  Save,
  Monitor,
  PlusCircle,
  X,
  ChevronDown,
  ChevronRight,
} from "lucide-react";
import jsPDF from "jspdf";

import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { usesFoundationApi } from "@/lib/data-mode";
import { supabase } from "@/lib/supabase";
import { polishTextAction } from "@/app/actions/ai-polish";
import { isAiEnabled } from "@/core/ai/provider";
import { reportSigner, stainsForRequest } from "@/core/domain/demo-flow";
import { organOf } from "@/core/domain/foundation";
import { buildReportDocument, type ReportDocument, type ReportSignature } from "@/core/domain/report-document";
import { CaseHistory } from "@/components/workflow/CaseHistory";
import { GrossCamera } from "@/components/workflow/GrossCamera";
import { JargonHints } from "@/components/workflow/JargonHints";
import { replaceHeard } from "@/lib/jargon";
import { useFieldDictation } from "@/components/workflow/use-dictation";
import { TextBlockPicker } from "@/components/workflow/TextBlockPicker";
import { ensureAiAccess } from "@/components/workflow/AiGate";
import { CaseLabels } from "@/components/workflow/CaseLabels";
import { collectCaseLabels, slideCode } from "@/lib/case-labels";

interface Slide {
  id: string;
  stain_type: string;
  label?: string | null;
  status?: string;
  qr_code?: string | null;
  image_url: string | null;
}

interface Block {
  id: string;
  label?: string;
  macro_description?: string | null;
  slides: Slide[];
}

function slideBadgeClasses(stain: string): string {
  switch (stain.toUpperCase()) {
    case "HE":
      return "bg-pink-500/20 text-pink-700 border border-pink-500/30";
    case "PAS":
      return "bg-fuchsia-500/20 text-fuchsia-700 border border-fuchsia-500/30";
    case "EVG":
      return "bg-purple-500/20 text-purple-700 border border-purple-500/30";
    case "Fe":
      return "bg-blue-500/20 text-blue-700 border border-blue-500/30";
    case "IHC":
      return "bg-amber-500/20 text-amber-700 border border-amber-500/30";
    case "MOLECULAR":
      return "bg-teal-500/20 text-teal-700 border border-teal-500/30";
    case "SPECIAL_STAIN":
      return "bg-orange-500/20 text-orange-700 border border-orange-500/30";
    default:
      return "bg-zinc-500/20 text-zinc-600 border border-zinc-500/30";
  }
}

interface Specimen {
  id: string;
  label: string;
  unprocessed_reason?: string | null;
  blocks: Block[];
}

interface CaseData {
  id: string;
  patient_name: string;
  status: string;
  dob?: string | null;
  specimen_type?: string | null;
  request_url?: string | null;
  micro_description?: string | null;
  macroscopic_description?: string | null;
  diagnosis_text?: string | null;
  description?: string | null;
  clinical_info?: string | null;
  immuno_text?: string | null;
  molecular_text?: string | null;
  origin?: string | null;
  origin_department?: string | null;
  created_at?: string | null;
  specimens: Specimen[];
}

const DEBOUNCE_MS = 800;
const MOCK_SLIDE_IMAGES = [
  "/demo-slides/he.svg",
  "/demo-slides/pas.svg",
  "/demo-slides/ihc.svg",
];

function slidePicture(stain: string | null | undefined, index: number): string {
  const name = String(stain ?? "").toUpperCase();
  if (name.includes("PAS")) return "/demo-slides/pas.svg";
  if (name.includes("IHC") || name.includes("HER") || name.includes("KI67") || name.includes("KI-67")) {
    return "/demo-slides/ihc.svg";
  }
  if (name === "HE" || name.includes("H&E") || name.includes("H AND E") || name.endsWith("-HE") || name.startsWith("HE")) {
    return "/demo-slides/he.svg";
  }
  return MOCK_SLIDE_IMAGES[index % MOCK_SLIDE_IMAGES.length];
}

function IconButton({
  icon: Icon,
  label,
  onClick,
  className,
  disabled,
  active,
}: {
  icon: React.ElementType;
  label: string;
  onClick: () => void;
  className?: string;
  disabled?: boolean;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={label}
      className={cn(
        "flex size-10 items-center justify-center rounded-xl text-zinc-300 transition-all hover:bg-zinc-800 hover:text-white",
        active && "bg-red-500/20 text-red-300",
        className
      )}
    >
      <Icon className="size-5" />
    </button>
  );
}

type FieldKey = "macro" | "immuno" | "molecular" | "diagnosis";

export function DiagnosisClient({
  caseData,
  caseId,
}: {
  caseData: CaseData;
  caseId: string;
}) {
  const router = useRouter();
  const aiEnabled = isAiEnabled();
  const [selectedSlideId, setSelectedSlideId] = useState<string | null>(null);
  const [clinicalText, setClinicalText] = useState(
    caseData.clinical_info ?? ""
  );
  const [macroText, setMacroText] = useState(
    caseData.macroscopic_description ?? ""
  );
  const [immunoText, setImmunoText] = useState(
    caseData.immuno_text ?? ""
  );
  const [molecularText, setMolecularText] = useState(
    caseData.molecular_text ?? ""
  );
  const [diagnosisText, setDiagnosisText] = useState(
    caseData.diagnosis_text ?? ""
  );
  const [isPolishing, setIsPolishing] = useState(false);
  const [polishTarget, setPolishTarget] = useState<FieldKey | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [toast, setToast] = useState<{
    message: string;
    type: "success" | "error";
  } | null>(null);
  const saveRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const editorPanelRef = useRef<HTMLDivElement>(null);
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
  const [requestStainsOpen, setRequestStainsOpen] = useState(false);
  const [requestStainsBlock, setRequestStainsBlock] = useState<{ id: string; label: string } | null>(null);
  const [requestStainsSelected, setRequestStainsSelected] = useState<string | null>(null);
  const [requestStainsSubmitting, setRequestStainsSubmitting] = useState(false);
  const [signModalOpen, setSignModalOpen] = useState(false);
  const [signModalSubmitting, setSignModalSubmitting] = useState(false);
  const [immunoExpanded, setImmunoExpanded] = useState(!!(caseData.immuno_text ?? "").trim());
  const [molecularExpanded, setMolecularExpanded] = useState(!!(caseData.molecular_text ?? "").trim());
  const [requestFamily, setRequestFamily] = useState<"IHC" | "MOLECULAR" | "any">("any");

  const allSlides = useMemo(() => {
    return (
      caseData?.specimens?.flatMap((s) =>
        (s.blocks ?? []).flatMap((b) => b.slides ?? [])
      ) ?? []
    );
  }, [caseData]);

  const slideStripItems = useMemo(() => {
    if (allSlides.length > 0 && caseData.specimens?.length) {
      let globalIdx = 0;
      return caseData.specimens.flatMap((specimen) =>
        (specimen.blocks ?? []).flatMap((block) =>
          (block.slides ?? []).map((slide) => {
            globalIdx++;
            const displayLabel =
              slide.label ?? `${block.label ?? specimen.label}-${slide.stain_type}`;
            return {
              ...slide,
              label: displayLabel,
              thumbUrl: slide.image_url ?? slidePicture(slide.stain_type, globalIdx - 1),
            };
          })
        )
      );
    }
    return [
      {
        id: "mock-a1",
        stain_type: "H&E",
        image_url: null,
        status: "ready",
        label: "A1 - H&E",
        thumbUrl: MOCK_SLIDE_IMAGES[0],
      },
      {
        id: "mock-a2",
        stain_type: "PAS",
        image_url: null,
        status: "ready",
        label: "A2 - PAS",
        thumbUrl: MOCK_SLIDE_IMAGES[1],
      },
    ];
  }, [allSlides, caseData.specimens]);

  const SLIDE_VIEWER_URLS = MOCK_SLIDE_IMAGES;
  const selectedSlide =
    slideStripItems.find((slide) => slide.id === selectedSlideId) ?? null;

  useEffect(() => {
    if (typeof window !== "undefined") {
      localStorage.setItem("lastActiveCaseId", caseId);
      localStorage.setItem("lastDiagnosisCaseId", caseId);
      window.dispatchEvent(
        new CustomEvent("lastDiagnosisCaseIdUpdated", { detail: caseId })
      );
    }
  }, [caseId]);

  useEffect(() => {
    const clinical = caseData.clinical_info ?? "";
    const macro = caseData.macroscopic_description ?? "";
    const immuno = caseData.immuno_text ?? "";
    const molecular = caseData.molecular_text ?? "";
    const diagnosis = caseData.diagnosis_text ?? "";
    setClinicalText(clinical);
    setMacroText(macro);
    setImmunoText(immuno);
    setMolecularText(molecular);
    setDiagnosisText(diagnosis);
    setImmunoExpanded(!!immuno.trim());
    setMolecularExpanded(!!molecular.trim());
    lastSavedRef.current = {
      clinical,
      macro,
      immuno,
      molecular,
      diagnosis,
    };
  }, [
    caseData.clinical_info,
    caseData.macroscopic_description,
    caseData.immuno_text,
    caseData.molecular_text,
    caseData.diagnosis_text,
  ]);

  useEffect(() => {
    if (!selectedSlideId && slideStripItems.length > 0) {
      setSelectedSlideId(slideStripItems[0].id);
    }
  }, [slideStripItems, selectedSlideId]);

  const saveAllFields = useCallback(async () => {
    const { error } = await supabase
      .from("cases")
      .update({
        clinical_info: clinicalText,
        macroscopic_description: macroText,
        immuno_text: immunoText,
        molecular_text: molecularText,
        diagnosis_text: diagnosisText,
      })
      .eq("id", caseId);

    if (error) {
      console.error("❌ SUPABASE ERROR:", error);
      const detailMsg = `Error: ${error.message} (Code: ${(error as { code?: string }).code ?? "N/A"})`;
      setToast({ message: detailMsg, type: "error" });
      setTimeout(() => setToast(null), 6000);
      alert(detailMsg);
      return;
    }
    lastSavedRef.current = {
      clinical: clinicalText,
      macro: macroText,
      immuno: immunoText,
      molecular: molecularText,
      diagnosis: diagnosisText,
    };
    setLastSavedAt(Date.now());
  }, [caseId, clinicalText, diagnosisText, immunoText, macroText, molecularText]);

  useEffect(() => {
    if (saveRef.current) clearTimeout(saveRef.current);
    saveRef.current = setTimeout(() => {
      void saveAllFields();
      saveRef.current = null;
    }, DEBOUNCE_MS);
    return () => {
      if (saveRef.current) clearTimeout(saveRef.current);
    };
  }, [saveAllFields]);

  const { listeningField, notice, toggle: toggleDictation, clearNotice } = useFieldDictation((text) => {
    void fetch("/api/foundation", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "dictate", caseId, text }),
    }).then(() => {
      setToast({ message: "Draft sent to the secretary.", type: "success" });
      setTimeout(() => setToast(null), 6500);
    });
  });
  const isListening = listeningField !== null;
  const activeField = listeningField as FieldKey | null;

  useEffect(() => {
    if (!notice) return;
    setToast({ message: notice, type: "error" });
    clearNotice();
  }, [notice, clearNotice]);

  const applyDictation = (field: FieldKey, value: string) => {
    if (field === "macro") setMacroText(value);
    else if (field === "immuno") setImmunoText(value);
    else if (field === "molecular") setMolecularText(value);
    else setDiagnosisText(value);
  };

  const handleToggleDictation = (field: FieldKey) => {
    const text = field === "macro" ? macroText : field === "immuno" ? immunoText : field === "molecular" ? molecularText : diagnosisText;
    void toggleDictation(field, text, (value) => applyDictation(field, value));
  };

  const handleSaveNow = async () => {
    setIsSaving(true);
    const { error } = await supabase
      .from("cases")
      .update({
        clinical_info: clinicalText,
        macroscopic_description: macroText,
        immuno_text: immunoText,
        molecular_text: molecularText,
        diagnosis_text: diagnosisText,
      })
      .eq("id", caseId);

    setIsSaving(false);
    if (error) {
      console.error("❌ SUPABASE ERROR:", error);
      const detailMsg = `Error: ${error.message} (Code: ${(error as { code?: string }).code ?? "N/A"})`;
      setToast({ message: detailMsg, type: "error" });
      setTimeout(() => setToast(null), 6000);
      alert(detailMsg);
      return;
    }
    lastSavedRef.current = {
      clinical: clinicalText,
      macro: macroText,
      immuno: immunoText,
      molecular: molecularText,
      diagnosis: diagnosisText,
    };
    setLastSavedAt(Date.now());
    setToast({ message: "Save completed", type: "success" });
    setTimeout(() => setToast(null), 2000);
  };

  const handleAiPolish = async (field: FieldKey) => {
    const source =
      field === "macro"
        ? macroText
        : field === "immuno"
          ? immunoText
          : field === "molecular"
            ? molecularText
            : diagnosisText;
    if (!source.trim()) return;

    setPolishTarget(field);
    setIsPolishing(true);
    try {
      await ensureAiAccess();
      const result = await polishTextAction(source);
      if (field === "macro") setMacroText(result);
      else if (field === "immuno") setImmunoText(result);
      else if (field === "molecular") setMolecularText(result);
      else setDiagnosisText(result);
      setToast({ message: "Text polished", type: "success" });
      setTimeout(() => setToast(null), 2000);
    } catch (error) {
      setToast({
        message: error instanceof Error ? error.message : "AI Polish failed",
        type: "error",
      });
      setTimeout(() => setToast(null), 4000);
    } finally {
      setIsPolishing(false);
      setPolishTarget(null);
    }
  };

  const handleOpenRequestExtraTest = (blockId: string, blockLabel: string) => {
    setRequestFamily("any");
    setRequestStainsBlock({ id: blockId, label: blockLabel });
    setRequestStainsSelected(null);
    setRequestStainsOpen(true);
  };

  const handleRequestLab = async (kind: "IHC" | "MOLECULAR") => {
    const block = caseData.specimens?.flatMap((specimen) => specimen.blocks ?? [])[0];
    if (!block?.id) {
      setToast({
        message: "This case has no block yet. Finish grossing before requesting extra tests.",
        type: "error",
      });
      setTimeout(() => setToast(null), 4000);
      return;
    }
    const choices = stainsForRequest(kind);
    if (!(await confirmFixation(choices[0]?.displayLabel ?? kind))) return;
    setRequestFamily(kind);
    setRequestStainsBlock({ id: block.id, label: block.label ?? "A1" });
    setRequestStainsSelected(choices[0]?.displayLabel ?? null);
    setRequestStainsOpen(true);
  };

  const handleRequestExtraTestSubmit = async () => {
    if (!requestStainsBlock || !requestStainsSelected) return;
    const option = stainsForRequest("any").find((o) => o.displayLabel === requestStainsSelected);
    if (!option) return;
    if (!(await confirmFixation(option.displayLabel))) return;

    setRequestStainsSubmitting(true);
    const slideLabel = `${requestStainsBlock.label}-${option.labelSuffix}`;

    const { error: slideError } = await supabase.from("slides").insert({
      block_id: requestStainsBlock.id,
      stain_type: option.stainType,
      label: slideLabel,
      qr_code_string: slideCode(caseId, slideLabel),
      status: "pending",
    });

    if (slideError) {
      setRequestStainsSubmitting(false);
      setToast({ message: slideError.message ?? "Failed to add slide", type: "error" });
      setTimeout(() => setToast(null), 3000);
      return;
    }

    const { error: caseError } = await supabase
      .from("cases")
      .update({ status: "processing" })
      .eq("id", caseId);

    setRequestStainsSubmitting(false);
    setRequestStainsOpen(false);
    setRequestStainsBlock(null);
    setRequestStainsSelected(null);

    if (caseError) {
      setToast({ message: caseError.message ?? "Failed to update case", type: "error" });
      setTimeout(() => setToast(null), 3000);
      return;
    }
    const section = option.stainType === "MOLECULAR" ? "molecular" : option.stainType === "IHC" ? "ihc" : "histology";
    const orderResponse = await fetch("/api/foundation", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        action: "createOrder",
        caseId,
        blockId: requestStainsBlock.id,
        orderType: option.stainType,
        marker: option.displayLabel,
        section,
      }),
    });
    if (!orderResponse.ok) {
      setToast({ message: "The slide is pending, but the lab order was not recorded.", type: "error" });
      setTimeout(() => setToast(null), 4000);
      return;
    }
    setToast({ message: "Request sent to Micro. Case is now processing.", type: "success" });
    setTimeout(() => router.push("/diagnosis"), 1500);
  };

  const handleConfirmSignature = async () => {
    setSignModalSubmitting(true);
    if (usesFoundationApi()) {
      const response = await fetch("/api/foundation", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "sign",
          caseId,
          clinicalText,
          macroText,
          immunoText,
          molecularText,
          diagnosisText,
        }),
      });
      const body = await response.json();
      setSignModalSubmitting(false);
      setSignModalOpen(false);
      if (!response.ok) {
        setToast({ message: body.error ?? "Failed to sign", type: "error" });
        setTimeout(() => setToast(null), 3000);
        return;
      }
      const message = body.status === "pending_review"
        ? `Case #${caseId} is waiting for a senior signature.`
        : `Case #${caseId} signed successfully. Sent to Billing.`;
      setToast({ message, type: "success" });
      setTimeout(() => router.push("/diagnosis"), 1500);
      return;
    }
    const { error } = await supabase
      .from("cases")
      .update({
        status: "reported",
        billing_status: "ready",
        clinical_info: clinicalText,
        macroscopic_description: macroText,
        immuno_text: immunoText,
        molecular_text: molecularText,
        diagnosis_text: diagnosisText,
      })
      .eq("id", caseId);

    setSignModalSubmitting(false);
    setSignModalOpen(false);

    if (error) {
      setToast({ message: error.message ?? "Failed to sign", type: "error" });
      setTimeout(() => setToast(null), 3000);
      return;
    }
    setToast({ message: `Case #${caseId} signed successfully. Sent to Billing.`, type: "success" });
    setTimeout(() => router.push("/diagnosis"), 1500);
  };

  const formatDob = (d: string | null | undefined) => {
    if (!d) return "—";
    try {
      const date = new Date(d);
      if (isNaN(date.getTime())) return "—";
      return date.toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" });
    } catch {
      return "—";
    }
  };

  const [pathologistName, setPathologistName] = useState<string | null>(null);
  const [residentSignature, setResidentSignature] = useState<ReportSignature | null>(null);
  const [resultSignal, setResultSignal] = useState<string | null>(null);
  useEffect(() => {
    fetch("/api/session")
      .then((response) => response.json())
      .then((body) => setPathologistName(body.session?.name ?? null))
      .catch(() => setPathologistName(null));
  }, [signModalOpen]);

  useEffect(() => {
    fetch(`/api/foundation?view=report&caseId=${encodeURIComponent(caseId)}`)
      .then((response) => response.json())
      .then((body) => {
        if (!body.data?.resident) {
          setResidentSignature(null);
          return;
        }
        setResidentSignature({
          role: "Resident",
          name: String(body.data.resident),
          at: body.data.residentAt ? new Date(String(body.data.residentAt)).toLocaleString("en-GB") : "",
        });
      })
      .catch(() => setResidentSignature(null));
    fetch(`/api/foundation?view=typing&caseId=${encodeURIComponent(caseId)}`)
      .then((response) => response.json())
      .then((body) => {
        if (body.data?.status === "typed" && body.data.text) {
          setDiagnosisText((current) => (current.trim() ? current : String(body.data.text)));
        }
      })
      .catch(() => undefined);
    fetch(`/api/foundation?view=signal&caseId=${encodeURIComponent(caseId)}`)
      .then((response) => response.json())
      .then((body) => {
        const label = body.data?.label;
        setResultSignal(label && label !== "No ancillary order" ? String(label) : null);
      })
      .catch(() => setResultSignal(null));
  }, [caseId]);

  const confirmFixation = async (marker: string) => {
    const response = await fetch("/api/foundation", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "fixationCheck", caseId, marker }),
    });
    const body = await response.json().catch(() => ({}));
    const warning = body.data?.warning;
    if (!warning) return true;
    return window.confirm(`${warning}\n\nOrder this marker anyway?`);
  };

  const formatReportDate = (d: string | null | undefined) => {
    if (!d) return "—";
    try {
      return new Date(d).toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
    } catch {
      return "—";
    }
  };

  const currentReport = (): ReportDocument => {
    const specimens = (caseData.specimens ?? []).map((specimen) => {
      const blocks = (specimen.blocks ?? [])
        .map((block) => block.label)
        .filter(Boolean)
        .join(", ");
      return `${specimen.label}${blocks ? `: blocks ${blocks}` : ""}`;
    });
    return buildReportDocument({
      patientName: caseData.patient_name,
      dob: formatDob(caseData.dob),
      caseId,
      received: formatReportDate(caseData.created_at),
      department: caseData.origin_department ?? caseData.origin,
      specimenType: caseData.specimen_type,
      specimens,
      clinical: clinicalText,
      macro: macroText,
      microscopy: caseData.micro_description,
      immuno: immunoText,
      molecular: molecularText,
      diagnosis: diagnosisText,
      signer: reportSigner(pathologistName),
      signedAt: new Date().toLocaleString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }),
      signatures: [
        ...(residentSignature ? [residentSignature] : []),
        {
          role: "Pathologist",
          name: reportSigner(pathologistName),
          at: new Date().toLocaleString("en-GB", {
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          }),
        },
      ],
    });
  };

  const generatePDF = () => {
    const report = currentReport();
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 18;
    const maxWidth = pageWidth - 2 * margin;
    let y = margin;

    const ensureSpace = (needed: number) => {
      if (y + needed <= pageHeight - 24) return;
      doc.addPage();
      y = margin;
    };

    const writeBlock = (title: string, body: string) => {
      ensureSpace(20);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(12);
      doc.text(title, margin, y);
      y += 6;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      const lines = doc.splitTextToSize(body, maxWidth) as string[];
      ensureSpace(lines.length * 5);
      doc.text(lines, margin, y);
      y += lines.length * 5 + 6;
    };

    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.text(report.title, pageWidth / 2, y, { align: "center" });
    y += 10;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    for (const line of report.identity) {
      doc.text(line, margin, y);
      y += 5;
    }
    y += 4;
    for (const section of report.sections) writeBlock(section.title, section.body);
    for (const signature of report.signatures) {
      writeBlock(signature.role, `${signature.name} — ${signature.at}`);
    }

    const pageCount = doc.getNumberOfPages();
    for (let page = 1; page <= pageCount; page += 1) {
      doc.setPage(page);
      doc.setFontSize(9);
      doc.setFont("helvetica", "normal");
      doc.text(report.footer, margin, pageHeight - 10);
      doc.text(`Page ${page} of ${pageCount}`, pageWidth - margin, pageHeight - 10, {
        align: "right",
      });
    }

    const patientLastName =
      caseData.patient_name.split(" ").pop()?.toUpperCase() || "UNKNOWN";
    doc.save(`Report_${patientLastName}.pdf`);
  };

  const openExternalViewer = () => {
    const slide = slideStripItems.find((s) => s.id === selectedSlideId);
    const url = slide?.image_url || ("thumbUrl" in (slide ?? {}) ? (slide as { thumbUrl?: string }).thumbUrl : null) || SLIDE_VIEWER_URLS[0];
    window.open(url, "_blank");
  };

  const lastSavedRef = useRef({
    clinical: "",
    macro: "",
    immuno: "",
    molecular: "",
    diagnosis: "",
  });
  const hasUnsavedChanges =
    clinicalText !== lastSavedRef.current.clinical ||
    macroText !== lastSavedRef.current.macro ||
    immunoText !== lastSavedRef.current.immuno ||
    molecularText !== lastSavedRef.current.molecular ||
    diagnosisText !== lastSavedRef.current.diagnosis;

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-zinc-950 font-sans text-zinc-100">
      <header className="flex min-h-16 shrink-0 flex-wrap items-center justify-between gap-3 border-b border-zinc-800/80 bg-zinc-950/90 px-5 py-3 backdrop-blur-md">
        <div className="min-w-0 shrink-0">
          <h1 className="truncate text-xl font-semibold text-zinc-50">
            {caseData.patient_name}
          </h1>
          <p className="font-mono text-sm text-zinc-500">{caseData.id}</p>
          {resultSignal && <p className="text-sm text-amber-200">{resultSignal}</p>}
        </div>

        {/* Right: Actions */}
        <div className="flex shrink-0 items-center gap-2">
          {lastSavedAt && !hasUnsavedChanges && (
            <span className="text-xs text-zinc-500">Saved</span>
          )}
          <button
            type="button"
            onClick={handleSaveNow}
            disabled={isSaving}
            title={hasUnsavedChanges ? "Save (unsaved changes)" : "Save"}
            className={cn(
              "relative flex size-10 shrink-0 items-center justify-center rounded-xl text-zinc-300 transition-colors hover:bg-zinc-800 hover:text-white",
              hasUnsavedChanges && "text-blue-300"
            )}
          >
            <Save className="size-5" />
            {hasUnsavedChanges && (
              <span
                className="absolute -right-0.5 -top-0.5 size-2 rounded-full bg-red-500"
                aria-hidden
              />
            )}
          </button>
          <IconButton
            icon={FileText}
            label="Download PDF"
            onClick={generatePDF}
          />
          <IconButton
            icon={Monitor}
            label="Open Viewer"
            onClick={openExternalViewer}
          />
          <Button
            onClick={() => setSignModalOpen(true)}
            className="rounded-xl bg-emerald-600 px-5 font-semibold text-white shadow-md hover:bg-emerald-500"
          >
            Sign report
          </Button>
        </div>
      </header>
      <div className="border-b border-zinc-800 px-6 py-2">
        <CaseHistory caseId={caseData.id} />
      </div>
      <div className="shrink-0 border-b border-zinc-800 px-6 py-3">
        <GrossCamera
          caseId={caseData.id}
          canCapture={false}
          specimens={(caseData.specimens ?? []).map((specimen) => ({ id: specimen.id, label: specimen.label }))}
        />
      </div>

      {/* Main Content - Split View */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row">
        <aside className="flex max-h-[40vh] w-full shrink-0 flex-col border-b border-zinc-800 bg-zinc-950 lg:max-h-none lg:w-[38%] lg:border-b-0 lg:border-r">
          <Tabs defaultValue="explorer" className="flex min-h-0 flex-1 flex-col">
            <TabsList className="h-12 shrink-0 rounded-none border-b border-zinc-800 bg-transparent px-4">
              <TabsTrigger
                value="explorer"
                className="rounded-none border-b-2 border-transparent text-zinc-400 data-[state=active]:border-blue-400 data-[state=active]:text-blue-300"
              >
                Specimen Explorer
              </TabsTrigger>
              <TabsTrigger
                value="form"
                className="rounded-none border-b-2 border-transparent text-zinc-400 data-[state=active]:border-blue-400 data-[state=active]:text-blue-300"
              >
                Scanned Form
              </TabsTrigger>
            </TabsList>
            <TabsContent
              value="form"
              className="m-0 flex-1 overflow-auto p-4 data-[state=inactive]:hidden"
            >
              {caseData.request_url ? (
                <div className="relative min-h-[320px] w-full overflow-hidden rounded-xl border border-zinc-700 bg-zinc-900 lg:min-h-[600px]">
                  <iframe
                    src={caseData.request_url}
                    title="Scanned request form"
                    className="absolute inset-0 h-full w-full border-0"
                  />
                </div>
              ) : (
                <div className="flex min-h-[320px] w-full items-center justify-center rounded-xl border border-zinc-700 bg-zinc-900 lg:min-h-[600px]">
                  <p className="text-sm text-zinc-500">
                    No scanned request
                  </p>
                </div>
              )}
            </TabsContent>
            <TabsContent
              value="explorer"
              className="m-0 flex-1 overflow-auto p-4 data-[state=inactive]:hidden"
            >
              <div className="space-y-4">
                <CaseLabels
                  labels={collectCaseLabels(
                    caseId,
                    (caseData.specimens ?? []).map((specimen) => ({
                      label: specimen.label,
                      blocks: (specimen.blocks ?? []).map((block) => ({
                        label: block.label,
                        slides: (block.slides ?? []).map((slide) => ({
                          label: slide.label,
                          stain_type: slide.stain_type,
                          qr_code_string: slide.qr_code,
                        })),
                      })),
                    }))
                  )}
                />
                <section>
                  <h3 className="mb-2 text-sm font-medium text-zinc-300">
                    Specimen Explorer
                  </h3>
                  {caseData.specimens?.length ? (
                    <div className="space-y-3">
                      {caseData.specimens.map((specimen) => (
                        <div key={specimen.id} className="space-y-2">
                          <p className="text-xs font-medium text-zinc-500">
                            Specimen {specimen.label}
                          </p>
                          {specimen.unprocessed_reason?.trim() ? (
                            <p className="text-xs text-amber-300">
                              Not processed: {specimen.unprocessed_reason.trim()}
                            </p>
                          ) : null}
                          {(specimen.blocks ?? []).length > 0 ? (
                            (specimen.blocks ?? []).map((block) => (
                              <div
                                key={block.id}
                                className="rounded-lg border border-zinc-800 bg-zinc-900 p-3"
                              >
                                <div className="mb-2 flex items-center justify-between gap-2">
                                  <p className="font-mono text-sm font-medium text-zinc-100">
                                    {block.label ?? block.id.slice(0, 8)}
                                  </p>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleOpenRequestExtraTest(
                                        block.id,
                                        block.label ?? block.id.slice(0, 8)
                                      )
                                    }
                                    className="inline-flex items-center gap-1 rounded-lg border border-blue-500/40 bg-blue-500/10 px-2.5 py-1 text-xs font-medium text-blue-300 transition-colors hover:bg-blue-500/20"
                                  >
                                    <PlusCircle className="size-3.5" />
                                    Request Extra Test
                                  </button>
                                </div>
                                {(block.slides ?? []).length > 0 ? (
                                  <div className="flex flex-wrap gap-1.5">
                                    {(block.slides ?? []).map((slide) => {
                                      const isPending =
                                        slide.status === "pending";
                                      const displayLabel =
                                        slide.label ??
                                        `${block.label ?? "?"}-${slide.stain_type}`;
                                      return (
                                        <button
                                          key={slide.id}
                                          type="button"
                                          onClick={() =>
                                            setSelectedSlideId(slide.id)
                                          }
                                          disabled={isPending}
                                          className={cn(
                                            "inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition-all",
                                            slideBadgeClasses(slide.stain_type),
                                            selectedSlideId === slide.id &&
                                              "ring-2 ring-white ring-offset-2 ring-offset-zinc-900",
                                            isPending &&
                                              "cursor-not-allowed opacity-70"
                                          )}
                                        >
                                          {isPending ? (
                                            <>
                                              <span aria-hidden>⏳</span>
                                              {displayLabel} (Processing)
                                            </>
                                          ) : (
                                            <>
                                              {displayLabel}
                                              <span className="text-[10px] opacity-75">
                                                View
                                              </span>
                                            </>
                                          )}
                                        </button>
                                      );
                                    })}
                                  </div>
                                ) : (
                                  <p className="text-xs text-zinc-400">
                                    No slides requested
                                  </p>
                                )}
                              </div>
                            ))
                          ) : (
                            <p className="text-xs text-zinc-400">
                              No blocks
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-zinc-500">
                      No specimens for this case.
                    </p>
                  )}
                </section>
                <section>
                  <h3 className="mb-2 text-sm font-medium text-zinc-300">
                    {selectedSlide?.label ?? "Slide"}
                  </h3>
                  {selectedSlide && selectedSlide.status !== "pending" ? (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={selectedSlide.thumbUrl}
                        alt={selectedSlide.label ? `${selectedSlide.label} slide` : "Slide"}
                        className="max-h-[420px] w-full rounded-xl border border-zinc-700 bg-black object-contain"
                      />
                    </>
                  ) : selectedSlide ? (
                    <p className="rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-8 text-center text-sm text-zinc-500">
                      This slide is still in the lab.
                    </p>
                  ) : (
                    <p className="text-sm text-zinc-500">Select a slide.</p>
                  )}
                </section>
              </div>
            </TabsContent>
          </Tabs>
        </aside>

        {/* Right Panel - 65% - The Editor */}
        <main
          ref={editorPanelRef}
          className="relative flex min-w-0 flex-1 flex-col overflow-hidden bg-zinc-950 p-6"
        >
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto rounded-xl border border-zinc-800 bg-zinc-900 p-5 shadow-sm sm:p-8">
            <div className="flex flex-col gap-6">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-zinc-500">
                    Report
                  </p>
                  <p className="text-sm text-zinc-400">
                    The preview and the PDF use the same sections.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSignModalOpen(true)}
                  className="shrink-0 whitespace-nowrap rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500"
                >
                  Preview report
                </button>
              </div>
              {/* 1. CLINICAL INFORMATION */}
              <section>
                <span className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.18em] text-zinc-500">
                  Clinical Information
                </span>
                <div className="rounded-r border-l-4 border-blue-500 bg-zinc-950 px-4 py-3">
                  <Textarea
                    placeholder="Clinical information from clinician..."
                    value={clinicalText}
                    onChange={(e) => setClinicalText(e.target.value)}
                    rows={3}
                    className="min-h-[80px] w-full resize-y border-0 bg-transparent p-0 text-base leading-relaxed text-zinc-100 placeholder:text-zinc-500 focus-visible:ring-0 focus-visible:ring-offset-0"
                  />
                </div>
              </section>

              {/* 2. MACROSCOPIC DESCRIPTION */}
              <section>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-zinc-500">
                    Macroscopic Description
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleToggleDictation("macro")}
                      className={cn(
                        "inline-flex items-center justify-center rounded-full px-3 py-1 text-xs text-zinc-300 hover:bg-zinc-800",
                        isListening && activeField === "macro" && "text-red-600"
                      )}
                      title="Dictate into Macroscopic Description"
                    >
                      <Mic
                        className={cn(
                          "mr-1 size-3.5",
                          isListening &&
                            activeField === "macro" &&
                            "animate-pulse text-red-500"
                        )}
                      />
                      {activeField === "macro" ? "Listening" : "Dictate"}
                    </button>
                    {aiEnabled && (
                      <button
                        type="button"
                        onClick={() => handleAiPolish("macro")}
                        disabled={isPolishing}
                        className="inline-flex items-center justify-center rounded-full px-3 py-1 text-xs text-zinc-300 hover:bg-zinc-800 disabled:opacity-60"
                        title="AI Polish"
                      >
                        <Sparkles className="mr-1 size-3.5" />
                        {isPolishing && polishTarget === "macro"
                          ? "Polishing..."
                          : "AI Polish"}
                      </button>
                    )}
                  </div>
                </div>
                <TextBlockPicker
                  organ={organOf(caseData.specimen_type)}
                  section="macro"
                  value={macroText}
                  onChange={setMacroText}
                />
                <Textarea
                  placeholder="Enter macroscopic and microscopic findings..."
                  value={macroText}
                  onChange={(e) => setMacroText(e.target.value)}
                  rows={3}
                  className="min-h-[80px] w-full resize-y border-0 bg-transparent p-0 text-base leading-relaxed text-zinc-100 placeholder:text-zinc-500 focus-visible:ring-0 focus-visible:ring-offset-0"
                />
                <JargonHints text={macroText} onReplace={(heard, term) => setMacroText((current) => replaceHeard(current, heard, term))} />
              </section>

              {/* 3. IMMUNOHISTOCHEMISTRY (Collapsible) */}
              <section className="rounded-lg border border-zinc-700 bg-zinc-950">
                <div className="flex items-center justify-between gap-2 px-4 py-3">
                  <button
                    type="button"
                    onClick={() => setImmunoExpanded((e) => !e)}
                    className="flex flex-1 items-center justify-between rounded px-2 py-1 text-left transition-colors hover:bg-zinc-800 -mx-2"
                  >
                    <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-zinc-500">
                      Immunohistochemistry
                    </span>
                    {immunoExpanded ? (
                      <ChevronDown className="size-4 text-zinc-400" />
                    ) : (
                      <ChevronRight className="size-4 text-zinc-400" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRequestLab("IHC")}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-medium text-amber-200 transition-colors hover:bg-amber-500/25"
                  >
                    Request IHC
                  </button>
                </div>
                {immunoExpanded && (
                  <div className="border-t border-zinc-800 px-4 py-3">
                    <div className="mb-2 flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => handleToggleDictation("immuno")}
                        className={cn(
                          "inline-flex items-center justify-center rounded-full px-3 py-1 text-xs text-zinc-300 hover:bg-zinc-800",
                          isListening &&
                            activeField === "immuno" &&
                            "text-red-600"
                        )}
                        title="Dictate into Immunohistochemistry"
                      >
                        <Mic
                          className={cn(
                            "mr-1 size-3.5",
                            isListening &&
                              activeField === "immuno" &&
                              "animate-pulse text-red-500"
                          )}
                        />
                        {activeField === "immuno" ? "Listening" : "Dictate"}
                      </button>
                      {aiEnabled && (
                        <button
                          type="button"
                          onClick={() => handleAiPolish("immuno")}
                          disabled={isPolishing}
                          className="inline-flex items-center justify-center rounded-full px-3 py-1 text-xs text-zinc-300 hover:bg-zinc-800 disabled:opacity-60"
                          title="AI Polish"
                        >
                          <Sparkles className="mr-1 size-3.5" />
                          {isPolishing && polishTarget === "immuno"
                            ? "Polishing..."
                            : "AI Polish"}
                        </button>
                      )}
                    </div>
                    <Textarea
                      placeholder="IHC findings..."
                      value={immunoText}
                      onChange={(e) => setImmunoText(e.target.value)}
                      rows={3}
                      className="min-h-[80px] w-full resize-y border-0 bg-transparent p-0 text-base leading-relaxed text-zinc-100 placeholder:text-zinc-500 focus-visible:ring-0 focus-visible:ring-offset-0"
                    />
                    <JargonHints text={immunoText} onReplace={(heard, term) => setImmunoText((current) => replaceHeard(current, heard, term))} />
                  </div>
                )}
              </section>

              {/* 4. MOLECULAR PATHOLOGY (Collapsible) */}
              <section className="rounded-lg border border-zinc-700 bg-zinc-950">
                <div className="flex items-center justify-between gap-2 px-4 py-3">
                  <button
                    type="button"
                    onClick={() => setMolecularExpanded((e) => !e)}
                    className="flex flex-1 items-center justify-between rounded px-2 py-1 text-left transition-colors hover:bg-zinc-800 -mx-2"
                  >
                    <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-zinc-500">
                      Molecular Pathology
                    </span>
                    {molecularExpanded ? (
                      <ChevronDown className="size-4 text-zinc-400" />
                    ) : (
                      <ChevronRight className="size-4 text-zinc-400" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRequestLab("MOLECULAR")}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-teal-500/40 bg-teal-500/15 px-3 py-1.5 text-xs font-medium text-teal-200 transition-colors hover:bg-teal-500/25"
                  >
                    Request Molecular
                  </button>
                </div>
                {molecularExpanded && (
                  <div className="border-t border-zinc-800 px-4 py-3">
                    <div className="mb-2 flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => handleToggleDictation("molecular")}
                        className={cn(
                          "inline-flex items-center justify-center rounded-full px-3 py-1 text-xs text-zinc-300 hover:bg-zinc-800",
                          isListening &&
                            activeField === "molecular" &&
                            "text-red-600"
                        )}
                        title="Dictate into Molecular Pathology"
                      >
                        <Mic
                          className={cn(
                            "mr-1 size-3.5",
                            isListening &&
                              activeField === "molecular" &&
                              "animate-pulse text-red-500"
                          )}
                        />
                        {activeField === "molecular" ? "Listening" : "Dictate"}
                      </button>
                      {aiEnabled && (
                        <button
                          type="button"
                          onClick={() => handleAiPolish("molecular")}
                          disabled={isPolishing}
                          className="inline-flex items-center justify-center rounded-full px-3 py-1 text-xs text-zinc-300 hover:bg-zinc-800 disabled:opacity-60"
                          title="AI Polish"
                        >
                          <Sparkles className="mr-1 size-3.5" />
                          {isPolishing && polishTarget === "molecular"
                            ? "Polishing..."
                            : "AI Polish"}
                        </button>
                      )}
                    </div>
                    <Textarea
                      placeholder="Molecular findings..."
                      value={molecularText}
                      onChange={(e) => setMolecularText(e.target.value)}
                      rows={3}
                      className="min-h-[80px] w-full resize-y border-0 bg-transparent p-0 text-base leading-relaxed text-zinc-100 placeholder:text-zinc-500 focus-visible:ring-0 focus-visible:ring-offset-0"
                    />
                    <JargonHints text={molecularText} onReplace={(heard, term) => setMolecularText((current) => replaceHeard(current, heard, term))} />
                  </div>
                )}
              </section>

              {/* 5. DIAGNOSIS */}
              <section>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-zinc-500">
                    Diagnosis
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleToggleDictation("diagnosis")}
                      className={cn(
                        "inline-flex items-center justify-center rounded-full px-3 py-1 text-xs text-zinc-300 hover:bg-zinc-800",
                        isListening &&
                          activeField === "diagnosis" &&
                          "text-red-600"
                      )}
                      title="Dictate into Diagnosis"
                    >
                      <Mic
                        className={cn(
                          "mr-1 size-3.5",
                          isListening &&
                            activeField === "diagnosis" &&
                            "animate-pulse text-red-500"
                        )}
                      />
                      {activeField === "diagnosis" ? "Listening" : "Dictate"}
                    </button>
                    {aiEnabled && (
                      <button
                        type="button"
                        onClick={() => handleAiPolish("diagnosis")}
                        disabled={isPolishing}
                        className="inline-flex items-center justify-center rounded-full px-3 py-1 text-xs text-zinc-300 hover:bg-zinc-800 disabled:opacity-60"
                        title="AI Polish"
                      >
                        <Sparkles className="mr-1 size-3.5" />
                        {isPolishing && polishTarget === "diagnosis"
                          ? "Polishing..."
                          : "AI Polish"}
                      </button>
                    )}
                  </div>
                </div>
                <TextBlockPicker
                  organ={organOf(caseData.specimen_type)}
                  section="diagnosis"
                  value={diagnosisText}
                  onChange={setDiagnosisText}
                />
                <Textarea
                  placeholder="Final diagnosis..."
                  value={diagnosisText}
                  onChange={(e) => setDiagnosisText(e.target.value)}
                  rows={3}
                  className="min-h-[80px] w-full resize-y border-0 bg-transparent p-0 text-base leading-relaxed text-zinc-100 placeholder:text-zinc-500 focus-visible:ring-0 focus-visible:ring-offset-0"
                />
                <JargonHints text={diagnosisText} onReplace={(heard, term) => setDiagnosisText((current) => replaceHeard(current, heard, term))} />
              </section>

              {/* 6. PATIENT HISTORY */}
              <section>
                <span className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.18em] text-zinc-500">
                  Patient History
                </span>
                <div className="rounded-lg border border-zinc-700 bg-zinc-950 px-4 py-3">
                  <p className="text-sm leading-relaxed text-zinc-400">
                    No earlier report for this patient.
                  </p>
                </div>
              </section>
            </div>
          </div>
        </main>
      </div>

      {/* Request Extra Test Modal */}
      {requestStainsOpen && requestStainsBlock && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md rounded-2xl border border-zinc-700 bg-zinc-950 p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h3 className="text-lg font-semibold text-zinc-50">
                {requestFamily === "IHC" ? "Request IHC" : requestFamily === "MOLECULAR" ? "Request Molecular" : "Request Extra Test"}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setRequestStainsOpen(false);
                  setRequestStainsBlock(null);
                  setRequestStainsSelected(null);
                }}
                className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                aria-label="Close"
              >
                <X className="size-5" />
              </button>
            </div>
            <p className="mb-2 text-sm text-zinc-400">
              Block <span className="font-mono font-medium text-zinc-100">{requestStainsBlock.label}</span>
            </p>
            <p className="mb-4 text-sm text-zinc-400">
              Choose the stain. The case goes to the lab with a pending slide.
            </p>
            <div className="mb-6 space-y-2">
              {stainsForRequest(requestFamily).map(({ displayLabel }) => (
                <label
                  key={displayLabel}
                  className="flex cursor-pointer items-center gap-3 rounded-xl border border-zinc-700 px-4 py-3 transition-colors hover:bg-zinc-900"
                >
                  <input
                    type="radio"
                    name="extraStain"
                    checked={requestStainsSelected === displayLabel}
                    onChange={() => setRequestStainsSelected(displayLabel)}
                    className="size-4 border-zinc-500"
                  />
                  <span className="font-medium text-zinc-100">{displayLabel}</span>
                </label>
              ))}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setRequestStainsOpen(false);
                  setRequestStainsBlock(null);
                  setRequestStainsSelected(null);
                }}
                className="flex-1 rounded-xl border border-zinc-700 px-4 py-2.5 text-sm font-medium text-zinc-300 hover:bg-zinc-900"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleRequestExtraTestSubmit}
                disabled={!requestStainsSelected || requestStainsSubmitting}
                className="flex-1 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-500 disabled:opacity-50"
              >
                {requestStainsSubmitting ? "Submitting..." : "Submit"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sign & Finalize Report Preview Modal */}
      {signModalOpen && (
        <div className="fixed inset-0 z-[125] flex items-center justify-center bg-black/70 p-4">
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-zinc-700 bg-zinc-950 shadow-2xl">
            <div className="shrink-0 border-b border-zinc-800 px-6 py-4">
              <h3 className="text-lg font-semibold text-zinc-50">
                Report preview
              </h3>
              <p className="mt-1 text-sm text-zinc-400">The page below is what the clinician receives.</p>
            </div>

            {/* Document Content - Formal Medical Paper Style */}
            <div className="flex-1 overflow-auto bg-zinc-900 p-4 font-sans text-black sm:p-6">
              {(() => {
                const report = currentReport();
                return (
                  <div className="mx-auto max-w-2xl rounded-lg bg-white p-8 shadow-lg">
                    <h1 className="mb-6 text-center text-2xl font-bold tracking-tight">
                      {report.title}
                    </h1>
                    <div className="mb-6 space-y-1 text-sm">
                      {report.identity.map((line) => (
                        <p key={line}>{line}</p>
                      ))}
                    </div>
                    {report.sections.map((section) => (
                      <section key={section.title} className="mb-6 border-t border-zinc-200 pt-4">
                        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wider text-zinc-600">
                          {section.title}
                        </h2>
                        <p className="whitespace-pre-wrap text-base leading-relaxed text-zinc-900">
                          {section.body}
                        </p>
                      </section>
                    ))}
                    <div className="border-t border-zinc-200 pt-4 text-right">
                      <p className="font-mono text-xs text-zinc-500">{report.footer}</p>
                      {report.signatures.map((signature) => (
                        <div key={`${signature.role}-${signature.name}`} className="mt-3">
                          <p className="text-xs uppercase tracking-wider text-zinc-500">{signature.role}</p>
                          <p className="mt-1 font-serif text-xl italic text-zinc-800">{signature.name}</p>
                          <p className="text-sm text-zinc-600">{signature.at}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Modal Footer */}
            <div className="flex shrink-0 gap-3 border-t border-zinc-800 bg-zinc-950 px-6 py-4">
              <button
                type="button"
                onClick={() => setSignModalOpen(false)}
                className="flex-1 rounded-xl border border-zinc-700 px-4 py-2.5 text-sm font-medium text-zinc-300 hover:bg-zinc-900"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmSignature}
                disabled={signModalSubmitting}
                className="flex-1 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                {signModalSubmitting ? "Signing..." : "Confirm Signature"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div
          className={cn(
            "fixed bottom-24 left-1/2 z-[110] -translate-x-1/2 rounded-xl px-4 py-3 text-sm font-medium shadow-lg",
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
