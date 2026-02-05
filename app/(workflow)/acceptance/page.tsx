"use client";

import { useState } from "react";
import { QrCode, Plus, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function AcceptanceStationPage() {
  const [patientName, setPatientName] = useState("");
  const [origin, setOrigin] = useState("");
  const [specimens, setSpecimens] = useState([{ id: 1, label: "" }]);
  const [printed, setPrinted] = useState(false);

  const addSpecimen = () => {
    setSpecimens((s) => [...s, { id: Math.max(...s.map((x) => x.id), 0) + 1, label: "" }]);
  };

  const removeSpecimen = (id: number) => {
    if (specimens.length > 1) {
      setSpecimens((s) => s.filter((x) => x.id !== id));
    }
  };

  const updateSpecimen = (id: number, label: string) => {
    setSpecimens((s) => s.map((x) => (x.id === id ? { ...x, label } : x)));
  };

  const handlePrintBarcodes = () => {
    setPrinted(true);
    alert("Barcodes printed (simulated). QR codes generated for jars.");
  };

  return (
    <div className="flex flex-1 flex-col gap-6 p-6">
      <div>
        <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-50">
          Acceptance Station
        </h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Register new cases and add specimens (Tecnico Accettazione)
        </p>
      </div>

      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle>New Case</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Patient Name</Label>
            <Input
              placeholder="e.g. Rossi Mario"
              value={patientName}
              onChange={(e) => setPatientName(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label>Origin</Label>
            <Input
              placeholder="e.g. Ospedale San Giovanni"
              value={origin}
              onChange={(e) => setOrigin(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Specimens (Jars)</Label>
              <Button variant="outline" size="sm" onClick={addSpecimen}>
                <Plus className="mr-1 size-3" />
                Add
              </Button>
            </div>
            {specimens.map((s) => (
              <div key={s.id} className="flex gap-2">
                <Input
                  placeholder="Label (e.g. A, B)"
                  value={s.label}
                  onChange={(e) => updateSpecimen(s.id, e.target.value)}
                />
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => removeSpecimen(s.id)}
                  disabled={specimens.length === 1}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            ))}
          </div>

          <Button onClick={handlePrintBarcodes} className="w-full">
            <QrCode className="mr-2 size-4" />
            Print Barcodes
          </Button>
          {printed && (
            <p className="text-sm text-zinc-500">
              ✓ Barcodes generated (simulated). Case would be saved to DB.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
