import { Database, LogOut, Settings as SettingsIcon, ShieldCheck, WandSparkles } from "lucide-react";
import { Suspense } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { PageSkeleton } from "@/components/ui/skeleton";
import { describeAiConfig } from "@/lib/ai/config";
import { signOutAction } from "@/lib/auth/actions";
import { requireUser } from "@/lib/auth/session";
import { describeSupabaseSetup } from "@/lib/config/env";

export const metadata = {
  title: "Settings · ConvoPilot",
};

export default function SettingsPage() {
  return (
    <Suspense fallback={<PageSkeleton cards={2} />}>
      <SettingsContent />
    </Suspense>
  );
}

async function SettingsContent() {
  const user = await requireUser();
  const ai = describeAiConfig();
  const supabase = describeSupabaseSetup();

  return (
    <>
      <PageHeader
        title="Settings"
        description="Account, workspace isolation, and provider configuration. This is a Phase 1 shell — editing profile details and invitations arrive later."
        badge="Shell"
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <SettingsIcon aria-hidden="true" className="size-4 text-muted" />
              <CardTitle>Account</CardTitle>
            </div>
            <CardDescription>The session ConvoPilot is using right now.</CardDescription>
          </CardHeader>
          <CardContent>
            <dl className="flex flex-col gap-3 text-sm">
              <div className="flex items-center justify-between gap-4">
                <dt className="text-muted">Name</dt>
                <dd className="font-medium text-foreground">{user.displayName}</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-muted">Email</dt>
                <dd className="truncate font-medium text-foreground">{user.email}</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-muted">Workspace</dt>
                <dd className="font-medium text-foreground">{user.workspaceName}</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-muted">Role</dt>
                <dd>
                  <Badge tone={user.role === "owner" ? "primary" : "neutral"}>
                    {user.role}
                  </Badge>
                </dd>
              </div>
            </dl>
          </CardContent>
          <CardFooter className="justify-between">
            <p className="text-xs text-muted">
              Sessions are validated server-side on every request.
            </p>
            <form action={signOutAction}>
              <Button type="submit" variant="secondary" size="sm">
                <LogOut aria-hidden="true" className="size-4" />
                Sign out
              </Button>
            </form>
          </CardFooter>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <ShieldCheck aria-hidden="true" className="size-4 text-muted" />
              <CardTitle>Workspace isolation</CardTitle>
            </div>
            <CardDescription>Tenant boundary for all user data.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm text-muted-strong">
            <p>
              Workspace ID:{" "}
              <code className="rounded bg-surface-strong px-1.5 py-0.5 font-mono text-xs">
                {user.workspaceId}
              </code>
            </p>
            <p>
              Every table carries <code className="font-mono text-xs">workspace_id</code>{" "}
              and Row Level Security scopes reads and writes to this workspace. Database
              clients in the app use your session, never the service-role key.
            </p>
            <p className="text-muted">
              Cross-workspace requests return 404 rather than 403 so record existence is
              not leaked.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <WandSparkles aria-hidden="true" className="size-4 text-muted" />
              <CardTitle>AI provider</CardTitle>
            </div>
            <CardDescription>
              Provider-agnostic layer; business logic never imports a provider SDK.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm">
            <div className="flex items-center justify-between gap-4">
              <span className="text-muted">Status</span>
              <Badge tone={ai.configured ? "success" : "warning"}>
                {ai.configured ? "configured" : "not configured"}
              </Badge>
            </div>
            {ai.configured ? (
              <>
                <div className="flex items-center justify-between gap-4">
                  <span className="text-muted">Provider</span>
                  <span className="font-mono text-xs">{ai.provider}</span>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <span className="text-muted">Model</span>
                  <span className="font-mono text-xs">{ai.model}</span>
                </div>
              </>
            ) : (
              <p className="text-muted">
                Set <code className="font-mono text-xs">AI_PROVIDER</code>,{" "}
                <code className="font-mono text-xs">AI_MODEL</code>, and{" "}
                <code className="font-mono text-xs">AI_API_KEY</code> (or use Ollama
                locally) in <code className="font-mono text-xs">.env.local</code>.
              </p>
            )}
            <p className="text-muted">
              Keys stay server-side. The API never returns them, and they are not part of
              any client bundle.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Database aria-hidden="true" className="size-4 text-muted" />
              <CardTitle>Supabase connection</CardTitle>
            </div>
            <CardDescription>Where authentication and data live.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm">
            <div className="flex items-center justify-between gap-4">
              <span className="text-muted">Status</span>
              <Badge tone={supabase.configured ? "success" : "warning"}>
                {supabase.configured ? "configured" : "incomplete"}
              </Badge>
            </div>
            {!supabase.configured ? (
              <ul className="list-inside list-disc text-muted">
                {supabase.missing.map((item) => (
                  <li key={item}>
                    <code className="font-mono text-xs">{item}</code>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted">
                Migrations live in{" "}
                <code className="font-mono text-xs">supabase/migrations/</code>. Apply them
                with <code className="font-mono text-xs">supabase db push</code>.
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
