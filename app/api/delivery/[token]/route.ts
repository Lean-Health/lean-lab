import { createHash } from "crypto";
import { NextResponse } from "next/server";
import { mutateLocal } from "@/lib/local-db/store";

export async function GET(_request: Request, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  if (!/^[a-f0-9]{32}$/.test(token)) {
    return NextResponse.json({ error: "Unknown link." }, { status: 404 });
  }
  const hash = createHash("sha256").update(token).digest("hex");
  const found = await mutateLocal((db) => {
    const delivery = db.deliveries.find((row) => row.token_hash === hash);
    if (!delivery) return null;
    if (!delivery.received_at) delivery.received_at = new Date().toISOString();
    const sent = new Date(String(delivery.sent_at)).getTime();
    if (Number.isNaN(sent) || Date.now() - sent > 7 * 24 * 60 * 60 * 1000) return { expired: true };
    const report = [...db.reports].reverse().find((row) => row.case_id === delivery.case_id && row.status === "signed");
    const row = db.cases.find((item) => item.id === delivery.case_id);
    return {
      caseId: delivery.case_id,
      recipient: delivery.recipient,
      sentAt: delivery.sent_at,
      receivedAt: delivery.received_at,
      diagnosis: report?.diagnosis_text ?? report?.diagnosis ?? row?.diagnosis_text ?? "",
      signer: report?.signed_by ?? null,
      signedAt: report?.signed_at ?? null,
    };
  });
  if (!found) return NextResponse.json({ error: "Unknown link." }, { status: 404 });
  if ("expired" in found) return NextResponse.json({ error: "This link has expired." }, { status: 410 });
  return NextResponse.json(found);
}
