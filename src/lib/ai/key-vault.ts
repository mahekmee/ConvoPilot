import "server-only";

import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

import { getAiEnv } from "@/lib/env/ai";

/**
 * Encrypts a user's own Anthropic API key before it is stored in Postgres
 * (`workspace_settings.ai_api_key_ciphertext`).
 *
 * - AES-256-GCM with a random 96-bit IV per save; the AAD below binds the format/version.
 * - The encryption key comes only from the server environment (`AI_KEY_ENCRYPTION_KEY`, 32 bytes
 *   as base64 or 64 hex characters). It never leaves the server. Without it, personal keys cannot
 *   be saved (users can still use a site-wide key if the operator configured one).
 * - Plaintext keys are never logged, returned to the browser, or written to the database.
 * - Rotating `AI_KEY_ENCRYPTION_KEY` makes previously saved keys unreadable; users re-enter them.
 */
const VERSION = "v1";
const AAD = Buffer.from("convopilot:workspace-ai-key:v1", "utf8");

function encryptionKey(): Buffer | null {
  const raw = getAiEnv().AI_KEY_ENCRYPTION_KEY?.trim();
  if (!raw) return null;
  const key = /^[0-9a-fA-F]{64}$/.test(raw) ? Buffer.from(raw, "hex") : Buffer.from(raw, "base64");
  return key.length === 32 ? key : null;
}

/** True when this server has a valid encryption key for storing users' own API keys. */
export function keyStorageConfigured(): boolean {
  return encryptionKey() !== null;
}

export interface SealedApiKey {
  /** `v1:<iv b64>:<auth tag b64>:<ciphertext b64>`; safe to store in Postgres. */
  ciphertext: string;
  /** Last 4 characters, kept in clear only so Settings can show which key is saved. */
  last4: string;
}

/** Encrypts a validated API key, or returns null when key storage is not configured. */
export function sealApiKey(plain: string): SealedApiKey | null {
  const key = encryptionKey();
  if (!key) return null;
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(AAD);
  const encrypted = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    ciphertext: [VERSION, iv.toString("base64"), tag.toString("base64"), encrypted.toString("base64")].join(":"),
    last4: plain.slice(-4),
  };
}

/** Decrypts a stored API key, or returns null if the value is malformed, tampered or unreadable. */
export function openApiKey(ciphertext: string): string | null {
  const key = encryptionKey();
  if (!key) return null;
  const parts = ciphertext.split(":");
  if (parts.length !== 4 || parts[0] !== VERSION) return null;
  try {
    const iv = Buffer.from(parts[1], "base64");
    const tag = Buffer.from(parts[2], "base64");
    const encrypted = Buffer.from(parts[3], "base64");
    if (iv.length !== 12 || tag.length !== 16 || encrypted.length === 0) return null;
    const decipher = createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAAD(AAD);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}
