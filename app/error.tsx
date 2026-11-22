"use client";

import { useEffect } from "react";

export default function AppError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    void fetch("/api/errors", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ message: error.message, path: window.location.pathname }),
    });
  }, [error]);

  return (
    <main className="p-8 text-zinc-100">
      <h1 className="text-xl">This screen failed</h1>
      <p className="mt-2 text-sm text-zinc-400">The error was logged without patient details.</p>
    </main>
  );
}
