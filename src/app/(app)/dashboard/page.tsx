import {
  CircleCheck,
  Inbox,
  ListTodo,
  MessagesSquare,
  Users,
  WandSparkles,
} from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { StatCard } from "@/components/dashboard/stat-card";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { PageSkeleton } from "@/components/ui/skeleton";
import { requireUser } from "@/lib/auth/session";
import { getDashboardSummary, type DashboardSummary } from "@/lib/database/repositories/dashboard";
import { isAppError } from "@/lib/errors/app-error";

export const metadata = {
  title: "Dashboard · ConvoPilot",
};

export default function DashboardPage() {
  return (
    <Suspense fallback={<PageSkeleton cards={4} />}>
      <DashboardContent />
    </Suspense>
  );
}

async function DashboardContent() {
  const user = await requireUser();

  let summary: DashboardSummary | null = null;
  let errorMessage: string | null = null;

  try {
    summary = await getDashboardSummary(user.workspaceId);
  } catch (error) {
    errorMessage = isAppError(error)
      ? error.message
      : "Could not load your dashboard right now.";
  }

  const isEmpty =
    summary !== null &&
    summary.conversations === 0 &&
    summary.contacts === 0 &&
    summary.openTasks === 0;

  return (
    <>
      <PageHeader
        title={`Good to see you, ${user.displayName.split(" ")[0]}`}
        description={`Workspace: ${user.workspaceName}. This is the operational picture for your conversations, commitments, and follow-ups.`}
      />

      {errorMessage ? (
        <Alert
          tone="danger"
          title="Dashboard data unavailable"
          icon={<MessagesSquare aria-hidden="true" className="size-4" />}
        >
          {errorMessage} Check that the Supabase project is running and the Phase 1
          migration has been applied.
        </Alert>
      ) : null}

      {summary ? (
        <section aria-label="Key numbers" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Open tasks"
            value={summary.openTasks}
            hint={
              summary.overdueTasks > 0
                ? `${summary.overdueTasks} overdue`
                : "Nothing overdue"
            }
            icon={ListTodo}
            tone={summary.overdueTasks > 0 ? "danger" : "default"}
          />
          <StatCard
            label="Conversations"
            value={summary.conversations}
            hint="Imported threads in this workspace"
            icon={MessagesSquare}
          />
          <StatCard
            label="Contacts"
            value={summary.contacts}
            hint="People with relationship context"
            icon={Users}
          />
          <StatCard
            label="Drafts awaiting review"
            value={summary.drafts}
            hint="Nothing leaves the system without approval"
            icon={WandSparkles}
          />
        </section>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader>
            <CardTitle>What needs your attention</CardTitle>
            <CardDescription>
              Commitments and proposed tasks appear here once analysis lands in Phase 2.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isEmpty || !summary ? (
              <EmptyState
                icon={Inbox}
                title="Nothing to review yet"
                description="Import your first conversation in Phase 2 and ConvoPilot will surface intents, commitments, and reply drafts for approval."
              />
            ) : (
              <div className="flex flex-col gap-3 text-sm text-muted-strong">
                <p>
                  You have <strong>{summary.openTasks}</strong> open task
                  {summary.openTasks === 1 ? "" : "s"} and{" "}
                  <strong>{summary.proposedCommitments}</strong> proposed commitment
                  {summary.proposedCommitments === 1 ? "" : "s"} awaiting confirmation.
                </p>
                <p className="text-muted">
                  Task and commitment approval flows arrive in Phase 4; the counts above
                  are read live from your workspace.
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Foundation checklist</CardTitle>
            <CardDescription>Phase 1 status for this workspace.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm">
            {[
              "Supabase session and workspace loaded",
              "Row Level Security scoped to this workspace",
              "AI provider abstraction in place",
              "Five MVP screens navigable",
            ].map((item) => (
              <p key={item} className="flex items-start gap-2 text-muted-strong">
                <CircleCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-success" />
                {item}
              </p>
            ))}
            <p className="text-xs text-muted">
              Isolation is enforced by the migration&apos;s RLS policies; verifying it
              against a second account is still on the Phase 1 checklist.
            </p>
            <Link
              href="/settings"
              className={buttonVariants({ variant: "secondary", size: "sm" })}
            >
              Review settings
            </Link>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle>Quick actions</CardTitle>
            <Badge>Phase 2 next</Badge>
          </div>
          <CardDescription>
            The Communication Studio is the next milestone: paste a thread, analyse intent,
            and draft a reply for approval.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Link href="/studio" className={buttonVariants({ variant: "primary" })}>
            Open Communication Studio
          </Link>
          <Link href="/conversations" className={buttonVariants({ variant: "secondary" })}>
            Browse conversations
          </Link>
        </CardContent>
      </Card>
    </>
  );
}
