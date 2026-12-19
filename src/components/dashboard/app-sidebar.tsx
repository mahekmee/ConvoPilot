import { Suspense } from "react";

import { Brand } from "@/components/dashboard/brand";
import { SidebarNav } from "@/components/dashboard/sidebar-nav";
import { SidebarUser } from "@/components/dashboard/sidebar-user";
import { Skeleton } from "@/components/ui/skeleton";

export function AppSidebar() {
  return (
    <aside className="hidden border-r border-border bg-surface lg:flex lg:h-dvh lg:flex-col lg:sticky lg:top-0">
      <div className="px-4 py-5">
        <Brand />
      </div>
      <div className="flex-1 overflow-y-auto px-3 py-2">
        <SidebarNav />
      </div>
      <div className="border-t border-border p-3">
        <Suspense
          fallback={
            <div className="flex items-center gap-2.5 px-1" aria-hidden="true">
              <Skeleton className="size-8 rounded-full" />
              <div className="flex flex-col gap-1.5">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-3 w-16" />
              </div>
            </div>
          }
        >
          <SidebarUser />
        </Suspense>
      </div>
    </aside>
  );
}
