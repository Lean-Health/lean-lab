"use client";

import { useEffect, useMemo, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  Mic,
  Sparkles,
  FileText,
  Save,
  CheckCircle2,
  Monitor,
} from "lucide-react";
import jsPDF from "jspdf";

import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { supabase } from "@/lib/supabase";
import { polishTextAction } from "@/app/actions/ai-polish";

interface Slide {
  id: string;
  stain_type: string;
  qr_code?: string | null;
  image_url: string | null;
}

interface Block {
  id: string;
  macro_description?: string | null;
  slides: Slide[];
}

interface CaseData {
  id: string;
  patient_name: string;
  status: string;
  specimen_type?: string | null;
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
  blocks: Block[];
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

  const allSlides = useMemo(() => {
    return (
      caseData?.blocks?.flatMap((b) => b.slides ?? []) ?? []
    );
  }, [caseData]);

  const slideStripItems = useMemo(() => {
    if (allSlides.length > 0) {
      const prefix = "ABCDEFGH";
      return (
        caseData.blocks?.flatMap((block, blockIdx) => {
          const blockLetter = prefix[blockIdx % prefix.length] ?? "A";
          return (block.slides ?? []).map((slide, slideIdx) => ({
            ...slide,
            label: `${blockLetter}${slideIdx + 1} - ${slide.stain_type}`,
            thumbUrl:
              slide.image_url ??
              MOCK_SLIDE_IMAGES[slideIdx % MOCK_SLIDE_IMAGES.length],
          }));
        }) ?? []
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
  }, [allSlides, caseData.blocks]);

  const SLIDE_VIEWER_URLS = [
    "https://rqedvadgrkuxvpyrbeil.supabase.co/storage/v1/object/public/slides/fegato.jpg",
    "https://rqedvadgrkuxvpyrbeil.supabase.co/storage/v1/object/public/slides/colon.jpg",
    "https://rqedvadgrkuxvpyrbeil.supabase.co/storage/v1/object/public/slides/melanoma.jpg",
  ];

  useEffect(() => {
    localStorage.setItem("lastActiveCaseId", caseId);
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
    const SpeechRecognition =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;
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

    recognition.onresult = (event: any) => {
      let transcript = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript;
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

    recognition.onerror = (event: any) => {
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
    setToast({ message: "✅ Salvataggio completato", type: "success" });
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

  const generatePDF = () => {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 20;
    const maxWidth = pageWidth - 2 * margin;
    let yPos = margin;

    doc.setFontSize(18);
    doc.setFont("helvetica", "bold");
    doc.text("LEAN LAB - REFERTO ISTOLOGICO", pageWidth / 2, yPos, {
      align: "center",
    });
    yPos += 15;

    doc.setFontSize(12);
    doc.setFont("helvetica", "normal");
    doc.text(`Paziente: ${caseData.patient_name}`, margin, yPos);
    yPos += 7;
    doc.text(`Codice Caso: ${caseData.id}`, margin, yPos);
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
      `Data Accettazione: ${formatDate(caseData.created_at)}`,
      margin,
      yPos
    );
    yPos += 15;

    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.text("Descrizione Macroscopica/Microscopica", margin, yPos);
    yPos += 8;
    doc.setFontSize(11);
    doc.setFont("helvetica", "normal");
    const macroDesc =
      macroText || "Nessuna descrizione disponibile.";
    doc.text(doc.splitTextToSize(macroDesc, maxWidth), margin, yPos);
    yPos += doc.splitTextToSize(macroDesc, maxWidth).length * 6 + 10;

    if (yPos > pageHeight - 40) {
      doc.addPage();
      yPos = margin;
    }

    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.text("Diagnosi Finale", margin, yPos);
    yPos += 8;
    doc.setFontSize(11);
    doc.setFont("helvetica", "normal");
    const diag = diagnosisText || "Nessuna diagnosi disponibile.";
    doc.text(doc.splitTextToSize(diag, maxWidth), margin, yPos);
    yPos += doc.splitTextToSize(diag, maxWidth).length * 6 + 15;

    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text("Patologo Refertante: Dr. Valerio Esposito", margin, pageHeight - 20);
    doc.text("Firmato Digitalmente", pageWidth - margin, pageHeight - 20, {
      align: "right",
    });

    const patientLastName =
      caseData.patient_name.split(" ").pop()?.toUpperCase() || "UNKNOWN";
    doc.save(`Referto_${patientLastName}.pdf`);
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

  const blockMacroText = useMemo(
    () =>
      (caseData.blocks ?? [])
        .map((b) => b.macro_description ?? "—")
        .join("\n\n"),
    [caseData.blocks]
  );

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
      {/* Top Bar - 80px - Glassmorphism */}
      <header className="flex h-20 shrink-0 items-center gap-6 border-b border-zinc-200/80 bg-white/80 px-6 backdrop-blur-md">
        {/* Left: Patient */}
        <div className="min-w-0 shrink-0">
          <h1 className="truncate text-xl font-semibold text-zinc-900">
            {caseData.patient_name}
          </h1>
          <p className="font-mono text-sm text-zinc-500">{caseData.id}</p>
        </div>

        {/* Center: Slide Strip */}
        <div className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto py-2">
          {slideStripItems.map((item) => {
            const isActive = selectedSlideId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedSlideId(item.id)}
                className={cn(
                  "relative shrink-0 overflow-hidden rounded-lg border-2 transition-all",
                  isActive
                    ? "ring-2 ring-blue-600 ring-offset-2"
                    : "border-zinc-200 hover:border-zinc-300"
                )}
              >
                <img
                  src={item.thumbUrl}
                  alt={item.label}
                  className="size-14 object-cover"
                />
                <span className="absolute bottom-0 left-0 right-0 bg-black/60 px-1 py-0.5 text-[10px] font-medium text-white">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Right: Icon-only Actions */}
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={handleSaveNow}
            disabled={isSaving}
            title={hasUnsavedChanges ? "Salva (modifiche non salvate)" : "Salva"}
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
            icon={CheckCircle2}
            label="Finalize"
            onClick={handleFinalize}
          />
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
        </div>
      </header>

      {/* Main Content - Split View */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Left Panel - 35% - The Source */}
        <aside className="flex w-[35%] shrink-0 flex-col border-r border-zinc-200 bg-white">
          <Tabs defaultValue="history" className="flex min-h-0 flex-1 flex-col">
            <TabsList className="h-12 shrink-0 rounded-none border-b border-zinc-200 bg-transparent px-4">
              <TabsTrigger
                value="history"
                className="rounded-none border-b-2 border-transparent data-[state=active]:border-blue-600 data-[state=active]:text-blue-600"
              >
                Patient History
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
              <div className="relative aspect-[3/4] w-full overflow-hidden rounded-xl border border-zinc-200 bg-zinc-100">
                <img
                  src="https://placehold.co/600x800/f8fafc/e2e8f0?text=Scanned+Request"
                  alt="Scanned request form"
                  className="h-full w-full object-contain"
                />
              </div>
            </TabsContent>
            <TabsContent
              value="history"
              className="m-0 flex-1 overflow-auto p-4 data-[state=inactive]:hidden"
            >
              {blockMacroText ? (
                <div className="space-y-2">
                  <h3 className="text-sm font-medium text-zinc-700">
                    Macroscopic (from blocks)
                  </h3>
                  <p className="whitespace-pre-wrap text-sm text-zinc-600">
                    {blockMacroText}
                  </p>
                </div>
              ) : (
                <p className="text-sm text-zinc-500">
                  No previous diagnoses on file.
                </p>
              )}
            </TabsContent>
          </Tabs>
        </aside>

        {/* Right Panel - 65% - The Editor */}
        <main
          ref={editorPanelRef}
          className="relative flex min-w-0 flex-1 flex-col overflow-hidden bg-zinc-50 p-6"
        >
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto rounded-xl border border-zinc-200 bg-white p-8 pb-48 shadow-sm">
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
                    className="min-h-[80px] w-full resize-none border-0 bg-transparent p-0 text-base leading-relaxed text-zinc-700 placeholder:text-zinc-400 focus-visible:ring-0 focus-visible:ring-offset-0"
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
                  </div>
                </div>
                <Textarea
                  placeholder="Enter macroscopic and microscopic findings..."
                  value={macroText}
                  onChange={(e) => setMacroText(e.target.value)}
                  className="min-h-[200px] w-full resize-none border-0 bg-transparent p-0 text-base leading-relaxed text-zinc-900 placeholder:text-zinc-400 focus-visible:ring-0 focus-visible:ring-offset-0"
                />
              </section>

              {/* 3. IMMUNOHISTOCHEMISTRY */}
              <section>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-zinc-500">
                    Immunohistochemistry
                  </span>
                  <div className="flex items-center gap-1">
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
                  </div>
                </div>
                <Textarea
                  placeholder="IHC findings..."
                  value={immunoText}
                  onChange={(e) => setImmunoText(e.target.value)}
                  className="min-h-[120px] w-full resize-none border-0 bg-transparent p-0 text-base leading-relaxed text-zinc-900 placeholder:text-zinc-400 focus-visible:ring-0 focus-visible:ring-offset-0"
                />
              </section>

              {/* 4. MOLECULAR PATHOLOGY */}
              <section>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-zinc-500">
                    Molecular Pathology
                  </span>
                  <div className="flex items-center gap-1">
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
                  </div>
                </div>
                <Textarea
                  placeholder="Molecular findings..."
                  value={molecularText}
                  onChange={(e) => setMolecularText(e.target.value)}
                  className="min-h-[120px] w-full resize-none border-0 bg-transparent p-0 text-base leading-relaxed text-zinc-900 placeholder:text-zinc-400 focus-visible:ring-0 focus-visible:ring-offset-0"
                />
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
                  </div>
                </div>
                <Textarea
                  placeholder="Final diagnosis..."
                  value={diagnosisText}
                  onChange={(e) => setDiagnosisText(e.target.value)}
                  className="min-h-[80px] w-full resize-none border-0 bg-transparent p-0 text-base leading-relaxed text-zinc-900 placeholder:text-zinc-400 focus-visible:ring-0 focus-visible:ring-offset-0"
                />
              </section>
            </div>
          </div>
        </main>
      </div>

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
