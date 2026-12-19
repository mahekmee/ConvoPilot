import { NextResponse } from "next/server";

import { describeAiConfig } from "@/lib/ai/config";
import { describeSupabaseSetup } from "@/lib/config/env";
import { successEnvelope, toErrorResult } from "@/lib/errors/envelope";
import { logger } from "@/lib/logging/logger";

/**
 * Unauthenticated readiness probe. Reports configuration booleans only — never
 * keys, provider payloads, or user data.
 */
export async function GET(): Promise<NextResponse> {
  const requestId = crypto.randomUUID();

  try {
    const supabase = describeSupabaseSetup();
    const ai = describeAiConfig();
    const healthy = supabase.configured && ai.configured;

    logger.info("health.checked", {
      requestId,
      supabaseConfigured: supabase.configured,
      aiConfigured: ai.configured,
    });

    return NextResponse.json(
      successEnvelope({
        status: healthy ? "ok" : "degraded",
        version: "0.1.0",
        checks: {
          supabase: supabase.configured
            ? { status: "configured" }
            : { status: "missing", missing: supabase.missing },
          ai: ai.configured
            ? { status: "configured", provider: ai.provider, model: ai.model }
            : { status: "missing", error: ai.error },
        },
      }),
      {
        status: healthy ? 200 : 503,
        headers: { "cache-control": "no-store", "x-request-id": requestId },
      },
    );
  } catch (error) {
    const result = toErrorResult(error, { requestId });
    logger.error("health.failed", { requestId, error });
    return NextResponse.json(result.body, {
      status: result.status,
      headers: { "cache-control": "no-store", "x-request-id": requestId },
    });
  }
}
