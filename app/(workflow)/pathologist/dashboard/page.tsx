import { createClient } from "@supabase/supabase-js";
import { PathologistDashboardClient } from "./PathologistDashboardClient";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

function getSupabase() {
  return createClient(supabaseUrl, supabaseAnonKey);
}

export default async function PathologistDashboardPage() {
  const supabase = getSupabase();

  const { data: casesData, error: casesError } = await supabase
    .from("cases")
    .select("id, patient_name, status, priority, results_ready, created_at, specimen_type")
    .order("created_at", { ascending: false });

  const { data: doctorsData } = await supabase
    .from("doctors")
    .select("id, name")
    .order("name");

  if (casesError) {
    console.error("Supabase cases error:", casesError);
  }

  const initialCases = (casesData ?? []).map((c: Record<string, unknown>) => ({
    id: c.id as string,
    patient_name: c.patient_name as string,
    status: c.status as string,
    priority: c.priority as string | null,
    results_ready: c.results_ready as boolean | null,
    created_at: c.created_at as string,
    specimen_type: (c.specimen_type as string | null) ?? null,
  }));

  const doctors = (doctorsData ?? []) as { id: string; name: string }[];

  return (
    <PathologistDashboardClient
      initialCases={initialCases}
      doctors={doctors}
    />
  );
}
