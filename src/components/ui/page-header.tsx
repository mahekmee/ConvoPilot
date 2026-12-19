import type { ReactNode } from "react";

import { Badge } from "@/components/ui/badge";

export interface PageHeaderProps {
  title: string;
  description: string;
  badge?: string;
  action?: ReactNode;
}

export function PageHeader({ title, description, badge, action }: PageHeaderProps) {
  return (
    <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-foreground">
            {title}
          </h1>
          {badge ? <Badge tone="primary">{badge}</Badge> : null}
        </div>
        <p className="max-w-2xl text-sm text-muted">{description}</p>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </header>
  );
}
