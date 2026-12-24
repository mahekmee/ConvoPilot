import { describe, expect, it } from "vitest";

import { isMissingColumn, isMissingRelation } from "@/lib/supabase/schema-compat";

describe("schema compatibility helpers", () => {
  it("recognises missing-column errors from Postgres and PostgREST", () => {
    expect(isMissingColumn({ code: "42703" })).toBe(true);
    expect(isMissingColumn({ code: "PGRST204" })).toBe(true);
    expect(isMissingColumn({ code: "42P01" })).toBe(false);
    expect(isMissingColumn({ code: null })).toBe(false);
    expect(isMissingColumn({})).toBe(false);
  });

  it("recognises missing-relation errors from Postgres and PostgREST", () => {
    expect(isMissingRelation({ code: "42P01" })).toBe(true);
    expect(isMissingRelation({ code: "PGRST205" })).toBe(true);
    expect(isMissingRelation({ code: "42703" })).toBe(false);
    expect(isMissingRelation({ code: null })).toBe(false);
    expect(isMissingRelation({})).toBe(false);
  });
});
