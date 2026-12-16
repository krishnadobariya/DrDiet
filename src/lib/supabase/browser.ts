import { createBrowserClient } from "@supabase/ssr";
import { getPublicEnv } from "@/lib/config/env";

/**
 * Creates a Supabase client for Browser / Client Components using the publishable key.
 */
export function createSupabaseBrowserClient() {
  const { NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY } = getPublicEnv();
  return createBrowserClient(NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
}
