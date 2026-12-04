import { copyFile, mkdir, open, readFile, rm, writeFile } from "fs/promises";
import path from "path";
import { dataBackend } from "@/lib/data-mode";
import { ensureFoundation } from "@/lib/foundation/apply";
import { applyLocalOp, emptyLocalDatabase, type LocalDatabase, type LocalOp, type LocalResult } from "@/lib/local-db/engine";
import { mutatePostgres, runPostgresOp } from "@/lib/local-db/postgres";

const filePath = path.join(process.cwd(), "data", "local-db.json");

let queue: Promise<unknown> = Promise.resolve();

async function readDatabase(): Promise<LocalDatabase> {
  try {
    const text = await readFile(filePath, "utf8");
    const parsed = JSON.parse(text) as LocalDatabase;
    ensureFoundation(parsed);
    return parsed;
  } catch (error) {
    const missing = error instanceof Error && "code" in error && (error as { code?: string }).code === "ENOENT";
    if (!missing) throw error;
    const created = emptyLocalDatabase();
    ensureFoundation(created);
    await writeDatabase(created);
    return created;
  }
}

async function writeDatabase(db: LocalDatabase) {
  await mkdir(path.dirname(filePath), { recursive: true });
  const temp = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  await writeFile(temp, JSON.stringify(db));
  await copyFile(temp, filePath);
  await rm(temp, { force: true });
}

async function withLock<T>(fn: () => Promise<T>): Promise<T> {
  await mkdir(path.dirname(filePath), { recursive: true });
  const lock = `${filePath}.lock`;
  const started = Date.now();
  for (;;) {
    try {
      const handle = await open(lock, "wx");
      try {
        return await fn();
      } finally {
        await handle.close();
        await rm(lock, { force: true });
      }
    } catch (error) {
      const code = error instanceof Error && "code" in error ? (error as { code?: string }).code : "";
      if (code !== "EEXIST") throw error;
      if (Date.now() - started > 15000) await rm(lock, { force: true });
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
  }
}

export function mutateLocal<T>(fn: (db: LocalDatabase) => T): Promise<T> {
  if (dataBackend() === "postgres") return mutatePostgres(fn);
  const job = queue.then(() => withLock(async () => {
    const db = await readDatabase();
    const result = fn(db);
    await writeDatabase(db);
    return result;
  }));
  queue = job.then(
    () => undefined,
    () => undefined
  );
  return job;
}

export function runLocalOp(op: LocalOp): Promise<LocalResult> {
  if (dataBackend() === "postgres") return runPostgresOp(op);
  const job = queue.then(() => withLock(async () => {
    const db = await readDatabase();
    const result = applyLocalOp(db, op);
    await writeDatabase(db);
    return result;
  }));
  queue = job.then(
    () => undefined,
    () => undefined
  );
  return job;
}
