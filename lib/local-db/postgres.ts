import postgres, { type Sql } from "postgres";
import { ensureFoundation } from "@/lib/foundation/apply";
import { applyLocalOp, emptyLocalDatabase, type LocalDatabase, type LocalOp, type LocalResult } from "@/lib/local-db/engine";
import { boundQuery, QUERY_MS } from "@/lib/local-db/query-bound";

const DOCUMENT_ID = "main";
const ATTEMPTS = 5;

let client: Sql | null = null;
let queue: Promise<unknown> = Promise.resolve();

function database(): Sql {
  const url = process.env.SUPABASE_DB_URL?.trim();
  if (!url) throw new Error("The cloud case store is not configured.");
  if (!client) {
    client = postgres(url, {
      prepare: false,
      max: 1,
      idle_timeout: 5,
      max_lifetime: 60,
      connect_timeout: 10,
      ssl: "require",
      connection: {
        statement_timeout: QUERY_MS,
        lock_timeout: 4_000,
      },
    });
  }
  return client;
}

function dropClient(current: Sql) {
  if (client === current) client = null;
  current.end({ timeout: 1 }).catch(() => undefined);
}

function ask<T>(sql: Sql, query: Promise<T>): Promise<T> {
  return boundQuery(query, () => dropClient(sql));
}

function asDocument(value: unknown): LocalDatabase {
  if (!value || typeof value !== "object" || Array.isArray(value)) return emptyLocalDatabase();
  return value as LocalDatabase;
}

async function readRow(): Promise<{ body: LocalDatabase; updatedAt: string } | null> {
  const sql = database();
  const rows = await ask(sql, sql<{ body: unknown; updated_at: string }[]>`
    select body, updated_at::text as updated_at
    from public.app_document
    where id = ${DOCUMENT_ID}
  `);
  const row = rows[0];
  if (!row) return null;
  return { body: asDocument(row.body), updatedAt: row.updated_at };
}

async function insertDocument(db: LocalDatabase): Promise<boolean> {
  const sql = database();
  const rows = await ask(sql, sql<{ id: string }[]>`
    insert into public.app_document (id, body)
    values (${DOCUMENT_ID}, ${sql.json(db)})
    on conflict (id) do nothing
    returning id
  `);
  return rows.length === 1;
}

async function updateDocument(db: LocalDatabase, updatedAt: string): Promise<boolean> {
  const sql = database();
  const rows = await ask(sql, sql<{ updated_at: string }[]>`
    update public.app_document
    set body = ${sql.json(db)}, updated_at = now()
    where id = ${DOCUMENT_ID} and updated_at = ${updatedAt}::timestamptz
    returning updated_at::text as updated_at
  `);
  return rows.length === 1;
}

async function changeDocument<T>(fn: (db: LocalDatabase) => T): Promise<T> {
  for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
    const row = await readRow();
    if (!row) {
      const created = emptyLocalDatabase();
      ensureFoundation(created);
      const result = fn(created);
      if (await insertDocument(created)) return result;
      continue;
    }
    ensureFoundation(row.body);
    const result = fn(row.body);
    if (await updateDocument(row.body, row.updatedAt)) return result;
  }
  throw new Error("The case store was busy. Try again.");
}

function enqueue<T>(fn: () => Promise<T>): Promise<T> {
  const job = queue.then(fn);
  queue = job.then(
    () => undefined,
    () => undefined
  );
  return job;
}

export function mutatePostgres<T>(fn: (db: LocalDatabase) => T): Promise<T> {
  return enqueue(() => changeDocument(fn));
}

export function runPostgresOp(op: LocalOp): Promise<LocalResult> {
  return enqueue(() => changeDocument((db) => applyLocalOp(db, op)));
}

export async function saveCloudFile(path: string, bytes: Buffer, contentType: string): Promise<void> {
  const sql = database();
  await ask(sql, sql`
    insert into public.app_files (path, bytes, content_type)
    values (${path}, ${bytes}, ${contentType})
    on conflict (path) do update
      set bytes = excluded.bytes, content_type = excluded.content_type
  `);
}

export async function deleteCloudFile(path: string): Promise<void> {
  const sql = database();
  await ask(sql, sql`
    delete from public.app_files
    where path = ${path}
  `);
}

export async function readCloudFile(path: string): Promise<{ bytes: Uint8Array; contentType: string } | null> {
  const sql = database();
  const rows = await ask(sql, sql<{ bytes: Uint8Array; content_type: string }[]>`
    select bytes, content_type
    from public.app_files
    where path = ${path}
  `);
  const row = rows[0];
  if (!row) return null;
  return { bytes: row.bytes, contentType: row.content_type };
}
