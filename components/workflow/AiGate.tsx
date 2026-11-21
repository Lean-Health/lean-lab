"use client";

import { useEffect, useState } from "react";
import { DEMO_AI_PASSWORD } from "@/core/ai/demo-gate";

type Pending = {
  resolve: (ok: boolean) => void;
};

let pendingAsk: ((next: Pending) => void) | null = null;

export function AiGate() {
  const [pending, setPending] = useState<Pending | null>(null);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    pendingAsk = (next) => setPending(next);
    return () => {
      pendingAsk = null;
    };
  }, []);

  const close = (ok: boolean) => {
    pending?.resolve(ok);
    setPending(null);
    setPassword("");
    setError("");
  };

  const submit = async () => {
    if (password.trim() !== DEMO_AI_PASSWORD) {
      setError("That password does not open AI.");
      return;
    }
    const response = await fetch("/api/ai-gate", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ password }),
    });
    if (!response.ok) {
      setError("That password does not open AI.");
      return;
    }
    close(true);
  };

  if (!pending) return null;

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/70 p-4">
      <form
        className="w-full max-w-sm rounded-2xl border border-zinc-700 bg-zinc-950 p-6 shadow-2xl"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <h2 className="text-lg font-semibold text-zinc-50">Open AI for this session</h2>
        <p className="mt-2 text-sm leading-relaxed text-zinc-400">
          The first model call needs the demo password. Later calls in this session stay open.
        </p>
        <label className="mt-4 block text-xs font-medium uppercase tracking-wider text-zinc-500" htmlFor="ai-demo-password">
          Password
        </label>
        <input
          id="ai-demo-password"
          type="password"
          autoFocus
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="mt-2 h-11 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-zinc-100 outline-none focus:border-blue-500"
        />
        {error && <p className="mt-2 text-sm text-red-300">{error}</p>}
        <div className="mt-5 flex gap-2">
          <button
            type="button"
            onClick={() => close(false)}
            className="flex-1 rounded-xl border border-zinc-700 px-4 py-2.5 text-sm text-zinc-300 hover:bg-zinc-900"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="flex-1 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-500"
          >
            Continue
          </button>
        </div>
      </form>
    </div>
  );
}

export async function ensureAiAccess(): Promise<void> {
  const status = await fetch("/api/ai-gate");
  const body = await status.json().catch(() => ({ unlocked: false }));
  if (body.unlocked) return;
  if (!pendingAsk) throw new Error("AI gate is not ready");
  const ok = await new Promise<boolean>((resolve) => pendingAsk?.({ resolve }));
  if (!ok) throw new Error("AI access was cancelled");
}
