"use client";

import { useEffect } from "react";

export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    void fetch("/api/errors", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ message: error.message, path: "global" }),
    });
  }, [error]);

  return (
    <html>
      <body style={{ background: "#09090b", color: "#fafafa", fontFamily: "sans-serif", padding: 32 }}>
        <h1>Something went wrong</h1>
        <p>The team log received the error. No case details were included.</p>
      </body>
    </html>
  );
}
