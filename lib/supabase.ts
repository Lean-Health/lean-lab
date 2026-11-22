import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { usesFoundationApi } from "@/lib/data-mode";
import { createLocalSupabase } from "@/lib/local-db/client";

const useLocalDatabase = usesFoundationApi();
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

if (!useLocalDatabase && (!supabaseUrl || !supabaseAnonKey)) {
  console.warn(
    "[Supabase] Missing env vars: NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY. Check .env.local"
  );
}

const remote = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
});

export const supabase: SupabaseClient = (
  useLocalDatabase ? createLocalSupabase() : remote
) as SupabaseClient;
