import type { ReactNode } from "react";

import { AppSidebar } from "@/components/dashboard/app-sidebar";
import { MobileHeader } from "@/components/dashboard/mobile-header";
import { SetupNotice } from "@/components/dashboard/setup-notice";
import { isSupabaseConfigured } from "@/lib/config/env";

export default function AppLayout({ children }: { children: ReactNode }) {
  if (!isSupabaseConfigured()) {
    return <SetupNotice />;
  }

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[260px_minmax(0,1fr)]">
      <AppSidebar />
      <div className="flex min-h-dvh flex-col">
        <MobileHeader />
        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-10">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-8">{children}</div>
        </main>
      </div>
    </div>
  );
}
