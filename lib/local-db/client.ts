import type { LocalOp, LocalResult } from "@/lib/local-db/engine";

type Execute = (op: LocalOp) => Promise<LocalResult>;

class LocalQuery implements PromiseLike<LocalResult> {
  private op: LocalOp;

  constructor(
    private readonly execute: Execute,
    table: LocalOp["table"]
  ) {
    this.op = {
      table,
      action: "select",
      filters: [],
      columns: "*",
      orders: [],
      limit: null,
      mode: "many",
      onConflict: null,
    };
  }

  select(columns = "*") {
    this.op.columns = columns;
    return this;
  }

  insert(payload: unknown) {
    this.op.action = "insert";
    this.op.payload = Array.isArray(payload) ? payload : [payload];
    this.op.columns = "";
    return this;
  }

  upsert(payload: unknown, options?: { onConflict?: string }) {
    this.op.action = "upsert";
    this.op.payload = Array.isArray(payload) ? payload : [payload];
    this.op.onConflict = options?.onConflict ?? "id";
    this.op.columns = "";
    return this;
  }

  update(payload: unknown) {
    this.op.action = "update";
    this.op.payload = payload;
    this.op.columns = "";
    return this;
  }

  delete() {
    this.op.action = "delete";
    this.op.columns = "";
    return this;
  }

  eq(column: string, value: unknown) {
    this.op.filters.push({ op: "eq", column, value });
    return this;
  }

  in(column: string, value: unknown[]) {
    this.op.filters.push({ op: "in", column, value });
    return this;
  }

  filter(column: string, op: string, value: unknown) {
    this.op.filters.push({ op, column, value });
    return this;
  }

  or(value: string) {
    this.op.filters.push({ op: "or", column: "", value });
    return this;
  }

  order(column: string, options?: { ascending?: boolean }) {
    this.op.orders.push({ column, ascending: options?.ascending !== false });
    return this;
  }

  limit(count: number) {
    this.op.limit = count;
    return this;
  }

  single() {
    this.op.mode = "single";
    return this;
  }

  maybeSingle() {
    this.op.mode = "maybe";
    return this;
  }

  then<TResult1 = LocalResult, TResult2 = never>(
    onfulfilled?: ((value: LocalResult) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
  ) {
    return this.execute(this.op).then(onfulfilled, onrejected);
  }
}

async function postOp(op: LocalOp): Promise<LocalResult> {
  if (typeof window === "undefined") {
    const { openSession } = await import("@/core/auth/session");
    const { isRole } = await import("@/core/domain/foundation");
    const { runLocalOp } = await import("@/lib/local-db/store");
    const { storeFailure } = await import("@/lib/data-mode");
    delete op.actor;
    try {
      const { cookies } = await import("next/headers");
      const token = (await cookies()).get("lean_session")?.value ?? null;
      const session = await openSession(token);
      if (session && isRole(session.role)) {
        op.actor = { id: session.id, role: session.role, name: session.name };
      }
    } catch {
      // Called outside a request.
    }
    try {
      return await runLocalOp(op);
    } catch (error) {
      return { data: null, error: { message: storeFailure(error), details: null, hint: null, code: null } };
    }
  }
  const response = await fetch("/api/local-db", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(op),
  });
  return response.json() as Promise<LocalResult>;
}

export function createLocalSupabase() {
  return {
    from(table: LocalOp["table"]) {
      return new LocalQuery(postOp, table);
    },
    storage: {
      from() {
        return {
          async upload(path: string, file: Blob, options?: { contentType?: string; signal?: AbortSignal }) {
            const body = new FormData();
            body.append("path", path);
            body.append("file", file, path.split("/").pop() || "upload");
            if (options?.contentType) body.append("contentType", options.contentType);
            const url =
              typeof window === "undefined"
                ? "http://127.0.0.1:3000/api/local-upload"
                : "/api/local-upload";
            const response = await fetch(url, { method: "POST", body, signal: options?.signal });
            const payload = (await response.json().catch(() => null)) as {
              data: { path: string } | null;
              error: { message: string } | null;
            } | null;
            if (!response.ok) {
              return { data: null, error: { message: payload?.error?.message || "The photo was not saved." } };
            }
            return payload ?? { data: null, error: { message: "The photo was not saved." } };
          },
          getPublicUrl(path: string) {
            return { data: { publicUrl: `/api/files?path=${encodeURIComponent(path)}` } };
          },
        };
      },
    },
  };
}
