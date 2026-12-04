"use client";

import { useEffect, useMemo, useState, useCallback } from "react";
import QRCode from "react-qr-code";
import { Upload, ScanLine, Loader2, Plus, Trash2, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { extractDataFromPdf } from "@/app/actions/process-pdf";
import { scanMedicalRequest } from "@/app/actions/scan-request";
import { ensureAiAccess } from "@/components/workflow/AiGate";
import { requestHasFields } from "@/lib/request-form";
import { specimenCode } from "@/lib/case-labels";
import { renderQrSvg } from "@/components/workflow/render-qr";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetFooter,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { usesFoundationApi } from "@/lib/data-mode";
import { supabase } from "@/lib/supabase";
import { isAiEnabled } from "@/core/ai/provider";
import { Inter } from "next/font/google";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

type RequestPreview = { url: string; kind: "pdf" | "image" };

function previewKind(file: File): RequestPreview["kind"] {
  if (file.type.startsWith("image/") || /\.(png|jpe?g|webp|svg)$/i.test(file.name)) return "image";
  return "pdf";
}

function storedPreview(url: string): RequestPreview {
  const path = url.split("?")[0] ?? url;
  const kind = /\.(png|jpe?g|webp|svg)$/i.test(path) ? "image" : "pdf";
  return { url, kind };
}

function RequestDocument({ preview, className }: { preview: RequestPreview; className?: string }) {
  if (preview.kind === "image") {
    return (
      // Blob and local request files are not next/image sources.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={preview.url}
        alt="Scanned request"
        className={cn("w-full rounded-xl border border-zinc-700 bg-white object-contain", className)}
      />
    );
  }
  return (
    <iframe
      src={preview.url}
      title="Scanned request"
      className={cn("w-full rounded-xl border border-zinc-700 bg-white", className)}
    />
  );
}

interface ExistingSpecimen {
  id?: string;
  label: string;
  description?: string | null;
}

interface ExistingCase {
  id: string;
  patient_name: string;
  dob?: string | null;
  specimen_type?: string | null;
  specimens?: ExistingSpecimen[];
  request_url?: string | null;
  clinical_info?: string | null;
  is_urgent?: boolean;
  origin?: string | null;
}

interface NewCaseSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: () => void;
  existingCase?: ExistingCase | null;
}

const SPECIMEN_TYPES = [
  "Biopsy",
  "Resection",
  "Cytology",
  "Intraoperative",
  "Other",
];

const SPECIMEN_LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

function specimenChoice(value: string): string {
  const exact = SPECIMEN_TYPES.find((t) => t.toLowerCase() === value.toLowerCase());
  if (exact) return exact;
  return value;
}

function calculateAge(dob: string): number | null {
  if (!dob) return null;
  const birth = new Date(dob);
  const today = new Date();
  if (isNaN(birth.getTime())) return null;
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
  return age;
}

async function getNextCaseId(): Promise<string> {
  if (usesFoundationApi()) {
    const response = await fetch("/api/foundation", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "nextCaseId" }),
    });
    const body = await response.json();
    if (!response.ok || !body.id) throw new Error(body.error ?? "Could not allocate a case number.");
    return String(body.id);
  }
  const year = new Date().getFullYear();
  const { data } = await supabase
    .from("cases")
    .select("id")
    .filter("id", "like", `${year}-%`)
    .order("id", { ascending: false })
    .limit(1);

  if (!data || data.length === 0) return `${year}-0001`;
  const lastId = data[0].id as string;
  const match = lastId.match(new RegExp(`^${year}-(\\d+)$`));
  const nextNum = match ? parseInt(match[1], 10) + 1 : 1;
  return `${year}-${String(nextNum).padStart(4, "0")}`;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatDob(dob: string): string {
  if (!dob) return "—";
  const d = new Date(dob);
  if (isNaN(d.getTime())) return "—";
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
}

async function printLabels(
  caseId: string,
  specimenLabels: string[],
  patientName: string,
  dob: string
): Promise<void> {
  const printWindow = window.open("", "", "width=600,height=400");
  if (!printWindow) {
    alert("Please allow popups to print labels.");
    return;
  }

  const dobFormatted = formatDob(dob);
  const safePatientName = escapeHtml(patientName || "—");
  const safeCaseId = escapeHtml(caseId);

  const stickers = await Promise.all(
    specimenLabels.map(async (label) => {
      const fullLabel = `${caseId}-${label}`;
      const qrSvg = await renderQrSvg(fullLabel, 60);
      const safeLabel = escapeHtml(label);
      return `
        <div class="label-card">
          <div class="qr">${qrSvg}</div>
          <div class="details">
            <div class="row case-id">${safeCaseId}</div>
            <div class="row patient" title="${safePatientName}">${safePatientName}</div>
            <div class="row dob">${dobFormatted}</div>
            <div class="row block-label">${safeLabel}</div>
          </div>
        </div>`;
    })
  );

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Block Labels - ${escapeHtml(caseId)}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      display: grid;
      grid-template-columns: repeat(auto-fill, 300px);
      gap: 15px;
      padding: 20px;
      background: #fff;
      font-family: Arial, sans-serif;
    }
    .label-card {
      break-inside: avoid;
      border: 1px solid #000;
      padding: 10px;
      display: flex;
      align-items: center;
      gap: 10px;
      border-radius: 4px;
      background: #fff;
      color: #000;
    }
    .qr { width: 60px; height: 60px; flex-shrink: 0; }
    .qr svg { width: 60px; height: 60px; display: block; }
    .details { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
    .row.case-id { font-weight: bold; font-size: 14pt; }
    .row.patient { font-size: 10pt; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .row.dob { font-size: 9pt; color: #333; }
    .row.block-label { font-size: 24px; font-weight: bold; text-align: right; margin-top: 4px; }
  </style>
</head>
<body>
  ${stickers.join("")}
</body>
</html>`;

  printWindow.document.write(html);
  printWindow.document.close();
}

export function NewCaseSheet({ isOpen, onClose, onSave, existingCase }: NewCaseSheetProps) {
  const aiEnabled = isAiEnabled();
  const [caseId, setCaseId] = useState("");
  const [name, setName] = useState("");
  const [surname, setSurname] = useState("");
  const [dob, setDob] = useState("");
  const [specimenType, setSpecimenType] = useState("");
  const [specimens, setSpecimens] = useState<{ label: string; description: string }[]>([
    { label: "A", description: "" },
  ]);
  const [isUrgent, setIsUrgent] = useState(false);
  const [saving, setSaving] = useState(false);
  const [requestUrl, setRequestUrl] = useState<string | null>(null);
  const [pdfToast, setPdfToast] = useState(false);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [clinicalNotes, setClinicalNotes] = useState("");
  const [referringDoctor, setReferringDoctor] = useState("");
  const [scanLoading, setScanLoading] = useState(false);
  const [scanToast, setScanToast] = useState(false);
  const [errorToast, setErrorToast] = useState<string | null>(null);
  const [panel, setPanel] = useState("case");
  const [localPreview, setLocalPreview] = useState<RequestPreview | null>(null);

  const patientName = [name.trim(), surname.trim()].filter(Boolean).join(" ");
  const age = useMemo(() => calculateAge(dob), [dob]);
  const isEditMode = Boolean(existingCase);

  const specimenCards = useMemo(() => {
    return specimens.map((s) => ({
      label: caseId ? `${caseId}-${s.label}` : "—",
      specimenLabel: s.label,
      description: s.description,
    }));
  }, [caseId, specimens]);

  useEffect(() => {
    if (isOpen && existingCase) {
      setCaseId(existingCase.id);
      const parts = (existingCase.patient_name ?? "").trim().split(/\s+/);
      setName(parts[0] ?? "");
      setSurname(parts.slice(1).join(" ") ?? "");
      setDob(existingCase.dob ? String(existingCase.dob).slice(0, 10) : "");
      setSpecimenType(existingCase.specimen_type ?? "");
      setSpecimens(
        (existingCase.specimens ?? []).length > 0
          ? existingCase.specimens!.map((s) => ({
              label: s.label ?? "",
              description: s.description ?? "",
            }))
          : [{ label: "A", description: "" }]
      );
      setIsUrgent(Boolean(existingCase.is_urgent));
      setRequestUrl(existingCase.request_url ?? null);
      setClinicalNotes(existingCase.clinical_info ?? "");
      setReferringDoctor(existingCase.origin ?? "");
    } else if (isOpen && !existingCase) {
      getNextCaseId().then(setCaseId);
      setName("");
      setSurname("");
      setDob("");
      setSpecimenType("");
      setSpecimens([{ label: "A", description: "" }]);
      setIsUrgent(false);
      setRequestUrl(null);
      setClinicalNotes("");
      setReferringDoctor("");
    }
  }, [isOpen, existingCase]);

  const openKey = isOpen ? (existingCase?.id ?? "new") : "";
  useEffect(() => {
    setPanel("case");
    setLocalPreview((current) => {
      if (current?.url.startsWith("blob:")) URL.revokeObjectURL(current.url);
      return null;
    });
  }, [openKey]);

  const rememberFile = useCallback((file: File) => {
    const url = URL.createObjectURL(file);
    setLocalPreview((current) => {
      if (current?.url.startsWith("blob:")) URL.revokeObjectURL(current.url);
      return { url, kind: previewKind(file) };
    });
  }, []);

  const runScan = useCallback(
    async (file: File, fallbackUrl?: string) => {
      const lower = file.name.toLowerCase();
      const isPdf = lower.endsWith(".pdf");
      const isImage =
        lower.endsWith(".jpg") ||
        lower.endsWith(".jpeg") ||
        lower.endsWith(".png") ||
        lower.endsWith(".webp") ||
        lower.endsWith(".svg");

      if (!isPdf && !isImage) {
        alert("Please select a PDF or image (JPG, PNG, WebP, SVG).");
        return;
      }

      rememberFile(file);
      setScanLoading(true);
      try {
        let requestHref = fallbackUrl ?? null;
        const path = `uploads/${Date.now()}_${file.name}`;
        const { data: uploadData, error: uploadError } = await supabase.storage
          .from("requests")
          .upload(path, file, { contentType: file.type, upsert: false });
        if (!uploadError && uploadData) {
          const { data } = supabase.storage.from("requests").getPublicUrl(uploadData.path);
          requestHref = data.publicUrl;
        }
        if (requestHref) setRequestUrl(requestHref);

        const formData = new FormData();
        formData.append("file", file);
        let extracted = await scanMedicalRequest(formData);
        if (extracted.ai_locked) {
          await ensureAiAccess();
          extracted = await scanMedicalRequest(formData);
        }

        const replace = Boolean(fallbackUrl);
        if (extracted.patient_name && (replace || !name.trim() || !surname.trim())) {
          const parts = extracted.patient_name.trim().split(/\s+/);
          if (parts.length >= 1 && (replace || !name.trim())) setName(parts[0] ?? "");
          if (parts.length >= 2 && (replace || !surname.trim())) {
            setSurname(parts.slice(1).join(" "));
          }
        }
        if (extracted.dob && (replace || !dob)) setDob(extracted.dob);
        if (extracted.specimen_type && (replace || !specimenType)) {
          setSpecimenType(specimenChoice(extracted.specimen_type));
        }
        if (extracted.clinical_notes) setClinicalNotes(extracted.clinical_notes);
        if (extracted.doctor_name && (replace || !referringDoctor.trim())) {
          setReferringDoctor(extracted.doctor_name);
        }

        setScanToast(true);
        setTimeout(() => setScanToast(false), 3000);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes("cancelled")) return;
        console.error("AI scan error:", err);
        const isQuota =
          msg === "AI_QUOTA_EXCEEDED" ||
          msg.includes("429") ||
          msg.toLowerCase().includes("quota") ||
          msg.toLowerCase().includes("resource exhausted");
        if (isQuota) {
          setErrorToast("AI is busy. Please wait a minute.");
          setTimeout(() => setErrorToast(null), 5000);
        } else {
          alert(err instanceof Error ? err.message : "The request could not be read.");
        }
      } finally {
        setScanLoading(false);
      }
    },
    [name, surname, dob, specimenType, referringDoctor, rememberFile]
  );

  const handleAiScan = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = "";
      if (!file) return;
      await runScan(file);
    },
    [runScan]
  );

  const handlePdfUpload = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file || !file.name.toLowerCase().endsWith(".pdf")) return;

      rememberFile(file);
      setPdfLoading(true);
      try {
        const path = `uploads/${Date.now()}_${file.name}`;
        const { data: uploadData, error: uploadError } = await supabase.storage
          .from("requests")
          .upload(path, file, { contentType: file.type || "application/pdf", upsert: false });
        if (!uploadError && uploadData) {
          const { data } = supabase.storage.from("requests").getPublicUrl(uploadData.path);
          setRequestUrl(data.publicUrl);
        }

        const formData = new FormData();
        formData.append("file", file);
        const extracted = await extractDataFromPdf(formData);
        if (!requestHasFields(extracted)) {
          setErrorToast("This PDF is a photograph, so its text cannot be read. Type the fields, or choose a PDF whose text can be selected.");
          setTimeout(() => setErrorToast(null), 5000);
          return;
        }
        if (extracted.patientName) {
          const parts = extracted.patientName.trim().split(/\s+/);
          setName(parts[0] ?? "");
          setSurname(parts.slice(1).join(" "));
        }
        if (extracted.dob) setDob(extracted.dob);
        if (extracted.doctorName) setReferringDoctor(extracted.doctorName);
        if (extracted.specimenType) setSpecimenType(specimenChoice(extracted.specimenType));
        if (extracted.clinicalNotes) setClinicalNotes(extracted.clinicalNotes);

        setPdfToast(true);
        setTimeout(() => setPdfToast(false), 3000);
      } catch (err) {
        console.error("PDF processing error:", err);
        setErrorToast(err instanceof Error ? err.message : "PDF processing failed.");
        setTimeout(() => setErrorToast(null), 5000);
      } finally {
        setPdfLoading(false);
        e.target.value = "";
      }
    },
    [rememberFile]
  );

  const handleSubmit = async () => {
    if (!patientName.trim()) {
      alert("Please enter first and last name.");
      return;
    }
    if (!caseId) {
      alert("Case ID not available.");
      return;
    }
    if (!specimenType.trim()) {
      alert("Please select specimen type.");
      return;
    }
    if (specimens.length === 0 || specimens.every((s) => !s.label.trim())) {
      alert("Please add at least one specimen with a label.");
      return;
    }

    setSaving(true);

    try {
      if (isEditMode) {
        // UPDATE existing case
        const { error: caseError } = await supabase
          .from("cases")
          .update({
            patient_name: patientName,
            dob: dob || null,
            specimen_type: specimenType,
            request_url: requestUrl || null,
            clinical_info: clinicalNotes.trim() || null,
            origin: referringDoctor.trim() || null,
            is_urgent: isUrgent,
          })
          .eq("id", caseId);

        if (caseError) {
          console.error(
            "❌ SUPABASE CASE UPDATE ERROR:",
            JSON.stringify(caseError, null, 2)
          );
          alert("Update error: " + caseError.message);
          setSaving(false);
          return;
        }

        // Replace specimens: delete existing, insert new
        const { error: deleteError } = await supabase
          .from("specimens")
          .delete()
          .eq("case_id", caseId);

        if (deleteError) {
          console.error("Specimens delete error:", deleteError);
        }

        const specimensToInsert = specimens
          .filter((s) => s.label.trim())
          .map((s) => ({
            case_id: caseId,
            label: s.label.trim(),
            description: s.description.trim() || null,
            qr_code_string: specimenCode(caseId, s.label.trim()),
          }));

        if (specimensToInsert.length > 0) {
          const { error: specimensError } = await supabase
            .from("specimens")
            .insert(specimensToInsert);

          if (specimensError) {
            console.error("Specimens insert error:", specimensError);
            alert("Specimens update error: " + specimensError.message);
            setSaving(false);
            return;
          }
        }

        const specimenLabels = specimens
          .filter((s) => s.label.trim())
          .map((s) => s.label.trim());
        if (specimenLabels.length > 0) {
          await printLabels(caseId, specimenLabels, patientName, dob || "");
        }

        onSave();
        onClose();
      } else {
        // INSERT new case
        const { data: newCase, error: caseError } = await supabase
          .from("cases")
          .insert({
            id: caseId,
            patient_name: patientName,
            dob: dob || null,
            specimen_type: specimenType,
            status: "registered",
            request_url: requestUrl || null,
            clinical_info: clinicalNotes.trim() || null,
            origin: referringDoctor.trim() || null,
            is_urgent: isUrgent,
            created_at: new Date().toISOString(),
          })
          .select()
          .single();

        if (caseError) {
          console.error(
            "❌ SUPABASE CASE INSERT ERROR:",
            JSON.stringify(caseError, null, 2)
          );
          alert("Case creation error: " + caseError.message);
          setSaving(false);
          return;
        }

        const insertedCaseId = (newCase?.id ?? caseId) as string;

        const specimensToInsert = specimens
          .filter((s) => s.label.trim())
          .map((s) => ({
            case_id: insertedCaseId,
            label: s.label.trim(),
            description: s.description.trim() || null,
            qr_code_string: specimenCode(insertedCaseId, s.label.trim()),
          }));

        const { error: specimensError } = await supabase
          .from("specimens")
          .insert(specimensToInsert);

        if (specimensError) {
          console.error(
            "❌ SUPABASE SPECIMENS INSERT ERROR:",
            JSON.stringify(specimensError, null, 2)
          );
          alert("Specimens error: " + specimensError.message);
          setSaving(false);
          return;
        }

        const specimenLabels = specimens
          .filter((s) => s.label.trim())
          .map((s) => s.label.trim());
        await printLabels(insertedCaseId, specimenLabels, patientName, dob || "");

        onSave();
        onClose();
        setName("");
        setSurname("");
        setDob("");
        setSpecimenType("");
        setSpecimens([{ label: "A", description: "" }]);
        setRequestUrl(null);
        setClinicalNotes("");
        setReferringDoctor("");
      }
    } catch (err: unknown) {
      console.error("❌ UNEXPECTED ERROR:", err);
      alert(err instanceof Error ? err.message : "Save error.");
    } finally {
      setSaving(false);
    }
  };

  const shownRequest = localPreview ?? (requestUrl ? storedPreview(requestUrl) : null);

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        side="right"
        className={cn(
          "flex w-full max-w-md flex-col overflow-hidden border-zinc-800 bg-zinc-950 text-zinc-50 sm:max-w-2xl",
          inter.variable
        )}
        style={{ fontFamily: "var(--font-inter), sans-serif" }}
      >
        <SheetHeader className="border-b border-zinc-800 pb-4">
          <SheetTitle className="text-2xl font-bold tracking-tight text-zinc-50">
            {isEditMode ? "Edit Case" : "New Case"}
          </SheetTitle>
          <SheetDescription className="sr-only">
            {isEditMode ? "Edit Case" : "New Case"}
          </SheetDescription>
        </SheetHeader>

        <Tabs value={panel} onValueChange={setPanel} className="flex min-h-0 flex-1 flex-col">
          <TabsList className="mt-4 grid w-full grid-cols-2 bg-zinc-900">
            <TabsTrigger value="case">Case</TabsTrigger>
            <TabsTrigger value="request">
              <FileText className="size-4" />
              Request
            </TabsTrigger>
          </TabsList>
          <TabsContent value="case" className="min-h-0 overflow-y-auto py-6">
          <div className="space-y-8">
            {/* Case ID + Urgent */}
            <section className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-zinc-800 bg-zinc-900/50 p-4">
              <div className="space-y-1">
                <Label className="text-xs text-zinc-500">Case ID</Label>
                <p className="font-mono text-lg font-semibold text-zinc-100">
                  {caseId || "—"}
                </p>
              </div>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={isUrgent}
                  onChange={(e) => setIsUrgent(e.target.checked)}
                  className="h-4 w-4 rounded border-zinc-600 bg-zinc-800 text-red-600 focus:ring-red-500/50"
                />
                <span className="text-sm font-medium text-zinc-300">Urgent</span>
              </label>
            </section>

            {/* AI Scan - hidden when AI_PROVIDER is none */}
            {aiEnabled && (
              <section className="space-y-2">
                <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-blue-600/60 bg-blue-950/30 py-6 transition-colors hover:border-blue-500 hover:bg-blue-950/50">
                  <ScanLine className="size-8 text-blue-400" />
                  <span className="text-sm font-medium text-blue-300">
                    {scanLoading ? (
                      <span className="flex items-center gap-2">
                        <Loader2 className="size-4 animate-spin" />
                        Reading handwriting...
                      </span>
                    ) : (
                      "📄 Scan Request with AI"
                    )}
                  </span>
                  <span className="text-xs text-zinc-500">
                    PDF, photo or SVG
                  </span>
                  <Input
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,.webp,.svg"
                    onChange={handleAiScan}
                    disabled={scanLoading}
                    className="hidden"
                  />
                </label>
                {scanToast && (
                  <p className="text-sm text-emerald-400">
                    Data extracted! Form auto-filled.
                  </p>
                )}
              </section>
            )}

            {/* PDF Import (regex fallback) */}
            <section className="space-y-2">
              <div>
                <Label className="text-zinc-400">Request</Label>
                <p className="mt-1 text-xs text-zinc-500">
                  Choose the PDF. The name, date of birth, clinician, specimen and clinical text are read from the file.
                </p>
              </div>
              <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-zinc-700 bg-zinc-900/40 py-6 transition-colors hover:border-zinc-500 hover:bg-zinc-900">
                <Upload className="size-5 text-zinc-400" />
                <span className="text-sm text-zinc-200">
                  {pdfLoading ? "Reading..." : "Choose a PDF"}
                </span>
                <Input
                  type="file"
                  accept=".pdf"
                  onChange={handlePdfUpload}
                  disabled={pdfLoading}
                  className="hidden"
                />
              </label>
              {pdfToast && (
                <p className="text-sm text-emerald-400">
                  Data extracted from PDF!
                </p>
              )}
              {shownRequest && (
                <button
                  type="button"
                  onClick={() => setPanel("request")}
                  className="block w-full text-left"
                >
                  <RequestDocument preview={shownRequest} className="h-64" />
                  <span className="mt-2 block text-xs text-zinc-400">
                    Scanned request. Open the Request tab to read it while you check the fields.
                  </span>
                </button>
              )}
            </section>

            {/* Patient */}
            <section className="space-y-4">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
                Patient
              </h3>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="name" className="text-zinc-400">
                    First Name
                  </Label>
                  <Input
                    id="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="John"
                    className="border-zinc-800 bg-zinc-900 text-zinc-100 placeholder:text-zinc-500 focus:border-zinc-700"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="surname" className="text-zinc-400">
                    Last Name
                  </Label>
                  <Input
                    id="surname"
                    value={surname}
                    onChange={(e) => setSurname(e.target.value)}
                    placeholder="Doe"
                    className="border-zinc-800 bg-zinc-900 text-zinc-100 placeholder:text-zinc-500 focus:border-zinc-700"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="dob" className="text-zinc-400">
                    Date of Birth
                  </Label>
                  <Input
                    id="dob"
                    type="date"
                    value={dob}
                    onChange={(e) => setDob(e.target.value)}
                    className="border-zinc-800 bg-zinc-900 text-zinc-100 focus:border-zinc-700"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-zinc-400">Age</Label>
                  <div className="flex h-10 items-center rounded-md border border-zinc-800 bg-zinc-900 px-3 text-zinc-100">
                    {age != null ? `${age} years` : "—"}
                  </div>
                </div>
              </div>
            </section>

            <section className="space-y-2">
              <Label htmlFor="referringDoctor" className="text-zinc-400">
                Referring doctor
              </Label>
              <Input
                id="referringDoctor"
                value={referringDoctor}
                onChange={(e) => setReferringDoctor(e.target.value)}
                placeholder="Filled by the request scan"
                className="border-zinc-800 bg-zinc-900 text-zinc-100 placeholder:text-zinc-500 focus:border-zinc-700"
              />
            </section>

            {/* Clinical Notes */}
            <section className="space-y-2">
              <Label htmlFor="clinicalNotes" className="text-zinc-400">
                Clinical Notes
              </Label>
              <Textarea
                id="clinicalNotes"
                value={clinicalNotes}
                onChange={(e) => setClinicalNotes(e.target.value)}
                placeholder="Clinical question or diagnosis from request..."
                rows={3}
                className="border-zinc-800 bg-zinc-900 text-zinc-100 placeholder:text-zinc-500 focus:border-zinc-700"
              />
            </section>

            {/* Specimen Type */}
            <section className="space-y-4">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
                Specimen Type
              </h3>
              <div className="space-y-2">
                <Label htmlFor="specimenType" className="text-zinc-400">
                  Specimen Type
                </Label>
                <select
                  id="specimenType"
                  value={specimenType}
                  onChange={(e) => setSpecimenType(e.target.value)}
                  className="flex h-10 w-full rounded-md border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 focus:border-zinc-700 focus:outline-none"
                >
                  <option value="">Select...</option>
                  {(specimenType && !SPECIMEN_TYPES.includes(specimenType)
                    ? [specimenType, ...SPECIMEN_TYPES]
                    : SPECIMEN_TYPES
                  ).map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            </section>

            {/* Specimens */}
            <section className="space-y-4">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
                Specimens
              </h3>
              <div className="space-y-3">
                {specimens.map((spec, i) => (
                  <div
                    key={i}
                    className="flex gap-2 rounded-lg border border-zinc-700 bg-zinc-900/50 p-3"
                  >
                    <Input
                      placeholder="Label (A, B...)"
                      value={spec.label}
                      onChange={(e) => {
                        const next = [...specimens];
                        next[i] = { ...next[i]!, label: e.target.value };
                        setSpecimens(next);
                      }}
                      className="w-16 border-zinc-800 bg-zinc-900 text-zinc-100"
                    />
                    <Input
                      placeholder="Description (e.g. Skin, Colon)"
                      value={spec.description}
                      onChange={(e) => {
                        const next = [...specimens];
                        next[i] = { ...next[i]!, description: e.target.value };
                        setSpecimens(next);
                      }}
                      className="flex-1 border-zinc-800 bg-zinc-900 text-zinc-100"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() =>
                        setSpecimens((prev) =>
                          prev.length > 1 ? prev.filter((_, j) => j !== i) : prev
                        )
                      }
                      disabled={specimens.length <= 1}
                      className="shrink-0 text-zinc-400 hover:text-red-400"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                ))}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setSpecimens((prev) => [
                      ...prev,
                      {
                        label: SPECIMEN_LETTERS[prev.length] ?? String(prev.length + 1),
                        description: "",
                      },
                    ])
                  }
                  className="w-full border-zinc-700 text-zinc-400 hover:bg-zinc-800"
                >
                  <Plus className="mr-2 size-4" />
                  + Add Specimen
                </Button>
              </div>

              {/* Case Master Label */}
              <div className="space-y-2 pt-2">
                <p className="text-xs font-medium uppercase tracking-wider text-zinc-500">
                  Case Master Label
                </p>
                <div className="flex items-center gap-2 rounded-lg border border-zinc-200 bg-white p-3 shadow-sm print:break-inside-avoid">
                  <QRCode value={caseId || ""} size={56} level="M" />
                  <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                    <p className="font-mono text-xs font-bold text-black truncate">
                      {caseId || "—"}
                    </p>
                    <p
                      className="text-sm font-medium text-black truncate"
                      title={patientName || "—"}
                    >
                      {patientName || "—"}
                    </p>
                  </div>
                </div>
              </div>

              <div className="border-t border-zinc-800 pt-4 mt-4">
                <p className="text-xs font-medium uppercase tracking-wider text-zinc-500 mb-3">
                  Specimen Labels
                </p>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {specimenCards.map((card, i) => (
                  <div
                    key={i}
                    className="flex items-center gap-2 rounded-lg border border-zinc-200 bg-white p-3 shadow-sm print:break-inside-avoid"
                  >
                    <QRCode value={card.label} size={56} level="M" />
                    <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                      <p className="font-mono text-xs font-bold text-black truncate">
                        {caseId || "—"}
                      </p>
                      <p
                        className="text-sm font-medium text-black truncate"
                        title={patientName || "—"}
                      >
                        {patientName || "—"}
                      </p>
                      <p className="text-xs text-zinc-600">
                        {dob ? formatDob(dob) : "—"}
                      </p>
                      <p className="font-mono text-xl font-bold text-black text-right mt-1">
                        {card.specimenLabel}
                      </p>
                      <p className="font-mono text-[10px] text-zinc-700">{card.label}</p>
                    </div>
                  </div>
                ))}
                </div>
              </div>
            </section>
          </div>
          </TabsContent>
          <TabsContent value="request" forceMount className="min-h-0 flex-1 overflow-hidden py-4 data-[state=inactive]:hidden">
            {shownRequest ? (
              <RequestDocument preview={shownRequest} className="h-full min-h-[70vh]" />
            ) : (
              <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-zinc-700 text-sm text-zinc-400">
                No request scanned yet.
              </div>
            )}
          </TabsContent>
        </Tabs>

        <SheetFooter className="border-t border-zinc-800 pt-4">
          <Button
            onClick={handleSubmit}
            disabled={saving}
            className="w-full rounded-full bg-blue-600 py-6 text-base font-semibold text-white shadow-lg shadow-blue-600/25 hover:bg-blue-700"
          >
            {saving
              ? "Saving..."
              : isEditMode
                ? "Save & Print Labels"
                : "Generate & Print Labels"}
          </Button>
        </SheetFooter>
      </SheetContent>
      {errorToast && (
        <div className="fixed bottom-24 left-1/2 z-[200] -translate-x-1/2 rounded-xl border border-amber-500/50 bg-amber-950/95 px-6 py-3 text-sm font-medium text-amber-200 shadow-xl backdrop-blur-md">
          {errorToast}
        </div>
      )}
    </Sheet>
  );
}
