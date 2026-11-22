import { describe, expect, it } from "vitest";
import { applyLocalOp, emptyLocalDatabase, type LocalOp } from "@/lib/local-db/engine";

function op(partial: Partial<LocalOp> & Pick<LocalOp, "table" | "action">): LocalOp {
  return {
    payload: undefined,
    filters: [],
    columns: "*",
    orders: [],
    limit: null,
    mode: "many",
    onConflict: null,
    ...partial,
  };
}

describe("local database", () => {
  it("nests specimens, blocks and slides and filters the case list", () => {
    const db = emptyLocalDatabase();
    applyLocalOp(db, op({
      table: "cases",
      action: "upsert",
      onConflict: "id",
      payload: [{ id: "DEMO-1", patient_name: "Giulia Marchetti", status: "reported", created_at: "2026-11-17T10:00:00.000Z" }],
    }));
    const specimen = applyLocalOp(db, op({
      table: "specimens",
      action: "insert",
      columns: "id, case_id, label",
      payload: [{ case_id: "DEMO-1", label: "A" }],
    }));
    const specimenId = (specimen.data as { id: string }[])[0].id;
    const block = applyLocalOp(db, op({
      table: "blocks",
      action: "insert",
      columns: "id, specimen_id, label",
      mode: "single",
      payload: [{ specimen_id: specimenId, label: "A1" }],
    }));
    applyLocalOp(db, op({
      table: "slides",
      action: "insert",
      payload: [{ block_id: (block.data as { id: string }).id, stain_type: "HE", status: "ready" }],
    }));

    const listed = applyLocalOp(db, op({
      table: "cases",
      action: "select",
      columns: "id, specimens(label, blocks(label, slides(stain_type)))",
      filters: [{ op: "eq", column: "status", value: "reported" }],
    }));

    expect(listed.error).toBeNull();
    expect(listed.data).toEqual([
      { id: "DEMO-1", specimens: [{ label: "A", blocks: [{ label: "A1", slides: [{ stain_type: "HE" }] }] }] },
    ]);
  });

  it("searches by name and deletes a case with its children", () => {
    const db = emptyLocalDatabase();
    applyLocalOp(db, op({
      table: "cases",
      action: "insert",
      payload: [
        { id: "2026-0001", patient_name: "Lena Hoffmann" },
        { id: "2026-0002", patient_name: "Thomas Becker" },
      ],
    }));
    applyLocalOp(db, op({
      table: "specimens",
      action: "insert",
      payload: [{ id: "spec-1", case_id: "2026-0001", label: "A" }],
    }));
    const found = applyLocalOp(db, op({
      table: "cases",
      action: "select",
      columns: "id",
      filters: [{ op: "or", column: "", value: "patient_name.ilike.%hoff%" }],
      orders: [{ column: "id", ascending: false }],
    }));
    expect(found.data).toEqual([{ id: "2026-0001" }]);

    applyLocalOp(db, op({
      table: "cases",
      action: "delete",
      filters: [{ op: "eq", column: "id", value: "2026-0001" }],
    }));
    expect(db.cases.map((row) => row.id)).toEqual(["2026-0002"]);
    expect(db.specimens).toEqual([]);
    expect(db.pathologists).toHaveLength(3);
  });
});
