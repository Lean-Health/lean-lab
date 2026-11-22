"use client";

import QRCode from "react-qr-code";
import type { CaseLabel } from "@/lib/case-labels";

const KIND: Record<CaseLabel["kind"], string> = {
  case: "Case",
  specimen: "Specimen",
  block: "Cassette",
  slide: "Slide",
};

export function CaseLabels({ labels }: { labels: CaseLabel[] }) {
  if (labels.length === 0) return null;
  return (
    <section className="space-y-2" aria-label="Labels on this case">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Labels on this case</h3>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {labels.map((item) => (
          <div
            key={`${item.kind}-${item.value}`}
            className="flex w-40 shrink-0 items-center gap-2 rounded-lg border border-zinc-200 bg-white p-2"
          >
            <QRCode value={item.value} size={44} level="M" />
            <div className="min-w-0">
              <p className="text-[10px] font-medium uppercase tracking-wide text-zinc-500">{KIND[item.kind]}</p>
              <p className="truncate font-mono text-[11px] font-semibold text-black" title={item.value}>
                {item.name}
              </p>
              <p className="truncate font-mono text-[10px] text-zinc-600" title={item.value}>
                {item.value}
              </p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
