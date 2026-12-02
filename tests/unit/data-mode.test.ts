import { readFileSync } from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import { dataBackend, foundationApiFor } from "@/lib/data-mode";
import { safeUploadPath } from "@/lib/local-db/files";

describe("document store mode", () => {
  it("keeps the foundation API for the local file and the cloud document", () => {
    expect(foundationApiFor("local")).toBe(true);
    expect(foundationApiFor("document")).toBe(true);
    expect(foundationApiFor(undefined)).toBe(false);
    expect(foundationApiFor("remote")).toBe(false);
  });

  it("uses Postgres when the deployment asks for the document", () => {
    const previous = process.env.NEXT_PUBLIC_DATA_STORE;
    const backend = process.env.DATA_BACKEND;
    delete process.env.DATA_BACKEND;
    try {
      process.env.NEXT_PUBLIC_DATA_STORE = "document";
      expect(dataBackend()).toBe("postgres");
      process.env.NEXT_PUBLIC_DATA_STORE = "local";
      expect(dataBackend()).toBe("file");
    } finally {
      if (previous === undefined) delete process.env.NEXT_PUBLIC_DATA_STORE;
      else process.env.NEXT_PUBLIC_DATA_STORE = previous;
      if (backend === undefined) delete process.env.DATA_BACKEND;
      else process.env.DATA_BACKEND = backend;
    }
  });

  it("accepts a case photo path and refuses a path that climbs out", () => {
    expect(safeUploadPath("2026-0099/1.jpg")).toBe("2026-0099/1.jpg");
    expect(safeUploadPath("/2026-0099/1.jpg")).toBe("2026-0099/1.jpg");
    expect(safeUploadPath("../secret.jpg")).toBeNull();
    expect(safeUploadPath("2026-0099/../../secret.jpg")).toBeNull();
  });

  it("keeps the cloud tables private in the migration", () => {
    const sql = readFileSync(
      path.join(process.cwd(), "supabase", "migrations", "20261122013000_app_document.sql"),
      "utf8"
    );
    expect(sql).toContain("enable row level security");
    expect(sql).toContain("revoke all on table public.app_document from public, anon, authenticated");
    expect(sql).toContain("revoke all on table public.app_files from public, anon, authenticated");
    expect(sql).not.toMatch(/password\s+'/i);
  });
});
