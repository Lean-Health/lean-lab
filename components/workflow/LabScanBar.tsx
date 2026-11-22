"use client";

import { useState } from "react";

function orderAge(iso: string): string {
  const days = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 86_400_000));
  return days === 1 ? "1 day" : `${days} days`;
}

export function LabScanBar() {
  const [code, setCode] = useState("");
  const [expected, setExpected] = useState("");
  const [step, setStep] = useState("ready");
  const [section, setSection] = useState("all");
  const [orders, setOrders] = useState<{ id: string; case_id: string; marker: string; status: string; section: string; requested_at?: string }[]>([]);
  const [message, setMessage] = useState<string | null>(null);

  async function refresh(next = section) {
    const response = await fetch(`/api/foundation?view=lab&section=${next}`);
    const body = await response.json();
    setOrders(Array.isArray(body.data) ? body.data : []);
  }

  async function scan(event: React.FormEvent) {
    event.preventDefault();
    const response = await fetch("/api/foundation", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "scan", code, expectedCaseId: expected || null, step }),
    });
    const body = await response.json();
    setMessage(response.ok ? `Accepted ${code}` : body.error);
    setCode("");
    await refresh();
  }

  return (
    <section className="mb-6 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4">
      <div className="mb-3 flex flex-wrap gap-2">
        {["all", "histology", "ihc", "molecular"].map((item) => (
          <button
            key={item}
            className={`rounded-full px-3 py-1 text-xs uppercase ${section === item ? "bg-blue-600" : "bg-zinc-800"}`}
            onClick={() => {
              setSection(item);
              void refresh(item);
            }}
          >
            {item}
          </button>
        ))}
      </div>
      <form onSubmit={scan} className="flex flex-wrap gap-2">
        <input
          autoFocus
          value={code}
          onChange={(event) => setCode(event.target.value)}
          placeholder="Scan case|block|slide"
          className="min-w-64 flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm"
        />
        <input
          value={expected}
          onChange={(event) => setExpected(event.target.value)}
          placeholder="Open case, for the mismatch check"
          className="min-w-48 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm"
        />
        <select value={step} onChange={(event) => setStep(event.target.value)} className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm">
          <option value="cut">Cut</option>
          <option value="stained">Stained</option>
          <option value="embedded">Embedded</option>
          <option value="ready">Out of processor</option>
        </select>
        <button className="rounded-full bg-blue-600 px-4 py-2 text-sm" type="submit">Scan</button>
      </form>
      {message && <p className="mt-2 text-sm text-amber-200">{message}</p>}
      <ul className="mt-3 space-y-1 text-sm text-zinc-300">
        {orders.slice(0, 8).map((order) => (
          <li key={order.id} className="flex items-center justify-between gap-3">
            <span>{order.case_id} · {order.section} · {order.marker} · {order.status}{order.requested_at ? ` · ${orderAge(order.requested_at)}` : ""}</span>
            {order.status === "requested" && (
              <button
                className="rounded-full bg-zinc-800 px-3 py-1 text-xs"
                onClick={async () => {
                  await fetch("/api/foundation", {
                    method: "POST",
                    headers: { "content-type": "application/json" },
                    body: JSON.stringify({ action: "acknowledgeOrder", orderId: order.id }),
                  });
                  await refresh();
                }}
              >
                Acknowledge
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
