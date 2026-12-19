import { describe, expect, it } from "vitest";

import { AppError } from "@/lib/errors/app-error";
import { describeAiConfig, resolveAiConfig } from "@/lib/ai/config";

describe("resolveAiConfig", () => {
  it("defaults to local Ollama when nothing is configured", () => {
    const config = resolveAiConfig({});
    expect(config).toMatchObject({
      provider: "ollama",
      model: "llama3.1",
      baseUrl: "http://127.0.0.1:11434/v1",
      timeoutMs: 30_000,
    });
    expect(config.apiKey).toBeUndefined();
  });

  it("treats empty env values as unset", () => {
    const config = resolveAiConfig({
      AI_PROVIDER: "",
      AI_MODEL: "",
      AI_API_KEY: "",
      AI_BASE_URL: "",
      AI_TIMEOUT_MS: "",
    });
    expect(config.provider).toBe("ollama");
    expect(config.baseUrl).toBe("http://127.0.0.1:11434/v1");
  });

  it("requires an API key for hosted providers", () => {
    expect(() => resolveAiConfig({ AI_PROVIDER: "anthropic" })).toThrow(AppError);
  });

  it("applies provider-specific defaults", () => {
    expect(resolveAiConfig({ AI_PROVIDER: "gemini", AI_API_KEY: "key" })).toMatchObject({
      provider: "gemini",
      model: "gemini-2.5-flash",
      baseUrl: "https://generativelanguage.googleapis.com/v1beta",
    });
    expect(
      resolveAiConfig({ AI_PROVIDER: "anthropic", AI_API_KEY: "key" }),
    ).toMatchObject({
      model: "claude-sonnet-4-5",
      baseUrl: "https://api.anthropic.com/v1",
    });
  });

  it("honours overrides and normalises the base URL", () => {
    const config = resolveAiConfig({
      AI_PROVIDER: "openai-compatible",
      AI_API_KEY: "sk-test",
      AI_MODEL: "custom-model",
      AI_BASE_URL: "https://openrouter.ai/api/v1/",
      AI_EMBEDDING_MODEL: "text-embedding-3-small",
      AI_TIMEOUT_MS: "45000",
    });

    expect(config).toMatchObject({
      provider: "openai-compatible",
      model: "custom-model",
      baseUrl: "https://openrouter.ai/api/v1",
      apiKey: "sk-test",
      embeddingModel: "text-embedding-3-small",
      timeoutMs: 45_000,
    });
  });

  it("rejects unsafe timeouts and unknown providers", () => {
    expect(() => resolveAiConfig({ AI_TIMEOUT_MS: "10" })).toThrow(AppError);
    expect(() => resolveAiConfig({ AI_PROVIDER: "unknown-provider" })).toThrow(AppError);
  });
});

describe("describeAiConfig", () => {
  it("never returns the API key", () => {
    const status = describeAiConfig({
      AI_PROVIDER: "openai-compatible",
      AI_API_KEY: "sk-super-secret",
    });

    expect(status.configured).toBe(true);
    expect(JSON.stringify(status)).not.toContain("sk-super-secret");
  });

  it("reports misconfiguration as a message, not an exception", () => {
    const status = describeAiConfig({ AI_PROVIDER: "anthropic" });
    expect(status.configured).toBe(false);
    expect(status.error).toContain("AI_API_KEY");
  });
});
