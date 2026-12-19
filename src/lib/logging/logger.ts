/**
 * Structured logging with a redaction layer.
 *
 * SECURITY.md forbids raw email/message content in application logs. Callers may
 * pass identifiers and metadata; any field whose name looks like content, a body,
 * a credential, or a token is redacted before it reaches the sink.
 */

export type LogLevel = "debug" | "info" | "warn" | "error";

export type LogFields = Record<string, unknown>;

const LEVEL_WEIGHT: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

const SENSITIVE_KEYS = new Set([
  "body",
  "content",
  "messagebody",
  "snippet",
  "text",
  "raw",
  "payload",
  "draft",
  "email",
  "senderemail",
  "recipientemail",
  "phone",
  "subject",
]);

const SENSITIVE_KEY_PARTS = [
  "token",
  "secret",
  "password",
  "passwd",
  "authorization",
  "cookie",
  "apikey",
  "credential",
  "privatekey",
];

function normalizeKey(key: string): string {
  return key.toLowerCase().replace(/[^a-z0-9]/g, "");
}

/**
 * Matches dangerous field names without redacting identifiers: `body` is
 * redacted, `bodyId` is not; `apiKey` is redacted, `draftId` is not.
 */
function isSensitiveKey(key: string): boolean {
  const normalized = normalizeKey(key);
  if (SENSITIVE_KEYS.has(normalized)) {
    return true;
  }
  return SENSITIVE_KEY_PARTS.some((part) => normalized.includes(part));
}

const MAX_DEPTH = 5;
const MAX_ARRAY_ITEMS = 20;
const MAX_STRING_LENGTH = 500;

const REDACTED = "[redacted]";

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    Object.getPrototypeOf(value) === Object.prototype
  );
}

/**
 * Returns a structurally identical value with sensitive fields replaced.
 * Errors are reduced to name/code so stack traces and payloads stay out of logs.
 */
export function redact(value: unknown, depth = 0): unknown {
  if (value === null || value === undefined) {
    return value;
  }

  if (typeof value === "string") {
    return value.length > MAX_STRING_LENGTH
      ? `${value.slice(0, MAX_STRING_LENGTH)}…[truncated]`
      : value;
  }

  if (typeof value === "number" || typeof value === "boolean") {
    return value;
  }

  if (depth >= MAX_DEPTH) {
    return "[max-depth]";
  }

  if (value instanceof Error) {
    const code = (value as { code?: unknown }).code;
    return {
      name: value.name,
      ...(typeof code === "string" ? { code } : {}),
    };
  }

  if (Array.isArray(value)) {
    const items = value
      .slice(0, MAX_ARRAY_ITEMS)
      .map((item) => redact(item, depth + 1));
    if (value.length > MAX_ARRAY_ITEMS) {
      items.push(`[+${value.length - MAX_ARRAY_ITEMS} more]`);
    }
    return items;
  }

  if (isPlainObject(value)) {
    const result: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      result[key] = isSensitiveKey(key) ? REDACTED : redact(item, depth + 1);
    }
    return result;
  }

  return "[unserializable]";
}

export interface LogEntry extends LogFields {
  level: LogLevel;
  msg: string;
  time: string;
}

export type LogSink = (entry: LogEntry) => void;

export interface Logger {
  debug(msg: string, fields?: LogFields): void;
  info(msg: string, fields?: LogFields): void;
  warn(msg: string, fields?: LogFields): void;
  error(msg: string, fields?: LogFields): void;
  child(fields: LogFields): Logger;
}

export interface CreateLoggerOptions {
  level?: LogLevel;
  base?: LogFields;
  sink?: LogSink;
  now?: () => Date;
}

function isLogLevel(value: string | undefined): value is LogLevel {
  return value === "debug" || value === "info" || value === "warn" || value === "error";
}

function defaultLevel(): LogLevel {
  const configured = process.env.LOG_LEVEL;
  return isLogLevel(configured) ? configured : "info";
}

const consoleSink: LogSink = (entry) => {
  const serialized = JSON.stringify(entry);
  if (entry.level === "error") {
    console.error(serialized);
    return;
  }
  if (entry.level === "warn") {
    console.warn(serialized);
    return;
  }
  console.log(serialized);
};

export function createLogger(options: CreateLoggerOptions = {}): Logger {
  const level = options.level ?? defaultLevel();
  const sink = options.sink ?? consoleSink;
  const now = options.now ?? (() => new Date());
  const base = options.base ?? {};

  const emit = (entryLevel: LogLevel, msg: string, fields?: LogFields) => {
    if (LEVEL_WEIGHT[entryLevel] < LEVEL_WEIGHT[level]) {
      return;
    }
    const entry = redact({
      ...base,
      ...fields,
      level: entryLevel,
      msg,
      time: now().toISOString(),
    }) as LogEntry;
    sink(entry);
  };

  return {
    debug: (msg, fields) => emit("debug", msg, fields),
    info: (msg, fields) => emit("info", msg, fields),
    warn: (msg, fields) => emit("warn", msg, fields),
    error: (msg, fields) => emit("error", msg, fields),
    child: (fields) =>
      createLogger({ level, sink, now, base: { ...base, ...fields } }),
  };
}

export const logger = createLogger();
