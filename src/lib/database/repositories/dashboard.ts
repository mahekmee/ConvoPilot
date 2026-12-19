import { createServerSupabaseClient } from "@/lib/database/server";
import { AppError } from "@/lib/errors/app-error";

export interface DashboardSummary {
  openTasks: number;
  overdueTasks: number;
  proposedTasks: number;
  conversations: number;
  contacts: number;
  drafts: number;
  proposedCommitments: number;
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Aggregates the dashboard counters.
 *
 * Every query filters by `workspace_id` explicitly (D4: repositories always scope
 * the tenant) even though RLS enforces the same boundary.
 */
export async function getDashboardSummary(workspaceId: string): Promise<DashboardSummary> {
  const supabase = await createServerSupabaseClient();
  const today = todayIso();

  const [tasks, overdue, proposedTasks, conversations, contacts, drafts, commitments] =
    await Promise.all([
      supabase
        .from("tasks")
        .select("id", { count: "exact", head: true })
        .eq("workspace_id", workspaceId)
        .is("deleted_at", null)
        .in("status", ["todo", "in_progress"]),
      supabase
        .from("tasks")
        .select("id", { count: "exact", head: true })
        .eq("workspace_id", workspaceId)
        .is("deleted_at", null)
        .in("status", ["todo", "in_progress"])
        .lt("due_date", today),
      supabase
        .from("tasks")
        .select("id", { count: "exact", head: true })
        .eq("workspace_id", workspaceId)
        .is("deleted_at", null)
        .eq("origin", "proposed")
        .in("status", ["todo", "in_progress"]),
      supabase
        .from("conversations")
        .select("id", { count: "exact", head: true })
        .eq("workspace_id", workspaceId)
        .is("deleted_at", null),
      supabase
        .from("contacts")
        .select("id", { count: "exact", head: true })
        .eq("workspace_id", workspaceId)
        .is("deleted_at", null),
      supabase
        .from("drafts")
        .select("id", { count: "exact", head: true })
        .eq("workspace_id", workspaceId)
        .is("deleted_at", null)
        .eq("status", "draft"),
      supabase
        .from("commitments")
        .select("id", { count: "exact", head: true })
        .eq("workspace_id", workspaceId)
        .is("deleted_at", null)
        .eq("status", "proposed"),
    ]);

  const results = {
    tasks,
    overdue,
    proposedTasks,
    conversations,
    contacts,
    drafts,
    commitments,
  };

  for (const [name, result] of Object.entries(results)) {
    if (result.error) {
      throw AppError.database(
        "Could not load dashboard counts.",
        Object.assign(new Error(`${name}: ${result.error.message}`), {
          code: result.error.code,
        }),
      );
    }
  }

  return {
    openTasks: tasks.count ?? 0,
    overdueTasks: overdue.count ?? 0,
    proposedTasks: proposedTasks.count ?? 0,
    conversations: conversations.count ?? 0,
    contacts: contacts.count ?? 0,
    drafts: drafts.count ?? 0,
    proposedCommitments: commitments.count ?? 0,
  };
}
