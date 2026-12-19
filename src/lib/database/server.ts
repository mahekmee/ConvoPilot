import { createServerClient } from "@supabase/ssr";
import type { CookieOptions } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

import { getSupabasePublicConfig } from "@/lib/config/env";
import { logger } from "@/lib/logging/logger";

/**
 * Request-scoped Supabase client for Server Components, Server Actions, and Route
 * Handlers. The caller's session (and therefore RLS) is always used — this client
 * never holds the service-role key.
 */
export async function createServerSupabaseClient(): Promise<SupabaseClient> {
  const config = getSupabasePublicConfig();
  const cookieStore = await cookies();

  return createServerClient(config.url, config.anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Server Components cannot write cookies. That is expected: `proxy.ts`
          // refreshes the session on every request, so skipping the write here
          // does not lose the session.
          logger.debug("supabase.session.cookie_not_writable", {
            reason: "server_component",
          });
        }
      },
    },
  });
}
