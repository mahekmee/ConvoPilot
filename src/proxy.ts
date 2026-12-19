import type { NextRequest } from "next/server";

import { updateSession } from "@/lib/database/proxy";

/**
 * Next 16 replaces `middleware.ts` with `proxy.ts`. This refreshes the Supabase
 * session cookie and enforces the auth boundary for every page route.
 */
export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: [
    // Everything except API routes, Next internals, and static assets.
    "/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml|webmanifest)$).*)",
  ],
};
