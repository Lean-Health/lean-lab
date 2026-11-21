"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";

const ACCOUNTS = [
  ["ada.klein@lab.local", "Pathologist, authenticator"],
  ["lea.novak@lab.local", "Resident, authenticator"],
  ["tech.lab@lab.local", "Technician"],
  ["nora.secretary@lab.local", "Secretary"],
  ["sam.coord@lab.local", "Coordinator"],
  ["admin.lab@lab.local", "Admin, authenticator"],
];

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("ada.klein@lab.local");
  const [password, setPassword] = useState("Lean-lab-demo");
  const [code, setCode] = useState("");
  const [demoCode, setDemoCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const response = await fetch("/api/session", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, password, code: code || undefined }),
    });
    const body = await response.json();
    setBusy(false);
    if (body.needsTotp) {
      setDemoCode(body.demoCode ?? null);
      setError("Enter the 6-digit code.");
      return;
    }
    if (!response.ok) {
      setError(body.error ?? "Sign-in failed.");
      return;
    }
    router.push(params.get("next") || "/");
    router.refresh();
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-950 px-4 text-zinc-100">
      <form onSubmit={submit} className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900 p-8">
        <p className="text-xs uppercase tracking-wider text-zinc-500">Synthetic laboratory</p>
        <h1 className="mt-2 text-2xl font-semibold">Sign in</h1>
        <p className="mt-2 text-sm text-zinc-400">
          These accounts are for the local demonstration. They are not for patient data.
          Password for every account: Lean-lab-demo.
        </p>
        <label className="mt-6 block text-sm text-zinc-300">
          Email
          <input
            className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="username"
          />
        </label>
        <label className="mt-3 block text-sm text-zinc-300">
          Password
          <input
            type="password"
            className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
          />
        </label>
        <label className="mt-3 block text-sm text-zinc-300">
          Authenticator code
          <input
            inputMode="numeric"
            className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            placeholder="Only for pathologists and admin"
          />
        </label>
        {demoCode && (
          <p className="mt-3 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm text-amber-100">
            Synthetic authenticator: {demoCode}. A real lab would show this only on the phone.
          </p>
        )}
        {error && <p className="mt-3 text-sm text-red-300">{error}</p>}
        <button
          type="submit"
          disabled={busy}
          className="mt-6 w-full rounded-full bg-blue-600 py-3 font-medium text-white hover:bg-blue-500 disabled:opacity-60"
        >
          {busy ? "Checking…" : "Continue"}
        </button>
        <ul className="mt-6 space-y-1 text-xs text-zinc-500">
          {ACCOUNTS.map(([mail, role]) => (
            <li key={mail}>
              <button type="button" className="hover:text-zinc-200" onClick={() => setEmail(mail)}>
                {mail}
              </button>
              {" — "}
              {role}
            </li>
          ))}
        </ul>
      </form>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
