import { redirect } from "next/navigation";

const STATIONS: Record<string, string> = {
  acceptance: "/acceptance",
  macro: "/macro",
  micro: "/micro",
  coordinator: "/coordinator",
  pathologist: "/diagnosis",
  billing: "/billing",
};

export default async function LegacyDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ role?: string }>;
}) {
  const { role } = await searchParams;
  redirect(STATIONS[role ?? ""] ?? "/acceptance");
}
