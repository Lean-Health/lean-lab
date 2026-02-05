"use client";

import { useEffect, useMemo, useState } from "react";
import { FolderOpen, Package, ZoomIn, ZoomOut, Camera, Sparkles, Download } from "lucide-react";
import { Document, Packer, Paragraph, TextRun } from "docx";
import { saveAs } from "file-saver";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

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

interface Specimen {
  id: string;
  specimen_type: string;
  blocks: Block[];
}

interface CaseData {
  id: string;
  patient_name: string;
  status: string;
  origin?: string | null;
  origin_department?: string | null;
  created_at?: string | null;
  specimens: Specimen[] | null;
}

function getSlideBadgeClass(stainType: string): string {
  const t = (stainType ?? "").toUpperCase();
  if (t === "HE" || t === "H&E") return "bg-blue-500/90 text-white hover:bg-blue-500";
  if (t === "IHC") return "bg-purple-500/90 text-white hover:bg-purple-500";
  return "";
}

export function DiagnosisClient({
  caseData,
  caseId,
}: {
  caseData: CaseData;
  caseId: string;
}) {
  const [selectedSlide, setSelectedSlide] = useState<Slide | null>(null);
  const [microText, setMicroText] = useState("");

  const specimens = caseData.specimens ?? [];

  const allSlides = useMemo(() => {
    return caseData?.specimens?.flatMap((s) =>
      (s.blocks ?? []).flatMap((b) => b.slides ?? [])
    ) ?? [];
  }, [caseData]);

  useEffect(() => {
    if (!selectedSlide && allSlides.length > 0) {
      console.log("🚀 Auto-selecting first slide:", allSlides[0].id);
      setSelectedSlide(allSlides[0]);
    }
  }, [allSlides, selectedSlide]);

  const handleSlideClick = (slide: Slide) => {
    setSelectedSlide(slide);
    console.log("Switching slide", slide.id, slide.stain_type);
  };

  const handleSaveReport = () => {
    console.log("Save Report", { microText, selectedSlide });
    alert("Report saved (simulated).");
  };

  const handleDownloadReport = async () => {
    const specimenParagraphs = specimens.flatMap((spec) => {
      const blocks = spec.blocks ?? [];
      return blocks.flatMap((block) => [
        new Paragraph({
          children: [
            new TextRun({
              text: `${spec.specimen_type} — Block ${block.id}`,
              bold: true,
            }),
          ],
        }),
        new Paragraph({
          children: [
            new TextRun({
              text: block.macro_description ?? "—",
            }),
          ],
        }),
      ]);
    });

    const doc = new Document({
      sections: [
        {
          children: [
            new Paragraph({
              children: [
                new TextRun({
                  text: "LEAN LAB - Pathology Report",
                  bold: true,
                  size: 48,
                }),
              ],
            }),
            new Paragraph({ text: "" }),
            new Paragraph({
              children: [
                new TextRun({ text: "Patient Info", bold: true, size: 28 }),
              ],
            }),
            new Paragraph({
              children: [
                new TextRun({ text: `Name: ${caseData.patient_name}` }),
              ],
            }),
            new Paragraph({
              children: [
                new TextRun({ text: `Case ID: ${caseData.id}` }),
              ],
            }),
            new Paragraph({
              children: [
                new TextRun({
                  text: `Department: ${caseData.origin_department ?? caseData.origin ?? "—"}`,
                }),
              ],
            }),
            new Paragraph({ text: "" }),
            new Paragraph({
              children: [
                new TextRun({ text: "Specimens", bold: true, size: 28 }),
              ],
            }),
            ...specimenParagraphs,
            new Paragraph({ text: "" }),
            new Paragraph({
              children: [
                new TextRun({ text: "Diagnosis", bold: true, size: 28 }),
              ],
            }),
            new Paragraph({
              children: [
                new TextRun({
                  text: microText || "(No diagnosis entered)",
                }),
              ],
            }),
            new Paragraph({ text: "" }),
            new Paragraph({
              children: [
                new TextRun({
                  text: "Digitally signed by Dr. AI",
                  italics: true,
                }),
              ],
            }),
          ],
        },
      ],
    });

    const blob = await Packer.toBlob(doc);
    saveAs(blob, `pathology-report-${caseData.id}.docx`);
  };

  const macroText = specimens
    .flatMap((s) =>
      (s.blocks ?? []).map((b) => b.macro_description ?? "—")
    )
    .join("\n\n");

  console.log("SELECTED SLIDE:", selectedSlide);

  return (
    <div className="flex h-full flex-1 flex-col">
      <div className="flex items-center justify-between border-b px-4 py-2">
        <h1 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
          Case {caseData.id} — {caseData.patient_name}
        </h1>
        <Badge variant="outline">{caseData.status}</Badge>
      </div>

      <div className="grid flex-1 grid-cols-[25%_50%_25%] gap-0 overflow-hidden">
        {/* Left: Case Explorer */}
        <div className="flex flex-col gap-4 overflow-y-auto border-r p-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Patient Info</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 text-sm text-zinc-600 dark:text-zinc-400">
              <p>{caseData.patient_name}</p>
              <p>{caseData.origin_department ?? caseData.origin ?? "—"}</p>
              <p className="text-xs text-zinc-500">
                {caseData.created_at
                  ? new Date(caseData.created_at).toLocaleDateString()
                  : "—"}
              </p>
            </CardContent>
          </Card>

          <div>
            <h3 className="mb-2 text-sm font-medium">Case Explorer</h3>
            {specimens.length > 0 ? (
              <ul className="space-y-1 text-sm">
                {specimens.map((spec) => (
                  <li key={spec.id} className="list-none">
                    <div className="flex items-center gap-2 font-bold">
                      <FolderOpen className="size-4 shrink-0" />
                      Specimen: {spec.specimen_type}
                    </div>
                    <ul className="ml-4 mt-1 space-y-1">
                      {(spec.blocks ?? []).map((block) => (
                        <li key={block.id} className="list-none">
                          <div className="flex items-center gap-2 text-sm text-muted-foreground">
                            <Package className="size-3 shrink-0" />
                            Block: {block.id}
                          </div>
                          <ul className="ml-4 mt-1 space-y-1">
                            {(block.slides ?? []).map((slide) => (
                              <li key={slide.id} className="list-none">
                                <button
                                  type="button"
                                  onClick={() => handleSlideClick(slide)}
                                  className={cn(
                                    "inline-flex cursor-pointer rounded-md px-2 py-0.5 transition-colors hover:opacity-90",
                                    selectedSlide?.id === slide.id &&
                                      "ring-2 ring-primary"
                                  )}
                                >
                                  <Badge
                                    className={cn(
                                      "cursor-pointer",
                                      getSlideBadgeClass(slide.stain_type)
                                    )}
                                  >
                                    {slide.stain_type}
                                  </Badge>
                                </button>
                              </li>
                            ))}
                          </ul>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-2 text-zinc-500">No specimens</p>
            )}
          </div>
        </div>

        {/* Center: Slide Viewer */}
        <div className="relative flex flex-1 flex-col overflow-hidden bg-black">
          <div className="relative flex min-h-0 flex-1 items-center justify-center p-4">
            {selectedSlide?.image_url ? (
              <img
                src={selectedSlide.image_url}
                alt="Slide scan"
                className="h-full w-full object-contain bg-black"
                referrerPolicy="no-referrer"
                crossOrigin="anonymous"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center bg-blue-900/30 text-blue-200">
                <span className="text-lg font-medium">Whole Slide Image (Placeholder)</span>
              </div>
            )}
          </div>
          <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 gap-2 rounded-lg border bg-white/90 p-2 shadow dark:bg-zinc-900/90">
            <Button variant="outline" size="icon-sm">
              <ZoomIn className="size-4" />
            </Button>
            <Button variant="outline" size="icon-sm">
              <ZoomOut className="size-4" />
            </Button>
            <Button variant="outline" size="icon-sm">
              <Camera className="size-4" />
            </Button>
          </div>
        </div>

        {/* Right: Reporting */}
        <div className="flex flex-col overflow-y-auto border-l p-4">
          <Tabs defaultValue="macro" className="flex flex-1 flex-col">
            <TabsList className="w-full">
              <TabsTrigger value="macro">Macro</TabsTrigger>
              <TabsTrigger value="micro">Micro</TabsTrigger>
              <TabsTrigger value="ai">AI Assistant</TabsTrigger>
            </TabsList>
            <TabsContent value="macro" className="mt-3 flex-1">
              <p className="whitespace-pre-wrap rounded-md border bg-zinc-50 p-3 text-sm text-zinc-600 dark:bg-zinc-900 dark:text-zinc-400">
                {macroText || "—"}
              </p>
            </TabsContent>
            <TabsContent value="micro" className="mt-3 flex-1">
              <div className="space-y-3">
                <Textarea
                  placeholder="Enter microscopic diagnosis..."
                  value={microText}
                  onChange={(e) => setMicroText(e.target.value)}
                  rows={8}
                  className="resize-none"
                />
                <div className="flex gap-2">
                  <Button className="flex-1" onClick={handleSaveReport}>
                    Save Report
                  </Button>
                  <Button
                    variant="outline"
                    className="flex-1"
                    onClick={handleDownloadReport}
                  >
                    <Download className="mr-2 size-4" />
                    Download Report
                  </Button>
                </div>
              </div>
            </TabsContent>
            <TabsContent value="ai" className="mt-3 flex-1">
              <Button variant="outline" className="w-full">
                <Sparkles className="mr-2 size-4" />
                AI Assistant
              </Button>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}
