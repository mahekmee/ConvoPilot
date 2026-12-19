import { Suspense } from "react";

import { AuthShell } from "@/components/auth/auth-shell";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { SetupNotice } from "@/components/dashboard/setup-notice";
import { isSupabaseConfigured } from "@/lib/config/env";

import { LoginForm } from "./login-form";

export const metadata = {
  title: "Sign in · ConvoPilot",
};

interface LoginPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default function LoginPage({ searchParams }: LoginPageProps) {
  if (!isSupabaseConfigured()) {
    return <SetupNotice />;
  }

  return (
    <AuthShell
      title="Sign in to ConvoPilot"
      description="Your conversations, commitments, and follow-ups in one workspace."
      footer={
        <span>
          MVP v0.1 · <Badge tone="neutral">Foundation</Badge>
        </span>
      }
    >
      <Suspense fallback={<LoginFormSkeleton />}>
        <LoginFormBoundary searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}

async function LoginFormBoundary({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const error = typeof params.error === "string" ? params.error : undefined;
  const next = typeof params.next === "string" ? params.next : undefined;

  const notice =
    error === "confirmation_failed"
      ? "That confirmation link is invalid or has expired. Sign in, or create the account again."
      : error === "missing_code"
        ? "The confirmation link was incomplete. Try signing in; if that fails, sign up again."
        : undefined;

  return <LoginForm next={next} notice={notice} />;
}

function LoginFormSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true">
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-11 w-full" />
      <span className="sr-only">Loading sign-in form…</span>
    </div>
  );
}
