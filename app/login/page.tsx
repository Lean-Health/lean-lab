"use client";

import { Suspense, useEffect, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";

const ACCOUNTS = [
  ["ada.klein@lab.local", "Pathologist"],
  ["lea.novak@lab.local", "Resident"],
  ["tech.lab@lab.local", "Technician"],
  ["nora.secretary@lab.local", "Secretary"],
  ["sam.coord@lab.local", "Coordinator"],
  ["admin.lab@lab.local", "Administrator"],
];

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [labName, setLabName] = useState("Lean Lab");
  const [logo, setLogo] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [needsCode, setNeedsCode] = useState(false);
  const [demoCode, setDemoCode] = useState<string | null>(null);
  const [showDemo, setShowDemo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let ignore = false;
    fetch("/api/lab")
      .then((response) => response.json())
      .then((body) => {
        if (ignore) return;
        if (typeof body.name === "string" && body.name) setLabName(body.name);
        if (typeof body.logo === "string") setLogo(body.logo);
      })
      .catch(() => undefined);
    return () => {
      ignore = true;
    };
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/session", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password, code: code || undefined }),
        signal: AbortSignal.timeout(25_000),
      });
      const body = await response.json();
      if (body.needsTotp) {
        setNeedsCode(true);
        setDemoCode(body.demoCode ?? null);
        setError("Enter the 6-digit code from the authenticator.");
        return;
      }
      if (!response.ok) {
        setError(body.error ?? "Sign-in failed.");
        return;
      }
      router.push(params.get("next") || "/");
      router.refresh();
    } catch {
      setError("The laboratory did not answer. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex h-full items-center justify-center overflow-y-auto bg-[#101513] px-6 py-12 text-zinc-100">
      <div className="w-full max-w-[420px]">
        <div className="mb-8 flex flex-col items-center text-center">
          {logo ? (
            // The laboratory uploads this mark itself. It is not a remote image.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logo} alt="" className="h-16 w-16 rounded-2xl object-cover" />
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white text-lg font-semibold tracking-tight text-[#101513]">
              {labName.slice(0, 2).toUpperCase()}
            </div>
          )}
          <h1 className="mt-5 text-2xl font-semibold tracking-tight">{labName}</h1>
          <p className="mt-1 text-sm text-zinc-400">Sign in to the laboratory</p>
        </div>
        <form onSubmit={submit} className="rounded-3xl border border-white/10 bg-white/[0.04] p-6 shadow-2xl shadow-black/30">
          <label className="block text-sm text-zinc-300">
            Email
            <input
              className="mt-1.5 w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2.5 text-zinc-50 outline-none focus:border-white/30"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="username"
              required
            />
          </label>
          <label className="mt-4 block text-sm text-zinc-300">
            Password
            <input
              type="password"
              className="mt-1.5 w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2.5 text-zinc-50 outline-none focus:border-white/30"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              required
            />
          </label>
          {needsCode && (
            <label className="mt-4 block text-sm text-zinc-300">
              Authenticator code
              <input
                inputMode="numeric"
                className="mt-1.5 w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2.5 tracking-[0.3em] text-zinc-50 outline-none focus:border-white/30"
                value={code}
                onChange={(event) => setCode(event.target.value)}
                autoComplete="one-time-code"
              />
            </label>
          )}
          {demoCode && (
            <p className="mt-3 text-sm text-zinc-300">
              Demonstration code: {demoCode}
            </p>
          )}
          {error && <p className="mt-3 text-sm text-red-300">{error}</p>}
          <button
            type="submit"
            disabled={busy}
            className="mt-6 w-full rounded-xl bg-white py-3 text-sm font-semibold text-[#101513] hover:bg-zinc-200 disabled:opacity-60"
          >
            {busy ? "Checking…" : "Sign in"}
          </button>
        </form>
        <button
          type="button"
          className="mt-6 w-full text-center text-xs text-zinc-500 hover:text-zinc-300"
          onClick={() => setShowDemo((open) => !open)}
        >
          {showDemo ? "Hide demonstration accounts" : "Demonstration accounts"}
        </button>
        {showDemo && (
          <div className="mt-3 rounded-2xl border border-white/10 p-4 text-xs text-zinc-400">
            <p>Synthetic accounts only. They are not for patient records. Every demonstration password is Lean-lab-demo.</p>
            <ul className="mt-3 space-y-1">
              {ACCOUNTS.map(([mail, role]) => (
                <li key={mail}>
                  <button
                    type="button"
                    className="text-zinc-200 hover:underline"
                    onClick={() => {
                      setEmail(mail);
                      setPassword("Lean-lab-demo");
                    }}
                  >
                    {role}
                  </button>
                  <span className="text-zinc-500"> · {mail}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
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
