import { describe, expect, it } from "vitest";

import { safeNextPath } from "@/lib/auth/redirects";

describe("safeNextPath", () => {
  it("keeps same-origin relative paths", () => {
    expect(safeNextPath("/tasks")).toBe("/tasks");
    expect(safeNextPath("/conversations?filter=open")).toBe(
      "/conversations?filter=open",
    );
  });

  it("falls back for absolute URLs", () => {
    expect(safeNextPath("https://evil.example")).toBe("/dashboard");
    expect(safeNextPath("javascript:alert(1)")).toBe("/dashboard");
  });

  it("blocks protocol-relative and backslash tricks", () => {
    expect(safeNextPath("//evil.example")).toBe("/dashboard");
    expect(safeNextPath("/\\evil.example")).toBe("/dashboard");
    expect(safeNextPath("\\\\evil.example")).toBe("/dashboard");
    expect(safeNextPath("/path\\to")).toBe("/dashboard");
  });

  it("rejects control characters and absurd lengths", () => {
    expect(safeNextPath("/tasks\u0000")).toBe("/dashboard");
    expect(safeNextPath(`/${"a".repeat(600)}`)).toBe("/dashboard");
  });

  it("falls back for missing or non-string values", () => {
    expect(safeNextPath(undefined)).toBe("/dashboard");
    expect(safeNextPath(null)).toBe("/dashboard");
    expect(safeNextPath("")).toBe("/dashboard");
    expect(safeNextPath(42)).toBe("/dashboard");
  });

  it("supports a custom fallback", () => {
    expect(safeNextPath("https://evil.example", "/login")).toBe("/login");
  });
});
