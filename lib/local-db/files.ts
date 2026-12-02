import { rm } from "fs/promises";
import path from "path";
import { dataBackend } from "@/lib/data-mode";
import { deleteCloudFile } from "@/lib/local-db/postgres";

export function safeUploadPath(raw: string): string | null {
  const safe = raw.replace(/\\/g, "/").replace(/^\/+/, "");
  if (!safe || safe.includes("..") || !/^[A-Za-z0-9][A-Za-z0-9._/-]{0,240}$/.test(safe)) return null;
  return safe;
}

export async function forgetStoredFile(raw: string): Promise<void> {
  const safe = safeUploadPath(raw);
  if (!safe) return;
  if (dataBackend() === "postgres") {
    await deleteCloudFile(safe);
    return;
  }
  const root = path.join(process.cwd(), "data", "private-uploads");
  const full = path.join(root, safe);
  if (full !== root && !full.startsWith(root + path.sep)) return;
  await rm(full, { force: true });
}
