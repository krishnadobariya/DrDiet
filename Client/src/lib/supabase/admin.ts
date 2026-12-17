import "server-only";
import { createClient } from "@supabase/supabase-js";
import { getServerEnv } from "@/lib/config/env";

/**
 * Creates a privileged Supabase client using SUPABASE_SECRET_KEY.
 * Bypasses RLS: use ONLY in trusted server code AFTER controller authorisation,
 * or inside verified webhook / cron handlers.
 */
export function createSupabaseAdminClient() {
  const { NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY } = getServerEnv();
  return createClient(NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
