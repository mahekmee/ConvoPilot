/**
 * Recognises PostgREST/Postgres errors that only mean the hosted database is one migration behind
 * (for example before docs/operations/supabase-upgrade-20261224.sql has been applied). Callers
 * degrade gracefully for these errors instead of failing the page; every other error is thrown.
 *
 * Codes:
 * - 42703 / PGRST204: a selected or written column is missing from the schema cache.
 * - 42P01 / PGRST205: a referenced table is missing from the schema cache.
 */
export interface DbErrorLike {
  code?: string | null;
}

const MISSING_COLUMN_CODES = new Set(["42703", "PGRST204"]);
const MISSING_RELATION_CODES = new Set(["42P01", "PGRST205"]);

export function isMissingColumn(error: DbErrorLike): boolean {
  return typeof error.code === "string" && MISSING_COLUMN_CODES.has(error.code);
}

export function isMissingRelation(error: DbErrorLike): boolean {
  return typeof error.code === "string" && MISSING_RELATION_CODES.has(error.code);
}
