export function foundationApiFor(mode: string | undefined): boolean {
  return mode === "local" || mode === "document";
}

export function usesFoundationApi(): boolean {
  return foundationApiFor(process.env.NEXT_PUBLIC_DATA_STORE);
}

export function dataBackend(): "file" | "postgres" {
  if (process.env.DATA_BACKEND === "postgres" || process.env.NEXT_PUBLIC_DATA_STORE === "document") {
    return "postgres";
  }
  return "file";
}

export function storeFailure(error: unknown): string {
  const message = error instanceof Error ? error.message : "";
  const redacted = message.replace(/postgres(?:\.[^:]*)?:[^@\s]+@/gi, "postgres:***@");
  console.error("case store", redacted.slice(0, 300) || "failed");
  if (message === "The cloud case store is not configured." || message === "The case store was busy. Try again.") {
    return message;
  }
  return "The case store failed.";
}
