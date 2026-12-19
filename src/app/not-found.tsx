import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-12">
      <div className="flex w-full max-w-md flex-col gap-4 rounded-[var(--radius-card)] border border-border bg-surface p-6 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted">
          404
        </p>
        <h1 className="text-lg font-semibold text-foreground">Page not found</h1>
        <p className="text-sm text-muted">
          That route does not exist. The v0.1 MVP has Dashboard, Communication Studio,
          Contacts, Conversations, Tasks, and Settings.
        </p>
        <Link href="/dashboard" className={buttonVariants({ variant: "primary" })}>
          Go to dashboard
        </Link>
      </div>
    </main>
  );
}
