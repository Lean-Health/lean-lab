"use client";

import { mockCases } from "@/lib/mock-data";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function MicroStationPage() {
  const blocksReadyForCutting = mockCases.flatMap((c) =>
    (c.specimens ?? []).flatMap((s) =>
      (s.blocks ?? []).filter((b) => b.status === "pending" || b.status === "ready_for_scan")
    )
  );

  return (
    <div className="flex flex-1 flex-col gap-6 p-6">
      <div>
        <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-50">
          Micro Station
        </h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Blocks ready for cutting (Tecnico Lab)
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Blocks Ready for Cutting</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2">
            {blocksReadyForCutting.map((b) => (
              <li
                key={b.id}
                className="flex items-center justify-between rounded-lg border p-3"
              >
                <span className="font-medium">{b.label}</span>
                <Badge variant="outline">{b.status}</Badge>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => alert("Slide labels printed (simulated)")}
                  >
                    Print Slide Labels
                  </Button>
                  <Button
                    size="sm"
                    onClick={() =>
                      alert(`Block ${b.label} confirmed cutting → Ready for Scan`)
                    }
                  >
                    Confirm Cutting
                  </Button>
                </div>
              </li>
            ))}
            {blocksReadyForCutting.length === 0 && (
              <p className="text-sm text-zinc-500">No blocks pending</p>
            )}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
