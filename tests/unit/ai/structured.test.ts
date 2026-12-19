import { describe, expect, it } from "vitest";
import { z } from "zod";

import { AppError } from "@/lib/errors/app-error";
import { ProviderRequestError } from "@/lib/ai/providers/http";
import { extractJson, generateStructured } from "@/lib/ai/structured";
import type { ChatChunk, ChatProvider, ChatRequest, ChatResponse } from "@/lib/ai/types";

const schema = z.object({ answer: z.string().min(1) });

class FakeProvider implements ChatProvider {
  readonly id = "fake";
  readonly model = "fake-1";
  readonly calls: ChatRequest[] = [];

  constructor(private readonly script: Array<string | Error>) {}

  async complete(request: ChatRequest): Promise<ChatResponse> {
    this.calls.push(request);
    const next = this.script[Math.min(this.calls.length - 1, this.script.length - 1)];
    if (next instanceof Error) {
      throw next;
    }
    return { content: next, provider: this.id, model: this.model };
  }

  async *stream(): AsyncIterable<ChatChunk> {
    yield { delta: "", done: true };
  }
}

const messages = [{ role: "user" as const, content: "Return JSON." }];

async function generate(provider: ChatProvider) {
  return generateStructured(provider, {
    schema,
    messages,
    promptId: "test@1",
  });
}

describe("extractJson", () => {
  it("parses plain JSON", () => {
    expect(extractJson('{"answer":"yes"}')).toEqual({ answer: "yes" });
  });

  it("parses JSON inside markdown fences", () => {
    expect(extractJson('```json\n{"answer":"yes"}\n```')).toEqual({ answer: "yes" });
  });

  it("parses JSON surrounded by prose", () => {
    expect(extractJson('Sure! Here is the object: {"answer":"yes"} — anything else?')).toEqual(
      { answer: "yes" },
    );
  });

  it("returns undefined for non-JSON", () => {
    expect(extractJson("I cannot help with that.")).toBeUndefined();
    expect(extractJson("")).toBeUndefined();
  });
});

describe("generateStructured", () => {
  it("returns validated data on the first attempt", async () => {
    const provider = new FakeProvider(['{"answer":"yes"}']);
    const result = await generate(provider);

    expect(result.data).toEqual({ answer: "yes" });
    expect(result.attempts).toBe(1);
    expect(result.provider).toBe("fake");
    expect(provider.calls).toHaveLength(1);
    expect(provider.calls[0].jsonMode).toBe(true);
    expect(provider.calls[0].temperature).toBe(0);
  });

  it("retries once when the response is not valid JSON", async () => {
    const provider = new FakeProvider(["not json", '{"answer":"second try"}']);
    const result = await generate(provider);

    expect(result.attempts).toBe(2);
    expect(result.data).toEqual({ answer: "second try" });
    expect(provider.calls).toHaveLength(2);
    expect(provider.calls[1].messages.length).toBeGreaterThan(messages.length);
    expect(provider.calls[1].messages.at(-1)?.content).toContain("rejected");
  });

  it("retries once when the JSON fails schema validation", async () => {
    const provider = new FakeProvider(['{"answer":""}', '{"answer":"valid"}']);
    const result = await generate(provider);

    expect(result.attempts).toBe(2);
    expect(result.data.answer).toBe("valid");
    expect(provider.calls[1].messages.at(-1)?.content).toContain("answer");
  });

  it("throws instead of returning invalid data twice", async () => {
    const provider = new FakeProvider(['{"answer":1}', '{"answer":2}']);

    await expect(generate(provider)).rejects.toBeInstanceOf(AppError);
    await expect(generate(new FakeProvider(["nope", "nope"]))).rejects.toMatchObject({
      code: "provider_error",
    });
  });

  it("retries transient provider failures", async () => {
    const transient = new ProviderRequestError("temporarily unavailable", {
      retryable: true,
      status: 503,
    });
    const provider = new FakeProvider([transient, '{"answer":"recovered"}']);
    const result = await generate(provider);

    expect(result.attempts).toBe(2);
    expect(result.data.answer).toBe("recovered");
  });

  it("does not retry non-retryable provider failures", async () => {
    const fatal = new ProviderRequestError("credentials rejected", {
      retryable: false,
      status: 401,
    });
    const provider = new FakeProvider([fatal, '{"answer":"never"}']);

    await expect(generate(provider)).rejects.toMatchObject({ code: "provider_error" });
    expect(provider.calls).toHaveLength(1);
  });
});
