"use client";

import { useEffect, useState } from "react";
import { insertTextBlock } from "@/core/domain/foundation";

interface TextBlock {
  id: string;
  title: string;
  body: string;
  section: string;
}

export function TextBlockPicker({
  organ,
  section,
  value,
  onChange,
}: {
  organ?: string | null;
  section: "macro" | "diagnosis";
  value: string;
  onChange: (next: string) => void;
}) {
  const [blocks, setBlocks] = useState<TextBlock[]>([]);

  useEffect(() => {
    const organQuery = organ ? `&organ=${encodeURIComponent(organ)}` : "";
    fetch(`/api/foundation?view=blocks${organQuery}`)
      .then((response) => response.json())
      .then((body) => {
        const rows = Array.isArray(body.data) ? (body.data as TextBlock[]) : [];
        setBlocks(rows.filter((row) => row.section === section));
      })
      .catch(() => setBlocks([]));
  }, [organ, section]);

  if (blocks.length === 0) return null;

  return (
    <label className="inline-flex items-center gap-2 text-xs text-zinc-400">
      Template
      <select
        aria-label={`Insert ${section} template`}
        className="rounded-full border border-zinc-700 bg-zinc-900 px-2 py-1 text-zinc-200"
        value=""
        onChange={(event) => {
          const block = blocks.find((row) => row.id === event.target.value);
          if (block) onChange(insertTextBlock(value, block.body));
        }}
      >
        <option value="">Insert</option>
        {blocks.map((block) => (
          <option key={block.id} value={block.id}>
            {block.title}
          </option>
        ))}
      </select>
    </label>
  );
}
