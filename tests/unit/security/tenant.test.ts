import { describe, expect, it } from "vitest";

import { AppError } from "@/lib/errors/app-error";
import { assertWorkspaceAccess, filterByWorkspace } from "@/lib/security/tenant";

describe("tenant isolation", () => {
  const workspaceA = "11111111-1111-4111-8111-111111111111";
  const workspaceB = "22222222-2222-4222-8222-222222222222";

  it("allows records from the caller's workspace", () => {
    expect(() => assertWorkspaceAccess(workspaceA, workspaceA)).not.toThrow();
  });

  it("returns 404 (not 403) for another workspace's record", () => {
    try {
      assertWorkspaceAccess(workspaceB, workspaceA);
      expect.unreachable("expected a tenant guard failure");
    } catch (error) {
      expect(error).toBeInstanceOf(AppError);
      if (error instanceof AppError) {
        expect(error.code).toBe("not_found");
        expect(error.status).toBe(404);
        expect(error.message).not.toContain(workspaceB);
      }
    }
  });

  it("filters mixed rows down to the caller's workspace", () => {
    const rows = [
      { id: "a", workspace_id: workspaceA },
      { id: "b", workspace_id: workspaceB },
      { id: "c", workspace_id: workspaceA },
    ];

    expect(filterByWorkspace(rows, workspaceA).map((row) => row.id)).toEqual(["a", "c"]);
  });
});
