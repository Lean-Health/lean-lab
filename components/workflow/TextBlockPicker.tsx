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
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const organQuery = organ ? `&organ=${encodeURIComponent(organ)}` : "";
    fetch(`/api/foundation?view=blocks${organQuery}`)
      .then((response) => response.json())
      .then((body) => {
        const rows = Array.isArray(body.data) ? (body.data as TextBlock[]) : [];
        setBlocks(rows.filter((row) => row.section === section));
      })
      .catch(() => setBlocks([]));
  }, [organ, section, reloadKey]);

  const saveMine = async () => {
    const phrase = value.trim();
    if (!phrase) return;
    const response = await fetch("/api/foundation", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        action: "saveTextBlock",
        personal: true,
        organ: organ || "general",
        section,
        title: title.trim(),
        body: phrase,
      }),
    });
    if (!response.ok) {
      setNote("Could not save");
      return;
    }
    setTitle("");
    setNote("Saved for you");
    setReloadKey((current) => current + 1);
  };

  return (
    <div className="mb-2 text-xs text-zinc-400">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        className="rounded-full px-2 py-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
        aria-expanded={open}
      >
        {open ? "Hide phrases" : "Phrases"}
      </button>
      {open && <div className="mt-2 flex flex-wrap items-center gap-2">
      {blocks.length > 0 && (
        <label className="inline-flex items-center gap-2">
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
      )}
      {value.trim() && (
        <>
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Name this phrase"
            aria-label={`Name this ${section} phrase`}
            className="w-40 rounded-full border border-zinc-700 bg-zinc-900 px-3 py-1 text-zinc-200 placeholder:text-zinc-500"
          />
          <button
            type="button"
            onClick={() => void saveMine()}
            className="rounded-full border border-zinc-700 px-3 py-1 text-zinc-200 hover:bg-zinc-800"
          >
            Save for me
          </button>
        </>
      )}
      {note && <span className="text-zinc-500">{note}</span>}
      </div>}
    </div>
  );
}
