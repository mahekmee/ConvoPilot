import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";

import { createServerSupabaseClient } from "@/lib/database/server";
import { AppError } from "@/lib/errors/app-error";
import type { WorkspaceRole } from "@/types/database";

export interface SessionUser {
  id: string;
  email: string;
  displayName: string;
  workspaceId: string;
  workspaceName: string;
  role: WorkspaceRole;
}

interface ProfileRow {
  id: string;
  email: string;
  display_name: string | null;
  workspace_id: string;
  role: WorkspaceRole;
  workspaces: { name: string } | null;
}

/**
 * Data Access Layer for the current user.
 *
 * The session is validated with Supabase (`getUser`, not `getSession`) and the
 * workspace comes from the `users` row, never from a client-supplied value.
 */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  // Auth depends on request cookies, so the page must render per request.
  // Without this, Next would try to prerender the dashboard at build time.
  await connection();
  const supabase = await createServerSupabaseClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return null;
  }

  const { data: profile, error: profileError } = await supabase
    .from("users")
    .select("id, email, display_name, workspace_id, role, workspaces(name)")
    .eq("id", user.id)
    .maybeSingle<ProfileRow>();

  if (profileError) {
    throw AppError.database("Could not load your workspace profile.", profileError);
  }

  if (!profile) {
    throw new AppError({
      code: "not_found",
      message:
        "No workspace profile exists for this account. Apply the Phase 1 migration and sign up again, or contact the workspace owner.",
    });
  }

  return {
    id: profile.id,
    email: profile.email,
    displayName: profile.display_name ?? profile.email.split("@")[0],
    workspaceId: profile.workspace_id,
    workspaceName: profile.workspaces?.name ?? "Workspace",
    role: profile.role,
  };
});

export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login");
  }
  return user;
}

export interface WorkspaceContext {
  user: SessionUser;
  workspaceId: string;
}

export async function requireWorkspace(): Promise<WorkspaceContext> {
  const user = await requireUser();
  return { user, workspaceId: user.workspaceId };
}
