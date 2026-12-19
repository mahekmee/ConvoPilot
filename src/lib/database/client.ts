import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

import { getSupabasePublicConfig } from "@/lib/config/env";
import { AppError } from "@/lib/errors/app-error";

let browserClient: SupabaseClient | null = null;

/**
 * Browser Supabase client (anon key + RLS only). Used by client components for
 * auth flows that must not run through a server action, never for privileged work.
 */
export function getBrowserSupabaseClient(): SupabaseClient {
  if (typeof window === "undefined") {
    throw AppError.internal(
      "getBrowserSupabaseClient() was called on the server. Use createServerSupabaseClient().",
    );
  }

  if (!browserClient) {
    const config = getSupabasePublicConfig();
    browserClient = createBrowserClient(config.url, config.anonKey);
  }

  return browserClient;
}
