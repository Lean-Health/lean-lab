"use client";

import { useEffect, useMemo, useState, useRef } from "react";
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
import { supabase } from "@/lib/supabase";
import { polishTextAction } from "@/app/actions/ai-polish";
import { isAiEnabled } from "@/core/ai/provider";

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
  "https://placehold.co/80x80/f3f4f6/9ca3af?text=H&E",
  "https://placehold.co/80x80/f3f4f6/9ca3af?text=PAS",
  "https://placehold.co/80x80/f3f4f6/9ca3af?text=IHC",
];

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
        "flex size-10 items-center justify-center rounded-xl transition-all hover:bg-zinc-100",
        active && "bg-red-50 text-red-600",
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
  const [activeField, setActiveField] = useState<FieldKey | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [isPolishing, setIsPolishing] = useState(false);
  const [polishTarget, setPolishTarget] = useState<FieldKey | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [toast, setToast] = useState<{
    message: string;
    type: "success" | "error";
  } | null>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);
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
  const [requestLabSubmitting, setRequestLabSubmitting] = useState(false);

  const EXTRA_STAIN_OPTIONS = [
    { stainType: "IHC", labelSuffix: "IHC-HER2", displayLabel: "IHC - HER2" },
    { stainType: "IHC", labelSuffix: "IHC-Ki67", displayLabel: "IHC - Ki67" },
    { stainType: "MOLECULAR", labelSuffix: "MOLECULAR", displayLabel: "Molecular" },
    { stainType: "PAS", labelSuffix: "PAS", displayLabel: "PAS" },
    { stainType: "SPECIAL_STAIN", labelSuffix: "SPECIAL_STAIN", displayLabel: "Special Stain" },
  ] as const;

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
              thumbUrl:
                slide.image_url ??
                MOCK_SLIDE_IMAGES[(globalIdx - 1) % MOCK_SLIDE_IMAGES.length],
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
        label: "A1 - H&E",
        thumbUrl: MOCK_SLIDE_IMAGES[0],
      },
      {
        id: "mock-a2",
        stain_type: "PAS",
        image_url: null,
        label: "A2 - PAS",
        thumbUrl: MOCK_SLIDE_IMAGES[1],
      },
    ];
  }, [allSlides, caseData.specimens]);

  const SLIDE_VIEWER_URLS = [
    "https://rqedvadgrkuxvpyrbeil.supabase.co/storage/v1/object/public/slides/fegato.jpg",
    "https://rqedvadgrkuxvpyrbeil.supabase.co/storage/v1/object/public/slides/colon.jpg",
    "https://rqedvadgrkuxvpyrbeil.supabase.co/storage/v1/object/public/slides/melanoma.jpg",
  ];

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

  const saveAllFields = async () => {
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
      const detailMsg = `ERRORE DETTAGLIATO: ${error.message} (Code: ${(error as { code?: string }).code ?? "N/A"})`;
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
  };

  useEffect(() => {
    if (saveRef.current) clearTimeout(saveRef.current);
    saveRef.current = setTimeout(() => {
      saveAllFields();
      saveRef.current = null;
    }, DEBOUNCE_MS);
    return () => {
      if (saveRef.current) clearTimeout(saveRef.current);
    };
  }, [
    clinicalText,
    macroText,
    immunoText,
    molecularText,
    diagnosisText,
    caseId,
  ]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current?.stop) {
        recognitionRef.current.stop();
      }
    };
  }, []);

  const startDictation = (field: FieldKey) => {
    if (typeof window === "undefined") return;
    type SpeechRecognitionCtor = new () => {
      lang: string;
      continuous: boolean;
      interimResults: boolean;
      start: () => void;
      stop: () => void;
      onresult: ((event: {
        resultIndex: number;
        results: ArrayLike<{ 0: { transcript: string }; isFinal?: boolean }>;
      }) => void) | null;
      onerror: ((event: { error?: string }) => void) | null;
      onend: (() => void) | null;
    };
    const w = window as Window & {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const SpeechRecognition =
      w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert("Speech recognition is not supported in this browser.");
      return;
    }
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = "it-IT";
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onresult = (event) => {
      let transcript = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        transcript += event.results[i]![0]!.transcript;
      }
      const text = transcript.trim();
      if (!text) return;

      const append = (prev: string) =>
        prev ? prev + (prev.endsWith(" ") ? "" : " ") + text : text;

      switch (field) {
        case "macro":
          setMacroText(append);
          break;
        case "immuno":
          setImmunoText(append);
          break;
        case "molecular":
          setMolecularText(append);
          break;
        default:
          setDiagnosisText(append);
      }
    };

    recognition.onerror = (event) => {
      if (
        event.error === "not-allowed" ||
        event.error === "service-not-allowed"
      ) {
        alert("Microphone access was denied.");
      }
      setIsListening(false);
      setActiveField(null);
      recognitionRef.current = null;
    };

    recognition.onend = () => {
      setIsListening(false);
      recognitionRef.current = null;
    };

    recognition.start();
    recognitionRef.current = recognition;
    setIsListening(true);
    setActiveField(field);
  };

  const stopDictation = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
    }
    setIsListening(false);
    setActiveField(null);
  };

  const handleToggleDictation = (field: FieldKey) => {
    if (isListening && activeField === field) {
      stopDictation();
    } else {
      startDictation(field);
    }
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
      const detailMsg = `ERRORE DETTAGLIATO: ${error.message} (Code: ${(error as { code?: string }).code ?? "N/A"})`;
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

  const handleFinalize = async () => {
    const { error } = await supabase
      .from("cases")
      .update({
        status: "finalized",
        clinical_info: clinicalText,
        macroscopic_description: macroText,
        immuno_text: immunoText,
        molecular_text: molecularText,
        diagnosis_text: diagnosisText,
      })
      .eq("id", caseId);

    if (error) {
      setToast({ message: error.message ?? "Failed to finalize", type: "error" });
      setTimeout(() => setToast(null), 3000);
      return;
    }
    setToast({ message: "Case Finalized!", type: "success" });
    setTimeout(() => router.push("/dashboard?role=pathologist"), 1000);
  };

  const handleOpenRequestExtraTest = (blockId: string, blockLabel: string) => {
    setRequestStainsBlock({ id: blockId, label: blockLabel });
    setRequestStainsSelected(null);
    setRequestStainsOpen(true);
  };

  const handleRequestLab = async () => {
    setRequestLabSubmitting(true);
    const { error } = await supabase
      .from("cases")
      .update({ status: "processing" })
      .eq("id", caseId);

    setRequestLabSubmitting(false);
    if (error) {
      setToast({ message: error.message ?? "Failed to send request", type: "error" });
      setTimeout(() => setToast(null), 3000);
      return;
    }
    setToast({ message: "Request sent to lab. Case is now processing.", type: "success" });
    setTimeout(() => router.push("/diagnosis"), 1500);
  };

  const handleRequestExtraTestSubmit = async () => {
    if (!requestStainsBlock || !requestStainsSelected) return;
    const option = EXTRA_STAIN_OPTIONS.find((o) => o.displayLabel === requestStainsSelected);
    if (!option) return;

    setRequestStainsSubmitting(true);
    const slideLabel = `${requestStainsBlock.label}-${option.labelSuffix}`;

    const { error: slideError } = await supabase.from("slides").insert({
      block_id: requestStainsBlock.id,
      stain_type: option.stainType,
      label: slideLabel,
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
    setToast({ message: "Request sent to Micro. Case is now processing.", type: "success" });
    setTimeout(() => router.push("/diagnosis"), 1500);
  };

  const handleConfirmSignature = async () => {
    setSignModalSubmitting(true);
    const { error } = await supabase
      .from("cases")
      .update({
        status: "reported",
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
      return date.toLocaleDateString("en-US", { day: "2-digit", month: "2-digit", year: "numeric" });
    } catch {
      return "—";
    }
  };

  const [pathologistName, setPathologistName] = useState<string | null>(null);
  useEffect(() => {
    if (typeof window !== "undefined") {
      setPathologistName(localStorage.getItem("currentPathologistName"));
    }
  }, [signModalOpen]);

  const generatePDF = () => {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 20;
    const maxWidth = pageWidth - 2 * margin;
    let yPos = margin;

    doc.setFontSize(18);
    doc.setFont("helvetica", "bold");
    doc.text("LEAN LAB - HISTOLOGY REPORT", pageWidth / 2, yPos, {
      align: "center",
    });
    yPos += 15;

    doc.setFontSize(12);
    doc.setFont("helvetica", "normal");
    doc.text(`Patient: ${caseData.patient_name}`, margin, yPos);
    yPos += 7;
    doc.text(`Case ID: ${caseData.id}`, margin, yPos);
    yPos += 7;
    const formatDate = (d: string | null | undefined) => {
      if (!d) return "N/A";
      try {
        return new Date(d).toLocaleDateString("it-IT", {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
        });
      } catch {
        return "N/A";
      }
    };
    doc.text(
      `Registration Date: ${formatDate(caseData.created_at)}`,
      margin,
      yPos
    );
    yPos += 15;

    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.text("Macroscopic/Microscopic Description", margin, yPos);
    yPos += 8;
    doc.setFontSize(11);
    doc.setFont("helvetica", "normal");
    const macroDesc =
      macroText || "No description available.";
    doc.text(doc.splitTextToSize(macroDesc, maxWidth), margin, yPos);
    yPos += doc.splitTextToSize(macroDesc, maxWidth).length * 6 + 10;

    if (yPos > pageHeight - 40) {
      doc.addPage();
      yPos = margin;
    }

    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.text("Final Diagnosis", margin, yPos);
    yPos += 8;
    doc.setFontSize(11);
    doc.setFont("helvetica", "normal");
    const diag = diagnosisText || "No diagnosis available.";
    doc.text(doc.splitTextToSize(diag, maxWidth), margin, yPos);
    yPos += doc.splitTextToSize(diag, maxWidth).length * 6 + 15;

    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text("Reporting Pathologist: Dr. Valerio Esposito", margin, pageHeight - 20);
    doc.text("Digitally Signed", pageWidth - margin, pageHeight - 20, {
      align: "right",
    });

    const patientLastName =
      caseData.patient_name.split(" ").pop()?.toUpperCase() || "UNKNOWN";
    doc.save(`Report_${patientLastName}.pdf`);
  };

  const openExternalViewer = () => {
    const slide = slideStripItems.find((s) => s.id === selectedSlideId);
    const url =
      slide?.image_url ??
      SLIDE_VIEWER_URLS[
        Math.floor(Math.random() * SLIDE_VIEWER_URLS.length)
      ];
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
    <div className="flex h-screen flex-col overflow-hidden bg-zinc-50 font-sans">
      {/* Top Bar - Glassmorphism */}
      <header className="flex h-16 shrink-0 items-center justify-between gap-6 border-b border-zinc-200/80 bg-white/80 px-6 backdrop-blur-md">
        {/* Left: Patient */}
        <div className="min-w-0 shrink-0">
          <h1 className="truncate text-xl font-semibold text-zinc-900">
            {caseData.patient_name}
          </h1>
          <p className="font-mono text-sm text-zinc-500">{caseData.id}</p>
        </div>

        {/* Right: Actions */}
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={handleSaveNow}
            disabled={isSaving}
            title={hasUnsavedChanges ? "Save (unsaved changes)" : "Save"}
            className={cn(
              "relative flex size-10 items-center justify-center rounded-xl transition-all hover:bg-zinc-100 hover:text-blue-600",
              hasUnsavedChanges ? "text-blue-600" : "text-zinc-500"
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
            🖋️ Sign Report
          </Button>
        </div>
      </header>

      {/* Main Content - Split View */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Left Panel - 35% - The Source */}
        <aside className="flex w-[35%] shrink-0 flex-col border-r border-zinc-200 bg-white">
          <Tabs defaultValue="explorer" className="flex min-h-0 flex-1 flex-col">
            <TabsList className="h-12 shrink-0 rounded-none border-b border-zinc-200 bg-transparent px-4">
              <TabsTrigger
                value="explorer"
                className="rounded-none border-b-2 border-transparent data-[state=active]:border-blue-600 data-[state=active]:text-blue-600"
              >
                Specimen Explorer
              </TabsTrigger>
              <TabsTrigger
                value="form"
                className="rounded-none border-b-2 border-transparent data-[state=active]:border-blue-600 data-[state=active]:text-blue-600"
              >
                Scanned Form
              </TabsTrigger>
            </TabsList>
            <TabsContent
              value="form"
              className="m-0 flex-1 overflow-auto p-4 data-[state=inactive]:hidden"
            >
              {caseData.request_url ? (
                <div className="relative w-full min-h-[600px] overflow-hidden rounded-xl border border-zinc-200 bg-zinc-100">
                  <iframe
                    src={caseData.request_url}
                    title="Scanned request form"
                    className="absolute inset-0 h-full w-full border-0"
                  />
                </div>
              ) : (
                <div className="flex min-h-[600px] w-full items-center justify-center rounded-xl border border-zinc-200 bg-zinc-100">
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
                <section>
                  <h3 className="mb-2 text-sm font-medium text-zinc-700">
                    Specimen Explorer
                  </h3>
                  {caseData.specimens?.length ? (
                    <div className="space-y-3">
                      {caseData.specimens.map((specimen) => (
                        <div key={specimen.id} className="space-y-2">
                          <p className="text-xs font-medium text-zinc-500">
                            Specimen {specimen.label}
                          </p>
                          {(specimen.blocks ?? []).length > 0 ? (
                            (specimen.blocks ?? []).map((block) => (
                              <div
                                key={block.id}
                                className="rounded-lg border border-zinc-200 bg-zinc-50/80 p-3"
                              >
                                <div className="mb-2 flex items-center justify-between gap-2">
                                  <p className="font-mono text-sm font-medium text-zinc-800">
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
                                    className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700 transition-colors hover:bg-blue-100"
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
              </div>
            </TabsContent>
          </Tabs>
        </aside>

        {/* Right Panel - 65% - The Editor */}
        <main
          ref={editorPanelRef}
          className="relative flex min-w-0 flex-1 flex-col overflow-hidden bg-zinc-50 p-6"
        >
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto rounded-xl border border-zinc-200 bg-white p-8 shadow-sm">
            <div className="flex flex-col gap-6">
              {/* 1. CLINICAL INFORMATION */}
              <section>
                <span className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.18em] text-zinc-500">
                  Clinical Information
                </span>
                <div className="rounded-r border-l-4 border-blue-500 bg-zinc-50 px-4 py-3">
                  <Textarea
                    placeholder="Clinical information from clinician..."
                    value={clinicalText}
                    onChange={(e) => setClinicalText(e.target.value)}
                    rows={3}
                    className="min-h-[80px] w-full resize-y border-0 bg-transparent p-0 text-base leading-relaxed text-zinc-700 placeholder:text-zinc-400 focus-visible:ring-0 focus-visible:ring-offset-0"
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
                        "inline-flex items-center justify-center rounded-full px-3 py-1 text-xs text-zinc-500 hover:bg-zinc-100",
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
                      Dictate
                    </button>
                    {aiEnabled && (
                      <button
                        type="button"
                        onClick={() => handleAiPolish("macro")}
                        disabled={isPolishing}
                        className="inline-flex items-center justify-center rounded-full px-3 py-1 text-xs text-zinc-500 hover:bg-zinc-100 disabled:opacity-60"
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
                <Textarea
                  placeholder="Enter macroscopic and microscopic findings..."
                  value={macroText}
                  onChange={(e) => setMacroText(e.target.value)}
                  rows={3}
                  className="min-h-[80px] w-full resize-y border-0 bg-transparent p-0 text-base leading-relaxed text-zinc-900 placeholder:text-zinc-400 focus-visible:ring-0 focus-visible:ring-offset-0"
                />
              </section>

              {/* 3. IMMUNOHISTOCHEMISTRY (Collapsible) */}
              <section className="rounded-lg border border-zinc-200 bg-white">
                <div className="flex items-center justify-between gap-2 px-4 py-3">
                  <button
                    type="button"
                    onClick={() => setImmunoExpanded((e) => !e)}
                    className="flex flex-1 items-center justify-between text-left transition-colors hover:bg-zinc-50/80 -mx-2 px-2 py-1 rounded"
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
                    onClick={handleRequestLab}
                    disabled={requestLabSubmitting}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800 transition-colors hover:bg-amber-100 disabled:opacity-50"
                  >
                    ➕ {requestLabSubmitting ? "Sending..." : "Request IHC"}
                  </button>
                </div>
                {immunoExpanded && (
                  <div className="border-t border-zinc-100 px-4 py-3">
                    <div className="mb-2 flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => handleToggleDictation("immuno")}
                        className={cn(
                          "inline-flex items-center justify-center rounded-full px-3 py-1 text-xs text-zinc-500 hover:bg-zinc-100",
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
                        Dictate
                      </button>
                      {aiEnabled && (
                        <button
                          type="button"
                          onClick={() => handleAiPolish("immuno")}
                          disabled={isPolishing}
                          className="inline-flex items-center justify-center rounded-full px-3 py-1 text-xs text-zinc-500 hover:bg-zinc-100 disabled:opacity-60"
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
                      className="min-h-[80px] w-full resize-y border-0 bg-transparent p-0 text-base leading-relaxed text-zinc-900 placeholder:text-zinc-400 focus-visible:ring-0 focus-visible:ring-offset-0"
                    />
                  </div>
                )}
              </section>

              {/* 4. MOLECULAR PATHOLOGY (Collapsible) */}
              <section className="rounded-lg border border-zinc-200 bg-white">
                <div className="flex items-center justify-between gap-2 px-4 py-3">
                  <button
                    type="button"
                    onClick={() => setMolecularExpanded((e) => !e)}
                    className="flex flex-1 items-center justify-between text-left transition-colors hover:bg-zinc-50/80 -mx-2 px-2 py-1 rounded"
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
                    onClick={handleRequestLab}
                    disabled={requestLabSubmitting}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-medium text-teal-800 transition-colors hover:bg-teal-100 disabled:opacity-50"
                  >
                    ➕ {requestLabSubmitting ? "Sending..." : "Request Molecular"}
                  </button>
                </div>
                {molecularExpanded && (
                  <div className="border-t border-zinc-100 px-4 py-3">
                    <div className="mb-2 flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => handleToggleDictation("molecular")}
                        className={cn(
                          "inline-flex items-center justify-center rounded-full px-3 py-1 text-xs text-zinc-500 hover:bg-zinc-100",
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
                        Dictate
                      </button>
                      {aiEnabled && (
                        <button
                          type="button"
                          onClick={() => handleAiPolish("molecular")}
                          disabled={isPolishing}
                          className="inline-flex items-center justify-center rounded-full px-3 py-1 text-xs text-zinc-500 hover:bg-zinc-100 disabled:opacity-60"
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
                      className="min-h-[80px] w-full resize-y border-0 bg-transparent p-0 text-base leading-relaxed text-zinc-900 placeholder:text-zinc-400 focus-visible:ring-0 focus-visible:ring-offset-0"
                    />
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
                        "inline-flex items-center justify-center rounded-full px-3 py-1 text-xs text-zinc-500 hover:bg-zinc-100",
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
                      Dictate
                    </button>
                    {aiEnabled && (
                      <button
                        type="button"
                        onClick={() => handleAiPolish("diagnosis")}
                        disabled={isPolishing}
                        className="inline-flex items-center justify-center rounded-full px-3 py-1 text-xs text-zinc-500 hover:bg-zinc-100 disabled:opacity-60"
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
                <Textarea
                  placeholder="Final diagnosis..."
                  value={diagnosisText}
                  onChange={(e) => setDiagnosisText(e.target.value)}
                  rows={3}
                  className="min-h-[80px] w-full resize-y border-0 bg-transparent p-0 text-base leading-relaxed text-zinc-900 placeholder:text-zinc-400 focus-visible:ring-0 focus-visible:ring-offset-0"
                />
              </section>

              {/* 6. PATIENT HISTORY */}
              <section>
                <span className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.18em] text-zinc-500">
                  Patient History
                </span>
                <div className="rounded-lg border border-zinc-200 bg-zinc-50/50 px-4 py-3">
                  <p className="text-sm leading-relaxed text-zinc-400">
                    2023-11: Excision of benign nevus (Left arm).
                    <br />
                    2021-04: Routine colonoscopy, no active inflammation.
                  </p>
                </div>
              </section>
            </div>
          </div>
        </main>
      </div>

      {/* Request Extra Test Modal */}
      {requestStainsOpen && requestStainsBlock && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-zinc-200 bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-zinc-900">
                Request Extra Test
              </h3>
              <button
                type="button"
                onClick={() => {
                  setRequestStainsOpen(false);
                  setRequestStainsBlock(null);
                  setRequestStainsSelected(null);
                }}
                className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600"
              >
                <X className="size-5" />
              </button>
            </div>
            <p className="mb-2 text-sm text-zinc-500">
              Block <span className="font-mono font-medium text-zinc-700">{requestStainsBlock.label}</span>
            </p>
            <p className="mb-4 text-sm text-zinc-500">
              Select a stain type. The case will be sent to Micro for processing.
            </p>
            <div className="mb-6 space-y-2">
              {EXTRA_STAIN_OPTIONS.map(({ displayLabel }) => (
                <label
                  key={displayLabel}
                  className="flex cursor-pointer items-center gap-3 rounded-lg border border-zinc-200 px-4 py-3 transition-colors hover:bg-zinc-50"
                >
                  <input
                    type="radio"
                    name="extraStain"
                    checked={requestStainsSelected === displayLabel}
                    onChange={() => setRequestStainsSelected(displayLabel)}
                    className="size-4 border-zinc-300"
                  />
                  <span className="font-medium text-zinc-800">{displayLabel}</span>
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
                className="flex-1 rounded-xl border border-zinc-300 px-4 py-2.5 text-sm font-medium text-zinc-600 hover:bg-zinc-50"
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
        <div className="fixed inset-0 z-[125] flex items-center justify-center bg-black/60 p-4">
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            {/* Modal Header */}
            <div className="shrink-0 border-b border-zinc-200 bg-zinc-50 px-6 py-4">
              <h3 className="text-lg font-semibold text-zinc-900">
                Report Preview
              </h3>
            </div>

            {/* Document Content - Formal Medical Paper Style */}
            <div className="flex-1 overflow-auto p-8 font-sans text-black">
              <div className="mx-auto max-w-2xl">
                <h1 className="mb-8 text-center text-2xl font-bold tracking-tight">
                  Final Pathology Report
                </h1>

                <div className="mb-6 space-y-1 text-sm">
                  <p><span className="font-medium text-zinc-600">Patient:</span> {caseData.patient_name}</p>
                  <p><span className="font-medium text-zinc-600">DOB:</span> {formatDob(caseData.dob)}</p>
                  <p><span className="font-medium text-zinc-600">Case ID:</span> {caseId}</p>
                </div>

                <div className="mb-8 border-t border-zinc-200 pt-6">
                  <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-zinc-600">
                    Diagnosis
                  </h2>
                  <p className="whitespace-pre-wrap text-base leading-relaxed text-zinc-900">
                    {diagnosisText || "—"}
                  </p>
                </div>

                <div className="flex justify-end border-t border-zinc-200 pt-6">
                  <div className="text-right">
                    <p className="font-mono text-xs text-zinc-500">Electronically Signed</p>
                    <p
                      className="mt-1 border-b-2 border-zinc-800 pb-1 font-serif text-2xl italic tracking-wide text-zinc-800"
                      style={{ fontFamily: "'Georgia', 'Times New Roman', serif" }}
                    >
                      {pathologistName || "Dr. Pathologist"}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="shrink-0 flex gap-3 border-t border-zinc-200 bg-zinc-50 px-6 py-4">
              <button
                type="button"
                onClick={() => setSignModalOpen(false)}
                className="flex-1 rounded-xl border border-zinc-300 px-4 py-2.5 text-sm font-medium text-zinc-600 hover:bg-zinc-100"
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
