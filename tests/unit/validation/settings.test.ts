import { describe, expect, it } from "vitest";

import { anthropicApiKeySchema } from "@/lib/validation/settings";

describe("anthropicApiKeySchema", () => {
  it("accepts a typical Anthropic key and trims surrounding whitespace", () => {
    const key = "sk-ant-api03-abcdefghijklmnopqrstuvwxyz0123456789ABCDEF";
    expect(anthropicApiKeySchema.parse(`  ${key}\n`)).toBe(key);
  });

  it("rejects keys that are not Anthropic keys or are too short or too long", () => {
    expect(anthropicApiKeySchema.safeParse("").success).toBe(false);
    expect(anthropicApiKeySchema.safeParse("sk-proj-abcdefghijklmnopqrstuvwxyz").success).toBe(false);
    expect(anthropicApiKeySchema.safeParse("sk-ant-short").success).toBe(false);
    expect(anthropicApiKeySchema.safeParse(`sk-ant-${"a".repeat(300)}`).success).toBe(false);
    expect(anthropicApiKeySchema.safeParse("sk-ant-abc defghijklmnopqrstuvwxyz").success).toBe(false);
  });
});
