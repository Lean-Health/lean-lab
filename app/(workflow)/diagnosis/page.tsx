import Link from "next/link";
import { getCaseById } from "@/lib/mock-data";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function DiagnosisIndexPage() {
  const cases = ["2026-0001", "2026-0002", "2026-0003"]
    .map((id) => getCaseById(id))
    .filter(Boolean);

  return (
    <div className="flex flex-1 flex-col gap-4 p-4">
      <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-50">
        Diagnostic Workstation
      </h1>
      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        Select a case to open the diagnostic view.
      </p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cases.map((c) => (
          <Card key={c!.id}>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center justify-between text-base">
                {c!.id}
                <Badge variant="outline">{c!.status}</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                {c!.patient_name}
              </p>
              <Button asChild size="sm" className="mt-3">
                <Link href={`/diagnosis/${c!.id}`}>Open</Link>
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
