"use client";

import { useState } from "react";
import { Mic, MicOff } from "lucide-react";

import { mockCases } from "@/lib/mock-data";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export default function MacroStationPage() {
  const [macroDesc, setMacroDesc] = useState("");
  const [blockCount, setBlockCount] = useState(1);
  const [listening, setListening] = useState(false);

  const casesForMacro = mockCases.filter(
    (c) => c.status === "registered" || c.status === "macro_done"
  );

  const handleVoiceInput = () => {
    if (typeof window !== "undefined" && "webkitSpeechRecognition" in window) {
      const SR = (window as unknown as { webkitSpeechRecognition: new () => unknown }).webkitSpeechRecognition;
      const recognition = new SR() as {
        lang: string;
        continuous: boolean;
        interimResults: boolean;
        onresult: ((e: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
        onend: (() => void) | null;
        start: () => void;
      };
      recognition.lang = "it-IT";
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.onresult = (e) => {
        const transcript = Array.from(e.results as ArrayLike<{ 0: { transcript: string } }>)
          .map((r) => r[0].transcript)
          .join("");
        setMacroDesc((prev) => prev + transcript);
      };
      recognition.start();
      setListening(true);
      recognition.onend = () => setListening(false);
    } else {
      setMacroDesc(
        (prev) =>
          prev +
          " [Simulated voice: Fragment of gastric mucosa, tan-pink, 2.1 cm. Multiple small polyps.] "
      );
    }
  };

  return (
    <div className="flex flex-1 flex-col gap-6 p-6">
      <div>
        <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-50">
          Macro Station
        </h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Dictate macro descriptions and generate blocks (Medico/Tecnico)
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Cases Ready for Macro</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {casesForMacro.map((c) => (
                <li
                  key={c.id}
                  className="flex items-center justify-between rounded-lg border p-3"
                >
                  <span className="font-medium">{c.id}</span>
                  <Badge variant="outline">{c.status}</Badge>
                </li>
              ))}
              {casesForMacro.length === 0 && (
                <p className="text-sm text-zinc-500">No cases pending</p>
              )}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Macro Description & Blocks</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Macro Description</Label>
              <div className="flex gap-2">
                <Textarea
                  placeholder="Dictate or type macro findings..."
                  value={macroDesc}
                  onChange={(e) => setMacroDesc(e.target.value)}
                  rows={4}
                />
                <Button
                  variant={listening ? "default" : "outline"}
                  size="icon"
                  onClick={handleVoiceInput}
                  title="Voice input"
                >
                  {listening ? (
                    <MicOff className="size-4" />
                  ) : (
                    <Mic className="size-4" />
                  )}
                </Button>
              </div>
            </div>
            <div className="space-y-2">
              <Label>How many blocks?</Label>
              <Input
                type="number"
                min={1}
                value={blockCount}
                onChange={(e) => setBlockCount(parseInt(e.target.value, 10) || 1)}
              />
            </div>
            <Button
              onClick={() =>
                alert(
                  `Generated blocks: A1, A2, ... A${blockCount} (simulated)`
                )
              }
            >
              Generate Blocks
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
