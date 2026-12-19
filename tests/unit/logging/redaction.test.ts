import { describe, expect, it } from "vitest";

import { createLogger, redact, type LogEntry } from "@/lib/logging/logger";

describe("log redaction", () => {
  it("redacts message content by key name", () => {
    const redacted = redact({
      body: "Dear team, the offer is 50k",
      content: "draft text",
      email: "person@example.com",
      subject: "Offer",
      messageBody: "secret",
    }) as Record<string, unknown>;

    expect(redacted.body).toBe("[redacted]");
    expect(redacted.content).toBe("[redacted]");
    expect(redacted.email).toBe("[redacted]");
    expect(redacted.subject).toBe("[redacted]");
    expect(redacted.messageBody).toBe("[redacted]");
  });

  it("redacts credentials and tokens", () => {
    const redacted = redact({
      apiKey: "sk-live-123",
      api_key: "sk-live-123",
      authorization: "Bearer abc",
      cookie: "sb-token",
      password: "hunter2",
      AI_API_KEY: "sk-live-123",
    }) as Record<string, unknown>;

    for (const value of Object.values(redacted)) {
      expect(value).toBe("[redacted]");
    }
  });

  it("keeps operational metadata", () => {
    const redacted = redact({
      workspaceId: "0b7c1f7e-0000-4000-8000-000000000000",
      count: 3,
      attempt: 2,
      ok: true,
    }) as Record<string, unknown>;

    expect(redacted.workspaceId).toBe("0b7c1f7e-0000-4000-8000-000000000000");
    expect(redacted.count).toBe(3);
    expect(redacted.attempt).toBe(2);
    expect(redacted.ok).toBe(true);
  });

  it("redacts nested values and arrays", () => {
    const redacted = redact({
      request: { headers: { cookie: "abc" }, route: "/api/health" },
      items: [{ body: "hello" }, { id: 1 }],
    }) as {
      request: { headers: Record<string, unknown>; route: string };
      items: Array<Record<string, unknown>>;
    };

    expect(redacted.request.headers.cookie).toBe("[redacted]");
    expect(redacted.request.route).toBe("/api/health");
    expect(redacted.items[0].body).toBe("[redacted]");
    expect(redacted.items[1].id).toBe(1);
  });

  it("reduces errors to name and code", () => {
    const error = Object.assign(new Error("secret payload"), { code: "PGRST116" });
    const redacted = redact(error);

    expect(redacted).toEqual({ name: "Error", code: "PGRST116" });
    expect(JSON.stringify(redacted)).not.toContain("secret payload");
  });

  it("truncates very long strings", () => {
    const long = "x".repeat(900);
    const redacted = redact({ note: long }) as { note: string };
    expect(redacted.note.length).toBeLessThan(600);
    expect(redacted.note).toContain("[truncated]");
  });
});

describe("createLogger", () => {
  it("emits structured entries at or above the configured level", () => {
    const entries: LogEntry[] = [];
    const logger = createLogger({
      level: "warn",
      sink: (entry) => entries.push(entry),
      now: () => new Date("2026-01-01T00:00:00.000Z"),
    });

    logger.debug("ignored");
    logger.info("ignored");
    logger.warn("kept", { attempt: 1 });
    logger.error("also kept");

    expect(entries.map((entry) => entry.level)).toEqual(["warn", "error"]);
    expect(entries[0]).toMatchObject({
      level: "warn",
      msg: "kept",
      attempt: 1,
      time: "2026-01-01T00:00:00.000Z",
    });
  });

  it("redacts fields before they reach the sink", () => {
    const entries: LogEntry[] = [];
    const logger = createLogger({ level: "info", sink: (entry) => entries.push(entry) });

    logger.info("draft.created", {
      draftId: "draft-1",
      body: "Confidential reply text",
    });

    expect(entries[0].draftId).toBe("draft-1");
    expect(JSON.stringify(entries[0])).not.toContain("Confidential reply text");
  });

  it("supports child loggers with base fields", () => {
    const entries: LogEntry[] = [];
    const logger = createLogger({ level: "info", sink: (entry) => entries.push(entry) });

    logger.child({ requestId: "req-9" }).info("route.handled", { route: "/api/health" });

    expect(entries[0]).toMatchObject({
      requestId: "req-9",
      route: "/api/health",
      msg: "route.handled",
    });
  });
});
