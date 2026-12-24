import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import {
  buildSetupSql,
  buildUpgradeSql,
  OUTPUT,
  UPGRADE_20261224,
  UPGRADE_OUTPUT,
} from "../../../scripts/ops/build-supabase-setup.mjs";

describe("docs/operations/supabase-setup.sql", () => {
  it("is up to date with supabase/migrations (run: node scripts/ops/build-supabase-setup.mjs)", () => {
    const { sql } = buildSetupSql() as { sql: string };
    expect(readFileSync(OUTPUT as string, "utf8")).toBe(sql);
  });

  it("runs as one transaction and refuses a project that already has tables", () => {
    const { sql } = buildSetupSql() as { sql: string };
    expect(sql.match(/^begin;$/gm)).toHaveLength(1);
    expect(sql.match(/^commit;$/gm)).toHaveLength(1);
    expect(sql).toContain("already has tables in the public schema");
  });
});

describe("docs/operations/supabase-upgrade-20261224.sql", () => {
  it("is up to date with its migrations", () => {
    const { sql } = buildUpgradeSql({
      ...(UPGRADE_20261224 as { priorVersion: string; versions: string[] }),
      filename: "supabase-upgrade-20261224.sql",
    }) as { sql: string };
    expect(readFileSync(UPGRADE_OUTPUT as string, "utf8")).toBe(sql);
  });

  it("is one transaction, guarded by the prior and new migration versions", () => {
    const { sql } = buildUpgradeSql({
      ...(UPGRADE_20261224 as { priorVersion: string; versions: string[] }),
      filename: "supabase-upgrade-20261224.sql",
    }) as { sql: string };
    expect(sql.match(/^begin;$/gm)).toHaveLength(1);
    expect(sql.match(/^commit;$/gm)).toHaveLength(1);
    expect(sql).toContain("version = '20261125000100'");
    expect(sql).toContain("version in ('20261223000100', '20261224000100')");
    expect(sql).toContain("20261223000100_agent_runs.sql");
    expect(sql).toContain("20261224000100_workspace_ai_keys.sql");
  });
});
