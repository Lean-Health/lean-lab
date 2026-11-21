"use client";

import { usePathname } from "next/navigation";
import { AiGate } from "@/components/workflow/AiGate";
import { cn } from "@/lib/utils";

export function WorkflowLayoutClient({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const isDiagnosisView = pathname.startsWith("/diagnosis/");

  return (
    <div className="flex h-full min-h-0 w-full flex-col">
      <main
        className={cn(
          "min-h-0 flex-1",
          isDiagnosisView ? "overflow-hidden" : "overflow-auto"
        )}
      >
        {children}
      </main>
      <AiGate />
    </div>
  );
}
