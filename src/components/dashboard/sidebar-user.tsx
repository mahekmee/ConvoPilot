import { LogOut } from "lucide-react";

import { signOutAction } from "@/lib/auth/actions";
import { getSessionUser } from "@/lib/auth/session";

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

/** Streamed inside Suspense because it reads the session. */
export async function SidebarUser() {
  const user = await getSessionUser();

  if (!user) {
    return (
      <p className="px-3 text-xs text-muted">
        Session unavailable. Sign in again to continue.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2.5 px-1">
        <span
          aria-hidden="true"
          className="flex size-8 shrink-0 items-center justify-center rounded-full bg-surface-strong text-xs font-semibold text-muted-strong"
        >
          {initials(user.displayName)}
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-foreground">{user.displayName}</p>
          <p className="truncate text-xs text-muted">{user.workspaceName}</p>
        </div>
      </div>
      <form action={signOutAction}>
        <button
          type="submit"
          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-muted-strong transition-colors hover:bg-surface-strong hover:text-foreground"
        >
          <LogOut aria-hidden="true" className="size-4" />
          Sign out
        </button>
      </form>
    </div>
  );
}
