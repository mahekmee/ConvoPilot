import type { ReactNode } from "react";

import { Brand } from "@/components/dashboard/brand";

export interface AuthShellProps {
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function AuthShell({ title, description, children, footer }: AuthShellProps) {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
          <Brand />
          <span className="hidden text-xs font-medium uppercase tracking-[0.14em] text-muted sm:block">
            Human-in-the-loop by design
          </span>
        </div>
      </header>

      <main className="flex flex-1 items-start justify-center px-4 py-10 sm:items-center sm:py-14">
        <div className="flex w-full max-w-md flex-col gap-6">
          <div className="flex flex-col gap-1.5">
            <h1 className="text-2xl font-semibold tracking-[-0.02em] text-foreground">
              {title}
            </h1>
            <p className="text-sm text-muted">{description}</p>
          </div>
          {children}
          {footer ? <div className="text-sm text-muted">{footer}</div> : null}
        </div>
      </main>

      <footer className="px-4 pb-8 text-center text-xs text-muted">
        ConvoPilot reads, analyses, and drafts. Nothing is sent without your approval.
      </footer>
    </div>
  );
}
