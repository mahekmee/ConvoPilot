import { describe, expect, it } from "vitest";

import { formatFieldErrors, signInSchema, signUpSchema } from "@/lib/validation/auth";

const validSignUp = {
  displayName: "Mahek Imtiyaz",
  workspaceName: "Personal",
  email: "Mahek@Example.com",
  password: "correct horse battery",
};

describe("auth schemas", () => {
  it("normalises email casing and whitespace", () => {
    const parsed = signUpSchema.parse({ ...validSignUp, email: "  Mahek@Example.COM " });
    expect(parsed.email).toBe("mahek@example.com");
  });

  it("trims display and workspace names", () => {
    const parsed = signUpSchema.parse({
      ...validSignUp,
      displayName: "  Mahek  ",
      workspaceName: "  Studio  ",
    });
    expect(parsed.displayName).toBe("Mahek");
    expect(parsed.workspaceName).toBe("Studio");
  });

  it("rejects short passwords", () => {
    const result = signUpSchema.safeParse({ ...validSignUp, password: "short" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(formatFieldErrors(result.error)).toMatchObject({
        password: "Use at least 8 characters.",
      });
    }
  });

  it("rejects passwords longer than Supabase's 72 character limit", () => {
    const result = signUpSchema.safeParse({
      ...validSignUp,
      password: "a".repeat(73),
    });
    expect(result.success).toBe(false);
  });

  it("rejects invalid email addresses", () => {
    const result = signUpSchema.safeParse({ ...validSignUp, email: "not-an-email" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(formatFieldErrors(result.error).email).toMatch(/valid email/i);
    }
  });

  it("requires a name and workspace name", () => {
    const result = signUpSchema.safeParse({
      ...validSignUp,
      displayName: "   ",
      workspaceName: "",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      const errors = formatFieldErrors(result.error);
      expect(errors.displayName).toBeTruthy();
      expect(errors.workspaceName).toBeTruthy();
    }
  });

  it("accepts a sign-in payload without enforcing password length", () => {
    expect(
      signInSchema.safeParse({ email: "a@b.co", password: "x" }).success,
    ).toBe(true);
  });

  it("returns one message per field, not one per issue", () => {
    const result = signUpSchema.safeParse({});
    expect(result.success).toBe(false);
    if (!result.success) {
      const errors = formatFieldErrors(result.error);
      expect(Object.keys(errors).sort()).toEqual([
        "displayName",
        "email",
        "password",
        "workspaceName",
      ]);
    }
  });
});
