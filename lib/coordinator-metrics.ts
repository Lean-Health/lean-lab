import { normalizeStatus } from "@/core/domain/case-lifecycle";

export interface MetricsCase {
  id: string;
  status: string;
  assigned_pathologist?: string | null;
  created_at?: string | null;
  is_urgent?: boolean | null;
}

export type Period = "today" | "this_week" | "this_month" | "last_month";

export interface Insight {
  tone: "warning" | "info" | "ok";
  text: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function periodRange(period: Period, now: Date): { start: Date; end: Date } {
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  switch (period) {
    case "today":
      return { start: startOfToday, end: now };
    case "this_week": {
      const daysSinceMonday = (startOfToday.getDay() + 6) % 7;
      return { start: new Date(startOfToday.getTime() - daysSinceMonday * DAY_MS), end: now };
    }
    case "this_month":
      return { start: new Date(now.getFullYear(), now.getMonth(), 1), end: now };
    case "last_month":
      return {
        start: new Date(now.getFullYear(), now.getMonth() - 1, 1),
        end: new Date(now.getFullYear(), now.getMonth(), 1),
      };
  }
}

export function isInPeriod(c: MetricsCase, period: Period, now: Date): boolean {
  if (!c.created_at) return false;
  const t = new Date(c.created_at).getTime();
  const { start, end } = periodRange(period, now);
  if (t < start.getTime()) return false;
  return period !== "last_month" || t < end.getTime();
}

export function isOpen(c: MetricsCase): boolean {
  return normalizeStatus(c.status) !== "reported";
}

export function daysSinceIntake(c: MetricsCase, now: Date): number | null {
  if (!c.created_at) return null;
  const t = new Date(c.created_at).getTime();
  if (isNaN(t)) return null;
  return Math.max(0, Math.floor((now.getTime() - t) / DAY_MS));
}

export function averageAgeOfOpenCases(cases: MetricsCase[], now: Date): number | null {
  const ages = cases
    .filter(isOpen)
    .map((c) => daysSinceIntake(c, now))
    .filter((d): d is number => d !== null);
  if (ages.length === 0) return null;
  return Math.round((ages.reduce((a, b) => a + b, 0) / ages.length) * 10) / 10;
}

export function queueCounts(cases: MetricsCase[]) {
  const count = (pred: (s: string) => boolean) =>
    cases.filter((c) => pred(normalizeStatus(c.status))).length;
  return [
    { name: "Macro Station", count: count((s) => s === "registered") },
    { name: "Histology Lab", count: count((s) => s === "macro_done" || s === "processing") },
    { name: "Pathologists", count: count((s) => s === "diagnosis_pending") },
  ];
}

export function bottleneck(cases: MetricsCase[]) {
  return queueCounts(cases).reduce((a, b) => (a.count >= b.count ? a : b));
}

export function openLoadByPathologist(cases: MetricsCase[], names: string[]) {
  return names.map((name) => ({
    name,
    count: cases.filter((c) => c.assigned_pathologist === name && isOpen(c)).length,
  }));
}

// Urgent first, then oldest, each to whoever has the fewest open cases.
export function planDistribution(
  unassigned: MetricsCase[],
  load: { name: string; count: number }[]
): Map<string, string> {
  const plan = new Map<string, string>();
  if (load.length === 0) return plan;
  const counts = load.map((p) => ({ ...p }));
  const ordered = [...unassigned].sort((a, b) => {
    if (!!a.is_urgent !== !!b.is_urgent) return a.is_urgent ? -1 : 1;
    return (a.created_at ?? "").localeCompare(b.created_at ?? "");
  });
  for (const c of ordered) {
    const target = counts.reduce((a, b) => (b.count < a.count ? b : a));
    plan.set(c.id, target.name);
    target.count += 1;
  }
  return plan;
}

export function buildInsights(
  cases: MetricsCase[],
  pathologistNames: string[],
  now: Date
): Insight[] {
  const insights: Insight[] = [];
  const load = openLoadByPathologist(cases, pathologistNames);

  const urgentWaiting = cases.filter(
    (c) =>
      normalizeStatus(c.status) === "diagnosis_pending" &&
      !c.assigned_pathologist &&
      c.is_urgent
  ).length;
  if (urgentWaiting > 0) {
    insights.push({
      tone: "warning",
      text: `${urgentWaiting} urgent case${urgentWaiting > 1 ? "s are" : " is"} ready for diagnosis with no pathologist assigned.`,
    });
  }

  if (load.length > 1) {
    const average = load.reduce((sum, p) => sum + p.count, 0) / load.length;
    const busiest = load.reduce((a, b) => (b.count > a.count ? b : a));
    const quietest = load.reduce((a, b) => (b.count < a.count ? b : a));
    if (busiest.count >= 3 && busiest.count >= average * 1.5) {
      insights.push({
        tone: "warning",
        text: `${busiest.name} has ${busiest.count} open cases. The team average is ${average.toFixed(1)}.`,
      });
    }
    const gap = busiest.count - quietest.count;
    if (gap >= 3) {
      const move = Math.floor(gap / 2);
      insights.push({
        tone: "info",
        text: `Moving ${move} case${move > 1 ? "s" : ""} from ${busiest.name} to ${quietest.name} would even out the load.`,
      });
    }
  }

  const backInLab = cases.filter((c) => normalizeStatus(c.status) === "processing").length;
  if (backInLab > 0) {
    insights.push({
      tone: "info",
      text: `${backInLab} case${backInLab > 1 ? "s are" : " is"} back in the lab for additional stains.`,
    });
  }

  const oldest = cases
    .filter(isOpen)
    .map((c) => ({ id: c.id, days: daysSinceIntake(c, now) ?? 0 }))
    .reduce<{ id: string; days: number } | null>(
      (a, b) => (a === null || b.days > a.days ? b : a),
      null
    );
  if (oldest && oldest.days >= 7) {
    insights.push({
      tone: "warning",
      text: `${oldest.id} has been open for ${oldest.days} days.`,
    });
  }

  const largest = bottleneck(cases);
  if (largest.count > 0) {
    insights.push({
      tone: "info",
      text: `Largest queue: ${largest.name}, ${largest.count} case${largest.count > 1 ? "s" : ""} waiting.`,
    });
  }

  if (insights.length === 0) {
    insights.push({ tone: "ok", text: "Queues are balanced. Nothing to flag." });
  }
  return insights;
}
