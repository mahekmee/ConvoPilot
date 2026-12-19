import { AppError } from "@/lib/errors/app-error";

/**
 * Public (browser-safe) configuration.
 *
 * These values are inlined at build time, so every access must stay a literal
 * `process.env.NEXT_PUBLIC_*` member expression (no destructuring, no dynamic keys).
 */
export interface PublicEnv {
  supabaseUrl?: string;
  supabaseAnonKey?: string;
  appUrl?: string;
}

export interface SupabasePublicConfig {
  url: string;
  anonKey: string;
}

const DEFAULT_APP_URL = "http://localhost:3000";

function readPublicEnv(): PublicEnv {
  return {
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
    supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    appUrl: process.env.NEXT_PUBLIC_APP_URL,
  };
}

function nonEmpty(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

function isHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * True when the environment has enough to talk to Supabase. The UI uses this to
 * show setup instructions instead of crashing when `.env.local` is missing.
 */
export function isSupabaseConfigured(env: PublicEnv = readPublicEnv()): boolean {
  const url = nonEmpty(env.supabaseUrl);
  const anonKey = nonEmpty(env.supabaseAnonKey);
  return Boolean(url && anonKey && isHttpUrl(url) && anonKey.length > 20);
}

export function getSupabasePublicConfig(
  env: PublicEnv = readPublicEnv(),
): SupabasePublicConfig {
  const url = nonEmpty(env.supabaseUrl);
  const anonKey = nonEmpty(env.supabaseAnonKey);

  const missing: string[] = [];
  if (!url) missing.push("NEXT_PUBLIC_SUPABASE_URL");
  if (!anonKey) missing.push("NEXT_PUBLIC_SUPABASE_ANON_KEY");

  if (!url || !anonKey) {
    throw AppError.configuration(
      `Supabase is not configured. Set ${missing.join(" and ")} in .env.local (copy .env.example first).`,
    );
  }

  if (!isHttpUrl(url)) {
    throw AppError.configuration(
      "NEXT_PUBLIC_SUPABASE_URL must be an http(s) URL, for example http://127.0.0.1:54321.",
    );
  }

  if (anonKey.length <= 20) {
    throw AppError.configuration(
      "NEXT_PUBLIC_SUPABASE_ANON_KEY looks too short to be a Supabase anon key.",
    );
  }

  return { url, anonKey };
}

export function getAppUrl(env: PublicEnv = readPublicEnv()): string {
  const configured = nonEmpty(env.appUrl);
  if (configured && isHttpUrl(configured)) {
    return configured.replace(/\/+$/, "");
  }
  return DEFAULT_APP_URL;
}

export interface SupabaseSetupStatus {
  configured: boolean;
  missing: string[];
}

/**
 * Explains what is missing without throwing, so the setup screen can render
 * actionable instructions on a fresh checkout.
 */
export function describeSupabaseSetup(
  env: PublicEnv = readPublicEnv(),
): SupabaseSetupStatus {
  const missing: string[] = [];
  const url = nonEmpty(env.supabaseUrl);
  const anonKey = nonEmpty(env.supabaseAnonKey);

  if (!url) {
    missing.push("NEXT_PUBLIC_SUPABASE_URL");
  } else if (!isHttpUrl(url)) {
    missing.push("NEXT_PUBLIC_SUPABASE_URL (must be an http(s) URL)");
  }

  if (!anonKey) {
    missing.push("NEXT_PUBLIC_SUPABASE_ANON_KEY");
  } else if (anonKey.length <= 20) {
    missing.push("NEXT_PUBLIC_SUPABASE_ANON_KEY (looks too short)");
  }

  return { configured: missing.length === 0, missing };
}
