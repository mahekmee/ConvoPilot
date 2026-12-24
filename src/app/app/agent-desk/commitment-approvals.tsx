"use client";

import Link from "next/link";
import { useState, useTransition } from "react";

import type { PendingCommitmentView } from "@/lib/services/agent-desk";

import { decideCommitmentAction, type Result } from "../tasks/actions";

const small = "inline-flex h-9 items-center rounded-full px-3.5 text-xs font-semibold transition duration-200 ease-brand hover:-translate-y-px active:scale-[0.96] disabled:opacity-50";
const quiet = `${small} border border-ink-200 bg-white/80 hover:bg-white`;
const strong = `${small} bg-ink text-white hover:bg-ink-700`;
const dateFormat = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

export function CommitmentApprovals({ commitments }: { commitments: PendingCommitmentView[] }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const act = (fn: () => Promise<Result>) =>
    start(async () => {
      setError(null);
      setError((await fn()).error);
    });
  if (commitments.length === 0) return null;
  return (
    <section aria-labelledby="agent-desk-commitments" className="rounded-[10px] border border-marker bg-white p-5">
      <h2 id="agent-desk-commitments" className="font-semibold">
        Promises to review <span className="font-mono text-xs text-ink-500">{commitments.length}</span>
      </h2>
      <p className="mt-1 text-sm text-ink-700">Suggested from your conversations. Confirm one to keep it as a fact, or reject it. Nothing is confirmed until you decide.</p>
      {error && (
        <p role="alert" className="mt-3 rounded-xl border border-error/30 bg-error-50 px-3 py-2 text-sm text-error">
          {error}
        </p>
      )}
      <ul className="mt-3 divide-y divide-ink-200">
        {commitments.map((c) => (
          <li key={c.id} data-testid="commitment-proposal" className="cp-rise flex flex-wrap items-start justify-between gap-3 py-3">
            <div className="min-w-0">
              <p className="font-medium">{c.description}</p>
              <p className="mt-0.5 flex flex-wrap gap-x-2 text-xs text-ink-500 [&>*+*]:before:mr-2 [&>*+*]:before:content-['·']">
                <span>{c.owner === "me" ? "I promised" : "They promised"}</span>
                {c.dueDate && <span>due {dateFormat.format(new Date(`${c.dueDate}T00:00:00Z`))}</span>}
                {!c.dueDate && c.dueText && <span>due {c.dueText} (no date set)</span>}
                {c.conversationId && c.conversationSubject && (
                  <Link href={`/app/studio?c=${c.conversationId}`} className="text-route hover:underline">
                    {c.conversationSubject}
                  </Link>
                )}
              </p>
              {c.evidenceQuote && <p className="mt-1 border-l-2 border-ink-200 pl-2 text-sm text-ink-700">“{c.evidenceQuote}”</p>}
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={pending} onClick={() => act(() => decideCommitmentAction(c.id, "confirm"))} className={strong} aria-label={`Confirm: ${c.description}`}>
                Confirm
              </button>
              <button type="button" disabled={pending} onClick={() => act(() => decideCommitmentAction(c.id, "reject"))} className={quiet} aria-label={`Reject: ${c.description}`}>
                Reject
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
