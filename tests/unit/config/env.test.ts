import { describe, expect, it } from "vitest";

import { AppError } from "@/lib/errors/app-error";

import {
  describeSupabaseSetup,
  getAppUrl,
  getSupabasePublicConfig,
  isSupabaseConfigured,
} from "@/lib/config/env";

const validEnv = {
  supabaseUrl: "http://127.0.0.1:54321",
  supabaseAnonKey: "a".repeat(40),
  appUrl: "http://localhost:3000",
};

describe("supabase public config", () => {
  it("accepts a complete local configuration", () => {
    expect(isSupabaseConfigured(validEnv)).toBe(true);
    expect(getSupabasePublicConfig(validEnv)).toEqual({
      url: "http://127.0.0.1:54321",
      anonKey: "a".repeat(40),
    });
  });

  it("reports missing variables without throwing", () => {
    const status = describeSupabaseSetup({});
    expect(status.configured).toBe(false);
    expect(status.missing).toEqual([
      "NEXT_PUBLIC_SUPABASE_URL",
      "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    ]);
  });

  it("rejects a non-http URL", () => {
    const status = describeSupabaseSetup({ ...validEnv, supabaseUrl: "not-a-url" });
    expect(status.configured).toBe(false);
    expect(status.missing[0]).toContain("must be an http(s) URL");
  });

  it("rejects a suspiciously short anon key", () => {
    expect(isSupabaseConfigured({ ...validEnv, supabaseAnonKey: "short" })).toBe(false);
  });

  it("throws a configuration error naming the missing variables", () => {
    expect(() => getSupabasePublicConfig({ supabaseUrl: validEnv.supabaseUrl })).toThrow(
      AppError,
    );

    try {
      getSupabasePublicConfig({});
    } catch (error) {
      expect(error).toBeInstanceOf(AppError);
      if (error instanceof AppError) {
        expect(error.code).toBe("configuration_error");
        expect(error.message).toContain("NEXT_PUBLIC_SUPABASE_ANON_KEY");
      }
    }
  });
});

describe("app url", () => {
  it("strips trailing slashes", () => {
    expect(getAppUrl({ appUrl: "https://app.example.com/" })).toBe(
      "https://app.example.com",
    );
  });

  it("falls back to localhost when unset or invalid", () => {
    expect(getAppUrl({})).toBe("http://localhost:3000");
    expect(getAppUrl({ appUrl: "not-a-url" })).toBe("http://localhost:3000");
  });
});
