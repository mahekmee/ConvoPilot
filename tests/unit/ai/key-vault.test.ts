import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { randomBytes } = await import("node:crypto");
const KEY_B64 = randomBytes(32).toString("base64");
const OTHER_B64 = randomBytes(32).toString("base64");
const KEY_HEX = randomBytes(32).toString("hex");
const SAMPLE = "sk-ant-api03-abcdefghijklmnopqrstuvwxyz0123456789ABCDEF";

async function vault() {
  vi.resetModules();
  return import("@/lib/ai/key-vault");
}

describe("key vault", () => {
  beforeEach(() => {
    delete process.env.AI_KEY_ENCRYPTION_KEY;
  });
  afterEach(() => {
    delete process.env.AI_KEY_ENCRYPTION_KEY;
  });

  it("refuses to store keys when no encryption key is configured", async () => {
    const { keyStorageConfigured, sealApiKey, openApiKey } = await vault();
    expect(keyStorageConfigured()).toBe(false);
    expect(sealApiKey(SAMPLE)).toBeNull();
    expect(openApiKey("v1:a:b:c")).toBeNull();
  });

  it("rejects a short encryption key at startup and ignores a malformed-length one", async () => {
    process.env.AI_KEY_ENCRYPTION_KEY = "too-short";
    const short = await vault();
    expect(() => short.keyStorageConfigured()).toThrow();
    process.env.AI_KEY_ENCRYPTION_KEY = "x".repeat(40);
    const { keyStorageConfigured, sealApiKey } = await vault();
    expect(keyStorageConfigured()).toBe(false);
    expect(sealApiKey(SAMPLE)).toBeNull();
  });

  it("seals and opens with a base64 key, storing no plaintext", async () => {
    process.env.AI_KEY_ENCRYPTION_KEY = KEY_B64;
    const { keyStorageConfigured, sealApiKey, openApiKey } = await vault();
    expect(keyStorageConfigured()).toBe(true);
    const sealed = sealApiKey(SAMPLE);
    expect(sealed).not.toBeNull();
    if (!sealed) return;
    expect(sealed.last4).toBe(SAMPLE.slice(-4));
    expect(sealed.ciphertext.startsWith("v1:")).toBe(true);
    expect(sealed.ciphertext).not.toContain(SAMPLE);
    expect(sealed.ciphertext.length).toBeLessThan(250);
    expect(openApiKey(sealed.ciphertext)).toBe(SAMPLE);
  });

  it("accepts a 64-character hex key", async () => {
    process.env.AI_KEY_ENCRYPTION_KEY = KEY_HEX;
    const { sealApiKey, openApiKey } = await vault();
    const sealed = sealApiKey(SAMPLE);
    expect(sealed).not.toBeNull();
    expect(sealed && openApiKey(sealed.ciphertext)).toBe(SAMPLE);
  });

  it("uses a fresh IV each time and rejects tampered or foreign ciphertext", async () => {
    process.env.AI_KEY_ENCRYPTION_KEY = KEY_B64;
    const { sealApiKey, openApiKey } = await vault();
    const first = sealApiKey(SAMPLE);
    const second = sealApiKey(SAMPLE);
    expect(first?.ciphertext).not.toBe(second?.ciphertext);
    if (!first) return;
    const parts = first.ciphertext.split(":");
    const tampered = [parts[0], parts[1], parts[2], `${parts[3].slice(0, -2)}AA`].join(":");
    expect(openApiKey(tampered)).toBeNull();
    expect(openApiKey("v2:a:b:c")).toBeNull();
    expect(openApiKey("not-a-sealed-key")).toBeNull();

    process.env.AI_KEY_ENCRYPTION_KEY = OTHER_B64;
    const rotated = await vault();
    expect(rotated.openApiKey(first.ciphertext)).toBeNull();
  });
});
