"use client";

import { dueTone } from "@/core/domain/foundation";

export function DueMark({ dueAt }: { dueAt?: string | null }) {
  if (!dueAt) return null;
  const tone = dueTone(dueAt, new Date());
  if (tone === "ok") return null;
  return <span className="text-red-300">{tone === "late" ? "Late" : "Due soon"}</span>;
}
