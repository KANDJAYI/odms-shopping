import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Client anonyme sans cookies, réservé au catalogue public.
 * Ne lisant aucune donnée de session, il laisse Next.js mettre les pages en cache.
 */
export function createPublicClient() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
