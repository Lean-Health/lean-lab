"use client";

import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export function WorkflowLayoutClient({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const isDiagnosisView = pathname.startsWith("/diagnosis/");

  return (
    <div className="flex h-screen w-full flex-col">
      <main
        className={cn(
          "flex-1",
          isDiagnosisView ? "overflow-hidden" : "overflow-auto"
        )}
      >
        {children}
      </main>
    </div>
  );
}
