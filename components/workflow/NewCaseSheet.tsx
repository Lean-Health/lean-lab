"use client";

import { useEffect, useMemo, useState } from "react";
import QRCode from "react-qr-code";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetFooter,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { supabase } from "@/lib/supabase";
import { Inter } from "next/font/google";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

interface NewCaseSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: () => void;
}

const SPECIMEN_TYPES = [
  "Biopsy",
  "Resection",
  "Cytology",
  "Intraoperative",
  "Other",
];

const BLOCK_LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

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

function printLabels(
  caseId: string,
  blocks: string[],
  patientName: string,
  dob: string
): void {
  const printWindow = window.open("", "", "width=600,height=400");
  if (!printWindow) {
    alert("Please allow popups to print labels.");
    return;
  }

  const qrBase = "https://api.qrserver.com/v1/create-qr-code/?size=100x100&data=";
  const dobFormatted = formatDob(dob);
  const safePatientName = escapeHtml(patientName || "—");
  const safeCaseId = escapeHtml(caseId);

  const stickers = blocks
    .map((block) => {
      const fullLabel = `${caseId}-${block}`;
      const qrUrl = qrBase + encodeURIComponent(fullLabel);
      const safeBlock = escapeHtml(block);
      return `
        <div class="label-card">
          <img src="${qrUrl}" alt="" class="qr" />
          <div class="details">
            <div class="row case-id">${safeCaseId}</div>
            <div class="row patient" title="${safePatientName}">${safePatientName}</div>
            <div class="row dob">${dobFormatted}</div>
            <div class="row block-label">${safeBlock}</div>
          </div>
        </div>`;
    })
    .join("");

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Etichette Cassette - ${caseId}</title>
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
    .details { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
    .row.case-id { font-weight: bold; font-size: 14pt; }
    .row.patient { font-size: 10pt; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .row.dob { font-size: 9pt; color: #333; }
    .row.block-label { font-size: 24px; font-weight: bold; text-align: right; margin-top: 4px; }
  </style>
</head>
<body>
  ${stickers}
</body>
</html>`;

  printWindow.document.write(html);
  printWindow.document.close();

  let printed = false;
  const doPrint = () => {
    if (printed || printWindow.closed) return;
    printed = true;
    printWindow.print();
    printWindow.onafterprint = () => printWindow.close();
    setTimeout(() => printWindow.close(), 500);
  };
  printWindow.onload = () => setTimeout(doPrint, 500);
  setTimeout(doPrint, 1500);
}

export function NewCaseSheet({ isOpen, onClose, onSave }: NewCaseSheetProps) {
  const [caseId, setCaseId] = useState("");
  const [name, setName] = useState("");
  const [surname, setSurname] = useState("");
  const [dob, setDob] = useState("");
  const [specimenType, setSpecimenType] = useState("");
  const [numCassettes, setNumCassettes] = useState(1);
  const [saving, setSaving] = useState(false);

  const patientName = [name.trim(), surname.trim()].filter(Boolean).join(" ");
  const age = useMemo(() => calculateAge(dob), [dob]);

  const cassetteCards = useMemo(() => {
    return Array.from({ length: numCassettes }, (_, i) => ({
      blockId: BLOCK_LETTERS[i] ?? String(i + 1),
      label: caseId ? `${caseId}-${BLOCK_LETTERS[i] ?? i + 1}` : "—",
    }));
  }, [caseId, numCassettes]);

  useEffect(() => {
    if (isOpen) getNextCaseId().then(setCaseId);
  }, [isOpen]);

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

    setSaving(true);

    try {
      // Step A: Insert into cases (no specimens table)
      const { data: newCase, error: caseError } = await supabase
        .from("cases")
        .insert({
          id: caseId,
          patient_name: patientName,
          dob: dob || null,
          specimen_type: specimenType,
          specimen_count: numCassettes,
          status: "registered",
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

      // Step B: Insert into blocks (use case_id from Step A)
      const blocksArray = Array.from({ length: numCassettes }, (_, i) => {
        const blockLabel = `${insertedCaseId}-${BLOCK_LETTERS[i] ?? i + 1}`;
        return {
          case_id: insertedCaseId,
          block_label: blockLabel,
          qr_code_data: blockLabel,
          status: "pending",
        };
      });

      const { error: blocksError } = await supabase
        .from("blocks")
        .insert(blocksArray);

      if (blocksError) {
        console.error(
          "❌ SUPABASE BLOCKS INSERT ERROR:",
          JSON.stringify(blocksError, null, 2)
        );
        alert("Blocks error: " + blocksError.message);
        setSaving(false);
        return;
      }

      const blockLabels = Array.from(
        { length: numCassettes },
        (_, i) => BLOCK_LETTERS[i] ?? String(i + 1)
      );
      printLabels(insertedCaseId, blockLabels, patientName, dob || "");

      onSave();
      onClose();
      setName("");
      setSurname("");
      setDob("");
      setSpecimenType("");
      setNumCassettes(1);
    } catch (err: unknown) {
      console.error("❌ UNEXPECTED ERROR:", err);
      alert(err instanceof Error ? err.message : "Save error.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        side="right"
        className={cn(
          "flex w-full max-w-md flex-col overflow-hidden border-zinc-800 bg-zinc-950 text-zinc-50 sm:max-w-lg",
          inter.variable
        )}
        style={{ fontFamily: "var(--font-inter), sans-serif" }}
      >
        <SheetHeader className="border-b border-zinc-800 pb-4">
          <SheetTitle className="text-2xl font-bold tracking-tight text-zinc-50">
            New Case
          </SheetTitle>
          <SheetDescription className="sr-only">New Case</SheetDescription>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto py-6">
          <div className="space-y-8">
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

            {/* Specimen */}
            <section className="space-y-4">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
                Specimen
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
                  {SPECIMEN_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            </section>

            {/* Blocks */}
            <section className="space-y-4">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
                Blocks
              </h3>
              <div className="space-y-2">
                <Label htmlFor="numCassettes" className="text-zinc-400">
                  Block Count
                </Label>
                <Input
                  id="numCassettes"
                  type="number"
                  min={1}
                  max={20}
                  value={numCassettes}
                  onChange={(e) =>
                    setNumCassettes(
                      Math.max(1, Math.min(20, parseInt(e.target.value, 10) || 1))
                    )
                  }
                  className="w-24 border-zinc-800 bg-zinc-900 text-zinc-100 focus:border-zinc-700"
                />
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {cassetteCards.map((card) => (
                  <div
                    key={card.blockId}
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
                        {card.blockId}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>

        <SheetFooter className="border-t border-zinc-800 pt-4">
          <Button
            onClick={handleSubmit}
            disabled={saving}
            className="w-full rounded-full bg-blue-600 py-6 text-base font-semibold text-white shadow-lg shadow-blue-600/25 hover:bg-blue-700"
          >
            {saving ? "Saving..." : "Generate & Print Labels"}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
