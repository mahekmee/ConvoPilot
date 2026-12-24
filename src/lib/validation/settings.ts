import { z } from "zod";

/**
 * Anthropic API keys start with `sk-ant-` and are long random strings. Trim surrounding
 * whitespace (copy/paste) and bound the length before anything is encrypted or stored.
 */
export const anthropicApiKeySchema = z
  .string()
  .trim()
  .max(300)
  .regex(/^sk-ant-[A-Za-z0-9_-]{16,290}$/);
