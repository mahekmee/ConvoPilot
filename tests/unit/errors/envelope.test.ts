import { describe, expect, it } from "vitest";

import { AppError } from "@/lib/errors/app-error";
import { errorEnvelope, successEnvelope, toErrorResult } from "@/lib/errors/envelope";

describe("error envelopes", () => {
  it("preserves the code and status for client-safe errors", () => {
    const result = errorEnvelope(AppError.validation("Bad input", { email: "Required" }));

    expect(result.status).toBe(422);
    expect(result.body.error.code).toBe("validation_error");
    expect(result.body.error.message).toBe("Bad input");
    expect(result.body.error.details).toEqual({ email: "Required" });
  });

  it("hides internal error messages from clients", () => {
    const result = errorEnvelope(
      AppError.internal("SELECT * FROM secrets failed at line 4"),
    );

    expect(result.status).toBe(500);
    expect(result.body.error.code).toBe("internal_error");
    expect(result.body.error.message).toBe("Something went wrong. Please try again.");
    expect(JSON.stringify(result.body)).not.toContain("SELECT");
  });

  it("hides database error messages from clients", () => {
    const result = errorEnvelope(AppError.database("relation tasks does not exist"));

    expect(result.status).toBe(500);
    expect(JSON.stringify(result.body)).not.toContain("relation tasks");
  });

  it("normalises unknown thrown values into a generic 500", () => {
    const result = toErrorResult(new Error("boom"));

    expect(result.status).toBe(500);
    expect(result.body.error.code).toBe("internal_error");
    expect(JSON.stringify(result.body)).not.toContain("boom");
  });

  it("includes the request id when provided", () => {
    const result = toErrorResult(AppError.unauthorized(), { requestId: "req-1" });

    expect(result.status).toBe(401);
    expect(result.body.error.requestId).toBe("req-1");
  });

  it("wraps successful data in a data envelope", () => {
    expect(successEnvelope({ status: "ok" })).toEqual({ data: { status: "ok" } });
  });
});
