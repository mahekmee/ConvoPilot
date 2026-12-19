import { NextResponse, type NextRequest } from "next/server";

import { safeNextPath } from "@/lib/auth/redirects";
import { getAppUrl } from "@/lib/config/env";
import { createServerSupabaseClient } from "@/lib/database/server";
import { logger } from "@/lib/logging/logger";

/**
 * Handles the Supabase email-confirmation redirect (PKCE `code` exchange) and
 * forwards the user into the app. Failures go back to /login with a safe code, never
 * with an error message from the provider.
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  const code = request.nextUrl.searchParams.get("code");
  const next = safeNextPath(request.nextUrl.searchParams.get("next"));
  const appUrl = getAppUrl();

  if (!code) {
    return NextResponse.redirect(`${appUrl}/login?error=missing_code`);
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (error) {
      logger.warn("auth.callback_rejected", { reason: error.code ?? "unknown" });
      return NextResponse.redirect(`${appUrl}/login?error=confirmation_failed`);
    }
  } catch (error) {
    logger.error("auth.callback_failed", { error });
    return NextResponse.redirect(`${appUrl}/login?error=confirmation_failed`);
  }

  return NextResponse.redirect(`${appUrl}${next}`);
}
