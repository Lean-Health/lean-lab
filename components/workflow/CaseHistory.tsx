"use client";

import { useEffect, useState } from "react";

export function CaseHistory({ caseId }: { caseId: string }) {
  const [rows, setRows] = useState<{ id: string; specimen: string | null; conclusion: string | null }[]>([]);

  useEffect(() => {
    fetch(`/api/foundation?view=history&caseId=${encodeURIComponent(caseId)}`)
      .then((response) => response.json())
      .then((body) => setRows(Array.isArray(body.data) ? body.data : []))
      .catch(() => setRows([]));
  }, [caseId]);

  if (rows.length === 0) return <p className="text-xs text-zinc-500">No earlier case for this patient.</p>;
  return (
    <ul className="text-xs text-zinc-400">
      {rows.map((row) => (
        <li key={row.id}>{row.id} · {row.specimen ?? "specimen"} · {row.conclusion ?? "not signed"}</li>
      ))}
    </ul>
  );
}
