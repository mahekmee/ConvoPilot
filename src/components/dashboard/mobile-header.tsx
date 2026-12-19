"use client";

import { Menu, X } from "lucide-react";
import { useState } from "react";

import { Brand } from "@/components/dashboard/brand";
import { SidebarNav } from "@/components/dashboard/sidebar-nav";

export function MobileHeader() {
  const [open, setOpen] = useState(false);

  return (
    <div className="lg:hidden">
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border bg-surface/95 px-4 py-3 backdrop-blur">
        <Brand />
        <button
          type="button"
          aria-label="Open navigation"
          aria-expanded={open}
          aria-controls="mobile-navigation"
          onClick={() => setOpen(true)}
          className="flex size-10 items-center justify-center rounded-lg text-muted-strong hover:bg-surface-strong"
        >
          <Menu aria-hidden="true" className="size-5" />
        </button>
      </header>

      {open ? (
        <div className="fixed inset-0 z-40">
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => setOpen(false)}
            className="absolute inset-0 bg-foreground/40"
          />
          <div
            id="mobile-navigation"
            className="absolute inset-y-0 left-0 flex w-[min(18rem,85vw)] flex-col border-r border-border bg-surface shadow-xl"
          >
            <div className="flex items-center justify-between px-4 py-4">
              <Brand />
              <button
                type="button"
                aria-label="Close navigation"
                onClick={() => setOpen(false)}
                className="flex size-9 items-center justify-center rounded-lg text-muted-strong hover:bg-surface-strong"
              >
                <X aria-hidden="true" className="size-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 py-2">
              <SidebarNav onNavigate={() => setOpen(false)} />
            </div>
            <p className="border-t border-border px-4 py-3 text-xs text-muted">
              Account settings and sign out live in Settings.
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
