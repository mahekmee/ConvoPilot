"use client";

import { useState, useTransition } from "react";

import { removeAiKeyAction, saveAiKeyAction } from "./ai-actions";

const field = "block w-full rounded-xl border border-ink-300 bg-white px-3 py-2 text-[15px]";

/**
 * Bring-your-own Anthropic API key. The key is encrypted on the server before saving and is
 * never sent back to the browser; only the last 4 characters are shown so the user recognises it.
 */
export function AiKeySection({
  ownKeyLast4,
  keyStorage,
  siteKey,
}: {
  ownKeyLast4: string | null;
  keyStorage: boolean;
  siteKey: boolean;
}) {
  const [value, setValue] = useState("");
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const save = () =>
    start(async () => {
      setError(null);
      setSaved(false);
      const result = await saveAiKeyAction(value);
      if (result.error) {
        setError(result.error);
        return;
      }
      setValue("");
      setSaved(true);
    });

  const remove = () =>
    start(async () => {
      setError(null);
      setSaved(false);
      const result = await removeAiKeyAction();
      if (result.error) setError(result.error);
    });

  return (
    <section className="cp-glass rounded-3xl p-6">
      <h2 className="text-base font-semibold text-ink">Your AI API key</h2>
      <p className="mt-1 text-sm leading-relaxed text-ink-700">
        Bring your own Anthropic API key to pay Anthropic directly for what you use — there is no separate subscription.
        Your key is encrypted on the server before it is saved and is never shown again.
      </p>
      <div className="mt-3 text-sm">
        {ownKeyLast4 ? (
          <p>
            Using your own key (ends with <span className="font-mono">{ownKeyLast4}</span>). AI runs are billed to your Anthropic account.
          </p>
        ) : siteKey ? (
          <p>No personal key saved. AI runs currently use the site&apos;s key.</p>
        ) : (
          <p className="text-warning">No AI key is available yet. Add your own key below to turn on AI features.</p>
        )}
      </div>
      {keyStorage ? (
        <>
          <div className="mt-4 flex flex-wrap items-end gap-2">
            <label className="min-w-0 flex-1 space-y-1 text-sm font-medium">
              <span>{ownKeyLast4 ? "Replace your key" : "Anthropic API key"}</span>
              <input
                type="password"
                name="apiKey"
                value={value}
                onChange={(event) => setValue(event.target.value)}
                placeholder="sk-ant-…"
                autoComplete="off"
                spellCheck={false}
                maxLength={300}
                className={field}
                aria-label="Anthropic API key"
              />
            </label>
            <button
              type="button"
              disabled={pending || value.trim().length === 0}
              onClick={save}
              className="h-10 rounded-xl bg-ink px-4 text-sm font-semibold text-white hover:bg-ink-700 disabled:opacity-50"
            >
              {pending ? "Saving…" : "Save key"}
            </button>
            {ownKeyLast4 && (
              <button
                type="button"
                disabled={pending}
                onClick={remove}
                className="h-10 rounded-xl border border-ink-300 bg-white px-4 text-sm font-medium hover:bg-ink-100 disabled:opacity-50"
              >
                Remove key
              </button>
            )}
          </div>
          <p className="mt-2 text-xs text-ink-500">
            Create a key in your Anthropic Console (platform.claude.com → API keys). After saving, turn on{" "}
            <b>AI processing</b> below. If Anthropic rejects a run, check the key is active and has credit.
          </p>
        </>
      ) : (
        <p className="mt-3 text-xs text-ink-500">
          Personal key storage isn&apos;t set up on this site yet (the operator needs to set
          AI_KEY_ENCRYPTION_KEY and apply the latest database upgrade).
          {siteKey ? "" : " The site has no shared key either, so AI features stay off until then."}
        </p>
      )}
      {saved && (
        <p role="status" className="mt-3 text-sm text-success">
          Saved. Your key is ready to use.
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-error">
          {error}
        </p>
      )}
    </section>
  );
}
