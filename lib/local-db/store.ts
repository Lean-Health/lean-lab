import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";
import { ensureFoundation } from "@/lib/foundation/apply";
import { applyLocalOp, emptyLocalDatabase, type LocalDatabase, type LocalOp, type LocalResult } from "@/lib/local-db/engine";

const filePath = path.join(process.cwd(), "data", "local-db.json");

let queue: Promise<unknown> = Promise.resolve();

async function readDatabase(): Promise<LocalDatabase> {
  try {
    const text = await readFile(filePath, "utf8");
    const parsed = JSON.parse(text) as LocalDatabase;
    ensureFoundation(parsed);
    return parsed;
  } catch {
    const created = emptyLocalDatabase();
    ensureFoundation(created);
    await writeDatabase(created);
    return created;
  }
}

async function writeDatabase(db: LocalDatabase) {
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, JSON.stringify(db, null, 2));
}

export function mutateLocal<T>(fn: (db: LocalDatabase) => T): Promise<T> {
  const job = queue.then(async () => {
    const db = await readDatabase();
    const result = fn(db);
    await writeDatabase(db);
    return result;
  });
  queue = job.then(
    () => undefined,
    () => undefined
  );
  return job;
}

export function runLocalOp(op: LocalOp): Promise<LocalResult> {
  const job = queue.then(async () => {
    const db = await readDatabase();
    const result = applyLocalOp(db, op);
    await writeDatabase(db);
    return result;
  });
  queue = job.then(
    () => undefined,
    () => undefined
  );
  return job;
}
