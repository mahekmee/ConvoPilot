import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import type { RequestContext } from "@/lib/auth/context";
import { formatCost, formatDuration, listAgentRuns, listPendingCommitments, type AgentRunView } from "@/lib/services/agent-desk";
import { getTimeZone, listTasks, localDays } from "@/lib/services/commitments";
import { getAiSettings } from "@/lib/services/studio";

import { LoadingState, ProtectedPage } from "../protected-page";
import { TaskList } from "../tasks/task-list";

import { CommitmentApprovals } from "./commitment-approvals";

export const metadata: Metadata = { title: "Agent Desk" };

export default function AgentDeskPage() {
  return (
    <ProtectedPage
      wide
      title="Agent Desk"
      description="What your AI agents did and spent, and every proposal waiting for your approval. Nothing becomes a fact or leaves ConvoPilot without your OK."
    >
      {(ctx) => (
        <Suspense fallback={<LoadingState />}>
          <Desk ctx={ctx} />
        </Suspense>
      )}
    </ProtectedPage>
  );
}

function SummaryCard({ label, value, note, emphasis = false }: { label: string; value: string; note: string; emphasis?: boolean }) {
  return (
    <section className={`cp-glass rounded-3xl p-5 ${emphasis ? "ring-2 ring-[#C9B6FF]" : ""}`}>
      <p className="text-sm text-ink-700">{label}</p>
      <p className={`mt-1 font-display text-4xl ${emphasis ? "cp-aurora-text" : ""}`}>{value}</p>
      <p className="mt-1 text-xs text-ink-500">{note}</p>
    </section>
  );
}

async function Desk({ ctx }: { ctx: RequestContext }) {
  const [tasks, commitments, runs, timeZone, ai] = await Promise.all([
    listTasks(ctx),
    listPendingCommitments(ctx),
    listAgentRuns(ctx, 50),
    getTimeZone(ctx),
    getAiSettings(ctx),
  ]);
  const { today } = localDays(timeZone);
  const proposedTasks = tasks.filter((t) => t.status === "proposed");
  const waiting = proposedTasks.length + commitments.length;
  const failed = runs.filter((r) => r.status === "failed").length;
  const timeFormat = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone });
  const spentTodayMicro = Math.round(ai.spentTodayUsd * 1_000_000);
  const capMicro = Math.round(ai.capUsd * 1_000_000);
  const aiNote = !ai.configured
    ? "Add an Anthropic API key in Settings"
    : !ai.optIn
      ? "AI processing is off in Settings"
      : `of ${formatCost(capMicro)} daily cap`;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <SummaryCard label="Waiting for your approval" value={String(waiting)} note={waiting === 0 ? "Nothing is waiting" : "Tasks and promises to review"} emphasis={waiting > 0} />
        <SummaryCard label="AI runs recorded" value={String(runs.length)} note={runs.length === 0 ? "No runs yet" : `${failed} failed · latest 50`} />
        <SummaryCard label="Spent on AI today" value={formatCost(spentTodayMicro)} note={aiNote} />
      </div>

      {waiting === 0 ? (
        <section className="cp-glass rounded-3xl p-6">
          <h2 className="font-semibold">Waiting for your approval</h2>
          <p className="mt-2 text-sm text-ink-700">
            Nothing is waiting. New suggestions from your conversations appear here for approval, and only then become tasks or confirmed commitments.
          </p>
        </section>
      ) : (
        <div className="space-y-4">
          {proposedTasks.length > 0 && (
            <TaskList
              heading="Tasks waiting for your approval"
              description="Suggested from your conversations. Approving adds the task and confirms the commitment behind it."
              tasks={proposedTasks}
              today={today}
              tone="proposed"
            />
          )}
          <CommitmentApprovals commitments={commitments} />
        </div>
      )}

      <section aria-labelledby="agent-runs-heading" className="cp-glass rounded-3xl p-5">
        <h2 id="agent-runs-heading" className="font-semibold">
          Recent agent activity
        </h2>
        <p className="mt-1 text-sm text-ink-700">
          Every AI run ConvoPilot recorded: what it did, the model, how long it took, tokens and cost. No message content is kept here.
        </p>
        {runs.length === 0 ? (
          <p className="mt-4 text-sm text-ink-500">No AI runs yet. Analyze a conversation or draft a reply in Communication Studio and it will appear here.</p>
        ) : (
          <ul className="mt-3 divide-y divide-ink-200">
            {runs.map((run) => (
              <RunItem key={run.id} run={run} timeFormat={timeFormat} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function RunItem({ run, timeFormat }: { run: AgentRunView; timeFormat: Intl.DateTimeFormat }) {
  const ok = run.status === "succeeded";
  return (
    <li data-testid="agent-run" className="flex flex-wrap items-start justify-between gap-3 py-3">
      <div className="min-w-0">
        <p className="font-medium">
          {run.workflowLabel}{" "}
          <span className={`ml-1 rounded-full px-2 py-0.5 font-mono text-[11px] ${ok ? "bg-success-50 text-success" : "bg-error-50 text-error"}`}>
            {ok ? "succeeded" : "failed"}
          </span>
        </p>
        <p className="mt-0.5 flex flex-wrap gap-x-2 text-xs text-ink-500 [&>*+*]:before:mr-2 [&>*+*]:before:content-['·']">
          <span>{run.agent === "convopilot" ? "ConvoPilot" : run.agent}</span>
          <span>{timeFormat.format(new Date(run.createdAt))}</span>
          {run.model && <span>{run.model}</span>}
          <span>{formatDuration(run.durationMs)}</span>
          <span>
            {run.inputTokens.toLocaleString("en-US")} in / {run.outputTokens.toLocaleString("en-US")} out tokens
          </span>
          <span>{formatCost(run.costMicroUsd)}</span>
          {run.conversationId && run.conversationSubject && (
            <Link href={`/app/studio?c=${run.conversationId}`} className="text-route hover:underline">
              {run.conversationSubject}
            </Link>
          )}
        </p>
        {run.failure && <p className="mt-1 text-xs font-medium text-error">{run.failure}</p>}
      </div>
    </li>
  );
}
