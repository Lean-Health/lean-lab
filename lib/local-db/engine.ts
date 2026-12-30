import { unprocessedReason } from "@/core/domain/grossing-finish";
import { hidesPatientIdentity, isRole, notificationText } from "@/core/domain/foundation";
import { guardCaseUpdate } from "@/lib/foundation/apply";

export type Row = Record<string, unknown>;

export interface LocalDatabase {
  cases: Row[];
  specimens: Row[];
  blocks: Row[];
  slides: Row[];
  pathologists: Row[];
  doctors: Row[];
  staff: Row[];
  patients: Row[];
  senders: Row[];
  orders: Row[];
  reports: Row[];
  case_events: Row[];
  attachments: Row[];
  notifications: Row[];
  price_items: Row[];
  invoice_snapshots: Row[];
  text_blocks: Row[];
  nonconformities: Row[];
  deliveries: Row[];
  scans: Row[];
  case_counters: Row[];
  lab_rules: Row[];
}

export interface LocalOp {
  table: keyof LocalDatabase;
  action: "select" | "insert" | "update" | "delete" | "upsert";
  payload?: unknown;
  filters: { op: string; column: string; value: unknown }[];
  columns: string;
  orders: { column: string; ascending: boolean }[];
  limit: number | null;
  mode: "many" | "single" | "maybe";
  onConflict: string | null;
  actor?: { id: string; role: string; name: string } | null;
}

export interface LocalResult {
  data: unknown;
  error: { message: string; details: string | null; hint: string | null; code: string | null } | null;
}

const CHILD: Record<string, { table: keyof LocalDatabase; foreignKey: string } | undefined> = {
  "cases.specimens": { table: "specimens", foreignKey: "case_id" },
  "specimens.blocks": { table: "blocks", foreignKey: "specimen_id" },
  "blocks.slides": { table: "slides", foreignKey: "block_id" },
};

export function emptyLocalDatabase(): LocalDatabase {
  const now = new Date().toISOString();
  const people = ["Dr. Ada Klein", "Dr. Jonas Meyer", "Dr. Sara Costa"];
  return {
    cases: [],
    specimens: [],
    blocks: [],
    slides: [],
    pathologists: people.map((name) => ({
      id: crypto.randomUUID(),
      name,
      is_active: true,
      created_at: now,
    })),
    doctors: people.map((name) => ({ id: crypto.randomUUID(), name })),
    staff: [],
    patients: [],
    senders: [],
    orders: [],
    reports: [],
    case_events: [],
    attachments: [],
    notifications: [],
    price_items: [],
    invoice_snapshots: [],
    text_blocks: [],
    nonconformities: [],
    deliveries: [],
    scans: [],
    case_counters: [],
    lab_rules: [],
  };
}

function like(value: unknown, pattern: string): boolean {
  const source = String(pattern)
    .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    .replace(/%/g, ".*")
    .replace(/_/g, ".");
  return new RegExp(`^${source}$`, "i").test(String(value ?? ""));
}

function matches(row: Row, filters: LocalOp["filters"]): boolean {
  return filters.every((filter) => {
    if (filter.op === "eq") return row[filter.column] === filter.value;
    if (filter.op === "in") {
      const values = Array.isArray(filter.value) ? filter.value : [];
      return values.includes(row[filter.column]);
    }
    if (filter.op === "like" || filter.op === "ilike") return like(row[filter.column], String(filter.value));
    if (filter.op === "or") {
      const parts = String(filter.value).split(",");
      return parts.some((part) => {
        const match = part.match(/^([a-zA-Z0-9_]+)\.(ilike|like)\.(.*)$/);
        if (!match) return false;
        return like(row[match[1]], match[3]);
      });
    }
    return false;
  });
}

interface Field {
  name: string;
  embed?: Field[];
}

function splitTop(input: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < input.length; i += 1) {
    const char = input[i];
    if (char === "(") depth += 1;
    if (char === ")") depth -= 1;
    if (char === "," && depth === 0) {
      parts.push(input.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(input.slice(start));
  return parts.map((part) => part.trim()).filter(Boolean);
}

function parseFields(input: string): Field[] {
  return splitTop(input).map((part) => {
    if (part === "*") return { name: "*" };
    const open = part.indexOf("(");
    if (open === -1) return { name: part };
    const name = part.slice(0, open).trim();
    const inner = part.slice(open + 1, part.lastIndexOf(")"));
    return { name, embed: parseFields(inner) };
  });
}

function shape(table: keyof LocalDatabase, row: Row, fields: Field[], db: LocalDatabase): Row {
  const star = fields.some((field) => field.name === "*" && !field.embed);
  const out: Row = star ? { ...row } : {};
  for (const field of fields) {
    if (field.name === "*" && !field.embed) continue;
    if (!field.embed) {
      out[field.name] = row[field.name] ?? null;
      continue;
    }
    const relation = CHILD[`${table}.${field.name}`];
    const children = relation
      ? db[relation.table].filter((child) => child[relation.foreignKey] === row.id)
      : [];
    out[field.name] = children.map((child) =>
      shape(relation?.table ?? table, child, field.embed ?? [], db)
    );
  }
  return out;
}

function withId(row: Row): Row {
  return {
    created_at: new Date().toISOString(),
    ...row,
    id: row.id ?? crypto.randomUUID(),
  };
}

function cascade(db: LocalDatabase, table: keyof LocalDatabase, ids: unknown[]) {
  const idSet = new Set(ids);
  if (table === "cases") {
    const specimenIds = db.specimens.filter((row) => idSet.has(row.case_id)).map((row) => row.id);
    db.specimens = db.specimens.filter((row) => !idSet.has(row.case_id));
    cascade(db, "specimens", specimenIds);
    const blockIds = db.blocks.filter((row) => idSet.has(row.case_id)).map((row) => row.id);
    db.blocks = db.blocks.filter((row) => !idSet.has(row.case_id));
    cascade(db, "blocks", blockIds);
  }
  if (table === "specimens") {
    const blockIds = db.blocks.filter((row) => idSet.has(row.specimen_id)).map((row) => row.id);
    db.blocks = db.blocks.filter((row) => !idSet.has(row.specimen_id));
    cascade(db, "blocks", blockIds);
  }
  if (table === "blocks") {
    db.slides = db.slides.filter((row) => !idSet.has(row.block_id));
  }
}

function finish(rows: Row[], op: LocalOp): LocalResult {
  if (op.mode === "single") {
    if (rows.length !== 1) {
      return {
        data: null,
        error: { message: "Expected one row", details: null, hint: null, code: "PGRST116" },
      };
    }
    return { data: rows[0], error: null };
  }
  if (op.mode === "maybe") {
    if (rows.length > 1) {
      return {
        data: null,
        error: { message: "Expected at most one row", details: null, hint: null, code: "PGRST116" },
      };
    }
    return { data: rows[0] ?? null, error: null };
  }
  return { data: rows, error: null };
}

export function applyLocalOp(db: LocalDatabase, op: LocalOp): LocalResult {
  const table = db[op.table];
  if (!table) {
    return { data: null, error: { message: "Unknown table", details: null, hint: null, code: null } };
  }

  if (op.action === "insert" || op.action === "upsert") {
    const incoming = (Array.isArray(op.payload) ? op.payload : []) as Row[];
    if (incoming.length === 0) return finish([], op);
    const written: Row[] = [];
    for (const row of incoming) {
      const key = op.onConflict ?? "id";
      const existing =
        op.action === "upsert" && row[key] != null
          ? table.find((item) => item[key] === row[key])
          : undefined;
      if (existing) {
        Object.assign(existing, row);
        written.push(existing);
      } else {
        const created = withId(row);
        table.push(created);
        written.push(created);
      }
    }
    if (op.columns === "") return { data: null, error: null };
    const fields = parseFields(op.columns || "*");
    return finish(written.map((row) => shape(op.table, row, fields, db)), op);
  }

  let rows = table.filter((row) => matches(row, op.filters));

  if (op.action === "update") {
    if (op.table === "case_events") {
      return { data: null, error: { message: "The audit trail cannot be changed.", details: null, hint: null, code: "42501" } };
    }
    const patch = (op.payload ?? {}) as Row;
    if (op.table === "reports" && rows.some((row) => row.status === "signed")) {
      return { data: null, error: { message: "A signed report cannot be changed. Add an addendum.", details: null, hint: null, code: "42501" } };
    }
    if (op.table === "cases") {
      for (const row of rows) {
        const actor = op.actor && isRole(op.actor.role)
          ? { id: op.actor.id, role: op.actor.role, name: op.actor.name }
          : null;
        const refused = guardCaseUpdate(row, patch, actor, db);
        if (refused) {
          return { data: null, error: { message: refused, details: null, hint: null, code: "42501" } };
        }
      }
    }
    if (op.table === "specimens" && "unprocessed_reason" in patch) {
      const reason = unprocessedReason(patch.unprocessed_reason);
      if (!reason) {
        return { data: null, error: { message: "A reason is required to mark a specimen not processed.", details: null, hint: null, code: "42501" } };
      }
      patch.unprocessed_reason = reason;
    }
    for (const row of rows) {
      const previous = row.status ? String(row.status) : null;
      Object.assign(row, patch);
      if (op.table === "specimens" && "unprocessed_reason" in patch) {
        db.case_events.push({
          id: crypto.randomUUID(),
          case_id: row.case_id,
          actor_id: op.actor?.id ?? null,
          actor_role: op.actor?.role ?? null,
          action: "unprocessed",
          from_status: null,
          to_status: null,
          reason: `Specimen ${String(row.label ?? "")}: ${String(patch.unprocessed_reason)}`,
          at: new Date().toISOString(),
        });
      }
      if (op.table === "cases" && patch.status && previous !== String(row.status)) {
        db.case_events.push({
          id: crypto.randomUUID(),
          case_id: row.id,
          actor_id: op.actor?.id ?? null,
          actor_role: op.actor?.role ?? null,
          action: "status",
          from_status: previous,
          to_status: row.status,
          reason: patch.cancel_reason ?? null,
          at: new Date().toISOString(),
        });
        if (row.status === "macro_done") {
          for (const specimen of db.specimens.filter((item) => item.case_id === row.id)) {
            const reason = unprocessedReason(specimen.unprocessed_reason);
            const hasBlock = db.blocks.some((block) => block.specimen_id === specimen.id);
            if (!reason || hasBlock) continue;
            const already = db.case_events.some(
              (event) =>
                event.case_id === row.id &&
                event.action === "unprocessed" &&
                String(event.reason ?? "").includes(reason)
            );
            if (already) continue;
            db.case_events.push({
              id: crypto.randomUUID(),
              case_id: row.id,
              actor_id: op.actor?.id ?? null,
              actor_role: op.actor?.role ?? null,
              action: "unprocessed",
              from_status: previous,
              to_status: row.status,
              reason: `Specimen ${String(specimen.label ?? "")}: ${reason}`,
              at: new Date().toISOString(),
            });
          }
        }
        if (row.status === "diagnosis_pending" && (row.priority === "urgent" || row.is_urgent)) {
          db.notifications.push({
            id: crypto.randomUUID(),
            audience: "coordinator",
            case_id: row.id,
            text: notificationText("urgent_ready", String(row.id)),
            read: false,
            created_at: new Date().toISOString(),
          });
        }
      }
    }
    return { data: null, error: null };
  }

  if (op.action === "delete") {
    if (op.table === "case_events") {
      return { data: null, error: { message: "The audit trail cannot be deleted.", details: null, hint: null, code: "42501" } };
    }
    if (op.table === "reports" && rows.some((row) => row.status === "signed")) {
      return { data: null, error: { message: "A signed report cannot be deleted.", details: null, hint: null, code: "42501" } };
    }
    const ids = rows.map((row) => row.id);
    db[op.table] = table.filter((row) => !rows.includes(row));
    cascade(db, op.table, ids);
    return { data: null, error: null };
  }

  if (op.orders.length > 0) {
    rows = [...rows].sort((a, b) => {
      for (const order of op.orders) {
        const left = String(a[order.column] ?? "");
        const right = String(b[order.column] ?? "");
        const compared = left.localeCompare(right);
        if (compared !== 0) return order.ascending ? compared : -compared;
      }
      return 0;
    });
  }
  if (op.limit != null) rows = rows.slice(0, op.limit);
  const fields = parseFields(op.columns || "*");
  const shaped = rows.map((row) => shape(op.table, row, fields, db));
  const role = op.actor && isRole(op.actor.role) ? op.actor.role : null;
  if (role && hidesPatientIdentity(role) && op.table === "cases") {
    for (const row of shaped) {
      row.patient_name = null;
      row.dob = null;
    }
  }
  if (op.table === "staff") {
    for (const row of shaped) {
      delete row.password_hash;
      delete row.totp_secret;
    }
  }
  return finish(shaped, op);
}
