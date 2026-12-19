"use client";

import Link from "next/link";
import { useEffect } from "react";

import { Button, buttonVariants } from "@/components/ui/button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Only the digest is logged: message content must never reach the console.
    console.error("Unhandled UI error", { digest: error.digest });
  }, [error.digest]);

  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-12">
      <div className="flex w-full max-w-md flex-col gap-4 rounded-[var(--radius-card)] border border-border bg-surface p-6 shadow-sm">
        <div className="flex flex-col gap-1">
          <h1 className="text-lg font-semibold text-foreground">Something went wrong</h1>
          <p className="text-sm text-muted">
            The page could not be rendered. Nothing was changed. Try again, or return to
            the dashboard.
          </p>
          {error.digest ? (
            <p className="mt-1 font-mono text-xs text-muted">Reference: {error.digest}</p>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-3">
          <Button onClick={reset}>Try again</Button>
          <Link href="/dashboard" className={buttonVariants({ variant: "secondary" })}>
            Go to dashboard
          </Link>
        </div>
      </div>
    </main>
  );
}
