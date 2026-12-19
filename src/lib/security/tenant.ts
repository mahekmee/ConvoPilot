import { AppError } from "@/lib/errors/app-error";

/**
 * Tenant guard for records loaded outside a workspace-filtered query.
 *
 * Cross-tenant access returns 404 (not 403) so the API does not confirm that
 * another workspace's record exists (SECURITY.md §3).
 */
export function assertWorkspaceAccess(
  recordWorkspaceId: string,
  currentWorkspaceId: string,
): void {
  if (recordWorkspaceId !== currentWorkspaceId) {
    throw AppError.notFound("The requested resource was not found.");
  }
}

/** Applies the workspace filter to a list of rows and returns the matching ones. */
export function filterByWorkspace<T extends { workspace_id: string }>(
  rows: T[],
  currentWorkspaceId: string,
): T[] {
  return rows.filter((row) => row.workspace_id === currentWorkspaceId);
}
