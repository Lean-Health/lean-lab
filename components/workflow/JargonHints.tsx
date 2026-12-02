"use client";

import { useEffect, useState } from "react";
import { jargonHints, jargonWords } from "@/lib/jargon";

export function JargonHints({ text, onReplace }: { text: string; onReplace: (heard: string, term: string) => void }) {
  const [words, setWords] = useState<string[]>([]);
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    let ignore = false;
    fetch("/api/lab")
      .then((response) => response.json())
      .then((body) => {
        if (!ignore) setWords(jargonWords(typeof body?.jargon === "string" ? body.jargon : ""));
      })
      .catch(() => undefined);
    return () => {
      ignore = true;
    };
  }, []);

  const hints = jargonHints(text, words);
  if (hints.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-2 text-sm text-zinc-300">
      {hints.map((hint) =>
        open === hint.heard ? (
          <button
            key={hint.heard}
            type="button"
            onClick={() => {
              onReplace(hint.heard, hint.term);
              setOpen(null);
            }}
            className="rounded-full bg-white px-3 py-1 font-medium text-zinc-950"
          >
            {hint.term}
          </button>
        ) : (
          <button
            key={hint.heard}
            type="button"
            onClick={() => setOpen(hint.heard)}
            className="underline decoration-dotted underline-offset-4"
          >
            {hint.heard}
          </button>
        ),
      )}
    </div>
  );
}
