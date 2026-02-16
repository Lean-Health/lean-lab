"use client";

import { useEffect, useMemo, useState } from "react";
import { X } from "lucide-react";
import QRCode from "react-qr-code";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { supabase } from "@/lib/supabase";

interface NewCaseModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

const SPECIMEN_TYPES = [
  "Biopsia",
  "Resezione",
  "Citologia",
  "Esame intraoperatorio",
  "Altro",
];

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

  if (!data || data.length === 0) {
    return `${year}-0001`;
  }
  const lastId = data[0].id as string;
  const match = lastId.match(new RegExp(`^${year}-(\\d+)$`));
  const nextNum = match ? parseInt(match[1], 10) + 1 : 1;
  return `${year}-${String(nextNum).padStart(4, "0")}`;
}

export function NewCaseModal({ open, onClose, onSuccess }: NewCaseModalProps) {
  const [caseId, setCaseId] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [dob, setDob] = useState("");
  const [specimenType, setSpecimenType] = useState("");
  const [specimenTypeOther, setSpecimenTypeOther] = useState("");
  const [clinicalQuestion, setClinicalQuestion] = useState("");
  const [numCassettes, setNumCassettes] = useState(1);
  const [saving, setSaving] = useState(false);
  const [printing, setPrinting] = useState(false);

  const age = useMemo(() => calculateAge(dob), [dob]);
  const patientName = [firstName.trim(), lastName.trim()].filter(Boolean).join(" ");

  useEffect(() => {
    if (open) {
      getNextCaseId().then(setCaseId);
    }
  }, [open]);

  const cassetteLabels = useMemo(() => {
    const labels: string[] = [];
    for (let i = 0; i < numCassettes; i++) {
      labels.push(`${caseId}-A${i + 1}`);
    }
    return labels;
  }, [caseId, numCassettes]);

  const handleSaveAndPrint = async () => {
    if (!patientName.trim()) {
      alert("Inserire nome e cognome del paziente.");
      return;
    }
    if (!caseId) {
      alert("ID caso non disponibile. Riprova.");
      return;
    }

    const type = specimenType === "Altro" ? specimenTypeOther.trim() : specimenType;
    if (!type) {
      alert("Inserire il tipo di campione.");
      return;
    }

    setSaving(true);
    setPrinting(true);

    try {
      // 1) Insert case
      const { error: caseError } = await supabase.from("cases").insert({
        id: caseId,
        patient_name: patientName,
        origin: clinicalQuestion.trim() || null,
        status: "registered",
        priority: "routine",
      });

      if (caseError) throw caseError;

      // 2) Insert specimen
      const { data: specimenRows, error: specimenError } = await supabase
        .from("specimens")
        .insert({
          case_id: caseId,
          label: type,
        })
        .select("id")
        .limit(1);

      if (specimenError || !specimenRows?.[0]) throw specimenError ?? new Error("Specimen insert failed");
      const specimenId = specimenRows[0].id as string;

      // 3) Insert blocks (cassettes)
      for (const label of cassetteLabels) {
        const { error: blockError } = await supabase.from("blocks").insert({
          specimen_id: specimenId,
          label,
          status: "pending",
        });
        if (blockError) throw blockError;
      }

      onSuccess();

      // Trigger print while modal still mounted (state has labels)
      setTimeout(() => window.print(), 300);
      setTimeout(() => {
        setPrinting(false);
        setFirstName("");
        setLastName("");
        setDob("");
        setSpecimenType("");
        setSpecimenTypeOther("");
        setClinicalQuestion("");
        setNumCassettes(1);
        onClose();
      }, 1200);
    } catch (err: unknown) {
      console.error("Save error:", err);
      alert(err instanceof Error ? err.message : "Errore durante il salvataggio.");
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  return (
    <>
      <div
        className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm print:hidden"
        onClick={onClose}
        aria-hidden
      />
      <div
        className="fixed inset-y-0 right-0 z-50 flex w-full max-w-lg flex-col overflow-y-auto bg-white shadow-2xl print:hidden"
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-case-title"
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-zinc-200 px-6 py-4">
          <h2 id="new-case-title" className="text-lg font-semibold text-zinc-900">
            Nuovo Caso
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
            aria-label="Chiudi"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Form */}
        <div className="flex-1 space-y-6 px-6 py-6">
          {/* Auto-Generated ID */}
          <section>
            <Label className="text-xs font-medium uppercase tracking-wider text-zinc-500">
              ID Caso (auto-generato)
            </Label>
            <p className="mt-1 font-mono text-xl font-bold text-zinc-900">
              {caseId || "—"}
            </p>
          </section>

          {/* Patient Info */}
          <section className="space-y-4">
            <h3 className="text-sm font-semibold text-zinc-800">
              Dati Paziente
            </h3>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="firstName">Nome</Label>
                <Input
                  id="firstName"
                  placeholder="Mario"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="bg-zinc-50"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="lastName">Cognome</Label>
                <Input
                  id="lastName"
                  placeholder="Rossi"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="bg-zinc-50"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="dob">Data di Nascita</Label>
                <Input
                  id="dob"
                  type="date"
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  className="bg-zinc-50"
                />
              </div>
              <div className="space-y-2">
                <Label>Età</Label>
                <p className="rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2 font-mono text-zinc-700">
                  {age != null ? `${age} anni` : "—"}
                </p>
              </div>
            </div>
          </section>

          {/* Specimen Info */}
          <section className="space-y-4">
            <h3 className="text-sm font-semibold text-zinc-800">
              Campione
            </h3>
            <div className="space-y-2">
              <Label htmlFor="specimenType">Tipo</Label>
              <select
                id="specimenType"
                value={specimenType}
                onChange={(e) => setSpecimenType(e.target.value)}
                className="w-full rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2 text-zinc-900"
              >
                <option value="">Seleziona...</option>
                {SPECIMEN_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              {specimenType === "Altro" && (
                <Input
                  placeholder="Specifica tipo"
                  value={specimenTypeOther}
                  onChange={(e) => setSpecimenTypeOther(e.target.value)}
                  className="mt-2 bg-zinc-50"
                />
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="clinicalQuestion">Domanda Clinica</Label>
              <Textarea
                id="clinicalQuestion"
                placeholder="Es. sospetta neoplasia..."
                value={clinicalQuestion}
                onChange={(e) => setClinicalQuestion(e.target.value)}
                rows={3}
                className="resize-none bg-zinc-50"
              />
            </div>
          </section>

          {/* Smart Cassettes */}
          <section className="space-y-4">
            <h3 className="text-sm font-semibold text-zinc-800">
              Cassette / Blocchetti
            </h3>
            <div className="space-y-2">
              <Label htmlFor="numCassettes">Numero di cassette</Label>
              <Input
                id="numCassettes"
                type="number"
                min={1}
                max={20}
                value={numCassettes}
                onChange={(e) =>
                  setNumCassettes(Math.max(1, Math.min(20, parseInt(e.target.value, 10) || 1)))
                }
                className="w-24 bg-zinc-50"
              />
            </div>

            {/* Cassette Preview Cards */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {cassetteLabels.map((label, i) => (
                <div
                  key={label}
                  className={cn(
                    "flex flex-col items-center justify-center rounded-xl border-2 border-zinc-200 bg-zinc-50 p-4",
                    "print:border-zinc-400 print:break-inside-avoid"
                  )}
                >
                  <div className="mb-2 flex justify-center">
                    <QRCode
                      value={label}
                      size={64}
                      level="M"
                      className="print:!block"
                    />
                  </div>
                  <p className="font-mono text-xs font-bold text-zinc-800">
                    {label}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="shrink-0 border-t border-zinc-200 bg-zinc-50/50 px-6 py-4">
          <Button
            onClick={handleSaveAndPrint}
            disabled={saving}
            className="w-full rounded-full bg-blue-600 px-6 py-6 text-base font-semibold text-white hover:bg-blue-700"
          >
            {saving ? (
              "Salvataggio..."
            ) : printing ? (
              <span className="flex items-center gap-2">
                <span className="size-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                Stampa in corso...
              </span>
            ) : (
              "Salva e Stampa Etichette"
            )}
          </Button>
        </div>
      </div>

      {/* Print-only content: visible only when printing */}
      <div className="hidden print:block print:fixed print:inset-0 print:z-[100] print:bg-white">
        <div className="space-y-4 p-6">
          <h1 className="text-lg font-bold">Etichette Cassette - {caseId}</h1>
          <p className="text-sm">{patientName}</p>
          <div className="grid grid-cols-3 gap-4">
            {cassetteLabels.map((label) => (
              <div
                key={label}
                className="flex flex-col items-center rounded border border-zinc-400 p-4"
              >
                <QRCode value={label} size={80} level="M" />
                <p className="mt-2 font-mono text-sm font-bold">{label}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
