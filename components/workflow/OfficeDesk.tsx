"use client";

import { useEffect, useState } from "react";
import { dueTone } from "@/core/domain/foundation";

type View = "board" | "secretary" | "delivery" | "quality" | "prices" | "alerts";

export function OfficeDesk() {
  const [view, setView] = useState<View>("board");
  const [data, setData] = useState<unknown>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [caseId, setCaseId] = useState("");
  const [reason, setReason] = useState("");

  async function load(next = view) {
    const response = await fetch(`/api/foundation?view=${next}`);
    const body = await response.json();
    setData(body.data ?? null);
  }

  useEffect(() => {
    const timer = setInterval(() => load(), 2000);
    load();
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);

  async function act(body: Record<string, unknown>) {
    const response = await fetch("/api/foundation", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const payload = await response.json();
    setMessage(response.ok ? "Saved." : payload.error ?? "Could not save.");
    await load();
    return payload;
  }

  const tabs: [View, string][] = [
    ["board", "Ageing"],
    ["alerts", "Alerts"],
    ["secretary", "Typing"],
    ["delivery", "Delivery"],
    ["quality", "Quality"],
    ["prices", "Prices"],
  ];

  return (
    <div className="min-h-full bg-zinc-950 px-6 py-6 text-zinc-100">
      <header className="mb-6">
        <h1 className="text-2xl font-semibold">Lab office</h1>
        <p className="text-sm text-zinc-400">Assignment, ageing, typing, delivery and quality. No patient names in alerts.</p>
      </header>
      <div className="mb-4 flex flex-wrap gap-2">
        {tabs.map(([id, label]) => (
          <button
            key={id}
            onClick={() => setView(id)}
            className={`rounded-full px-4 py-2 text-sm ${view === id ? "bg-blue-600 text-white" : "bg-zinc-800 text-zinc-300"}`}
          >
            {label}
          </button>
        ))}
      </div>
      {message && <p className="mb-4 text-sm text-emerald-300">{message}</p>}
      {view === "board" && <Board data={data} caseId={caseId} setCaseId={setCaseId} act={act} />}
      {view === "alerts" && <Alerts data={data} />}
      {view === "secretary" && <Secretary data={data} act={act} />}
      {view === "delivery" && <Delivery data={data} caseId={caseId} setCaseId={setCaseId} act={act} />}
      {view === "quality" && (
        <Quality data={data} caseId={caseId} setCaseId={setCaseId} reason={reason} setReason={setReason} act={act} />
      )}
      {view === "prices" && <Prices data={data} act={act} />}
    </div>
  );
}

function Board({
  data,
  caseId,
  setCaseId,
  act,
}: {
  data: unknown;
  caseId: string;
  setCaseId: (value: string) => void;
  act: (body: Record<string, unknown>) => Promise<unknown>;
}) {
  const board = (data ?? {}) as {
    medians?: { station: string; medianMinutes: number | null; cases: number }[];
    ageing?: { id: string; status: string; dueAt: string | null; priority: string | null; complexity: number; ageHours: number | null }[];
    trend?: [string, { received: number; signed: number }][];
    load?: { id: string; name: string; openWeight: number; maxLoad: number; role: string }[];
    gaps?: { caseId: string; declared: number; embedded: number; cut: number }[];
  };
  const trend = board.trend ?? [];
  const max = Math.max(1, ...trend.map(([, value]) => Math.max(value.received, value.signed)));
  return (
    <div className="space-y-6">
      <section>
        <h2 className="mb-2 text-sm uppercase tracking-wider text-zinc-500">Received and signed</h2>
        <svg viewBox="0 0 300 80" className="h-24 w-full rounded-xl bg-zinc-900">
          {trend.map(([, value], index) => (
            <g key={index}>
              <rect x={index * 10} y={80 - (value.received / max) * 70} width="4" height={(value.received / max) * 70} fill="#60a5fa" />
              <rect x={index * 10 + 4} y={80 - (value.signed / max) * 70} width="4" height={(value.signed / max) * 70} fill="#34d399" />
            </g>
          ))}
        </svg>
        <p className="mt-1 text-xs text-zinc-500">Blue bars are cases received. Green bars are cases signed. The last 30 days show whether the queue grew.</p>
      </section>
      <section className="grid gap-3 md:grid-cols-3">
        {(board.medians ?? []).map((item) => (
          <article key={item.station} className="rounded-xl border border-zinc-800 p-4">
            <p className="text-xs text-zinc-500">{item.station}</p>
            <p className="text-xl">{item.medianMinutes == null ? "—" : `${Math.round(item.medianMinutes)} min`}</p>
          </article>
        ))}
        {(board.medians ?? []).length === 0 && <p className="text-sm text-zinc-500">No timed steps yet.</p>}
      </section>
      <section>
        <h2 className="mb-2 text-sm uppercase tracking-wider text-zinc-500">Weighted load</h2>
        <ul className="space-y-1 text-sm">
          {(board.load ?? []).map((person) => (
            <li key={person.id}>{person.name} · {person.role} · {person.openWeight}/{person.maxLoad}</li>
          ))}
        </ul>
      </section>
      <section className="flex flex-wrap items-end gap-2">
        <label className="text-sm">
          Case
          <input className="mt-1 block rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2" value={caseId} onChange={(event) => setCaseId(event.target.value)} />
        </label>
        <button
          className="rounded-full bg-zinc-800 px-4 py-2 text-sm"
          onClick={async () => {
            const payload = (await act({ action: "suggest", caseId })) as { reason?: string };
            if (payload.reason) window.alert(payload.reason);
          }}
        >
          Explain assignment
        </button>
        <button className="rounded-full bg-red-900 px-4 py-2 text-sm" onClick={() => act({ action: "cancel", caseId, reason: "Specimen not processed, recorded reason" })}>
          Cancel case
        </button>
      </section>
      <section>
        <h2 className="mb-2 text-sm uppercase tracking-wider text-zinc-500">Open cases by age</h2>
        <ul className="space-y-1 text-sm">
          {(board.ageing ?? []).slice(0, 12).map((row) => (
            <li key={row.id} className={row.dueAt && dueTone(row.dueAt, new Date()) !== "ok" ? "text-red-300" : ""}>
              {row.id} · {row.status} · complexity {row.complexity} · {row.priority}
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2 className="mb-2 text-sm uppercase tracking-wider text-zinc-500">Cassettes not reconciled</h2>
        <ul className="space-y-1 text-sm">
          {(board.gaps ?? []).filter((row) => row.declared !== row.embedded).map((row) => (
            <li key={row.caseId}>{row.caseId}: declared {row.declared}, embedded {row.embedded}, slides {row.cut}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function Alerts({ data }: { data: unknown }) {
  const rows = Array.isArray(data) ? data as { id: string; text: string; created_at: string }[] : [];
  return (
    <ul className="space-y-2">
      {rows.map((row) => (
        <li key={row.id} className="rounded-xl border border-zinc-800 px-4 py-3 text-sm">{row.text}</li>
      ))}
      {rows.length === 0 && <li className="text-sm text-zinc-500">No alerts.</li>}
    </ul>
  );
}

function Secretary({ data, act }: { data: unknown; act: (body: Record<string, unknown>) => Promise<unknown> }) {
  const rows = Array.isArray(data) ? data as { id: string; case_id: string; status: string; draft_text?: string }[] : [];
  return (
    <ul className="space-y-3">
      {rows.map((row) => (
        <li key={row.id} className="rounded-xl border border-zinc-800 p-4 text-sm">
          <p className="font-mono">{row.case_id} · {row.status}</p>
          <p className="mt-2 text-zinc-300">{row.draft_text || "No draft text."}</p>
          {row.status === "dictated" && (
            <button className="mt-3 rounded-full bg-blue-600 px-4 py-2" onClick={() => act({ action: "typeReport", caseId: row.case_id, text: row.draft_text ?? "" })}>
              Mark typed
            </button>
          )}
        </li>
      ))}
      {rows.length === 0 && <li className="text-sm text-zinc-500">The typing queue is empty.</li>}
    </ul>
  );
}

function Delivery({
  data,
  caseId,
  setCaseId,
  act,
}: {
  data: unknown;
  caseId: string;
  setCaseId: (value: string) => void;
  act: (body: Record<string, unknown>) => Promise<{ link?: string }>;
}) {
  const rows = Array.isArray(data) ? data as { id: string; case_id: string; recipient: string; sent_at: string; received_at: string | null }[] : [];
  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <input className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2" value={caseId} onChange={(event) => setCaseId(event.target.value)} placeholder="Case id" />
        <button
          className="rounded-full bg-blue-600 px-4 py-2 text-sm"
          onClick={async () => {
            const payload = await act({ action: "deliver", caseId, channel: "secure_link", recipient: "Referring clinician" });
            if (payload.link) window.prompt("Secure link, shown once", payload.link);
          }}
        >
          Send secure link
        </button>
      </div>
      <ul className="space-y-2 text-sm">
        {rows.map((row) => (
          <li key={row.id}>
            {row.case_id} → {row.recipient} · sent {row.sent_at} · {row.received_at ? `received ${row.received_at}` : "not confirmed"}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Quality({
  data,
  caseId,
  setCaseId,
  reason,
  setReason,
  act,
}: {
  data: unknown;
  caseId: string;
  setCaseId: (value: string) => void;
  reason: string;
  setReason: (value: string) => void;
  act: (body: Record<string, unknown>) => Promise<unknown>;
}) {
  const [openedAt] = useState(() => Date.now());
  const rows = (Array.isArray(data) ? data as { id: string; case_id: string; reason: string; sender: string | null; at: string }[] : [])
    .filter((row) => openedAt - new Date(row.at).getTime() <= 31 * 24 * 60 * 60 * 1000)
    .filter((row) => !reason || row.reason === reason);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <input className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2" value={caseId} onChange={(event) => setCaseId(event.target.value)} placeholder="Case id" />
        <select className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2" value={reason} onChange={(event) => setReason(event.target.value)}>
          <option value="">Reason</option>
          <option value="unlabelled">Unlabelled</option>
          <option value="mismatch">Identity mismatch</option>
          <option value="damaged">Damaged</option>
          <option value="incomplete request">Incomplete request</option>
        </select>
        <button className="rounded-full bg-amber-700 px-4 py-2 text-sm" onClick={() => act({ action: "nonconformity", caseId, reason, sender: "Referring practice" })}>
          Record
        </button>
      </div>
      <ul className="space-y-1 text-sm">
        {rows.map((row) => (
          <li key={row.id}>{row.at.slice(0, 10)} · {row.reason} · {row.case_id} · {row.sender ?? "—"}</li>
        ))}
      </ul>
    </div>
  );
}

function Prices({ data, act }: { data: unknown; act: (body: Record<string, unknown>) => Promise<unknown> }) {
  const rows = Array.isArray(data) ? data as { code: string; label: string; price: number }[] : [];
  const [code, setCode] = useState("IHC");
  const [price, setPrice] = useState("85");
  return (
    <div className="space-y-4">
      <p className="text-sm text-zinc-400">The next new invoice uses the new price. An invoice already prepared keeps its lines.</p>
      <ul className="space-y-1 text-sm">
        {rows.map((row) => (
          <li key={row.code}>{row.code}: {row.label} · €{row.price}</li>
        ))}
      </ul>
      <div className="flex gap-2">
        <input className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2" value={code} onChange={(event) => setCode(event.target.value)} />
        <input className="w-24 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2" value={price} onChange={(event) => setPrice(event.target.value)} />
        <button className="rounded-full bg-blue-600 px-4 py-2 text-sm" onClick={() => act({ action: "setPrice", code, price: Number(price) })}>
          Update price
        </button>
      </div>
    </div>
  );
}
