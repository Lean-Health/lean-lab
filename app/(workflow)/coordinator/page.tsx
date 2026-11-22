import { Suspense } from "react";
import { CoordinatorContent } from "./coordinator-content";

export const dynamic = "force-dynamic";

export default function CoordinatorPage() {
  return (
    <Suspense fallback={
      <div className="flex h-full items-center justify-center bg-zinc-950 text-zinc-500">
        Loading Operations Center...
      </div>
    }>
      <CoordinatorContent />
    </Suspense>
  );
}
