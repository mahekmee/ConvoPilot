import { Database, ShieldCheck } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { describeSupabaseSetup } from "@/lib/config/env";

/**
 * Rendered instead of the dashboard when Supabase env vars are missing. Static by
 * design: no session read, so a fresh clone explains itself instead of crashing.
 */
export function SetupNotice() {
  const setup = describeSupabaseSetup();

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-12">
      <div className="flex flex-col gap-2">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted">
          ConvoPilot setup
        </p>
        <h1 className="text-2xl font-semibold tracking-[-0.02em]">
          Connect Supabase to finish setup
        </h1>
        <p className="text-sm text-muted">
          Authentication and workspace isolation run on Supabase, so the app needs a
          project URL and anon key before it can sign you in.
        </p>
      </div>

      <Alert
        tone="warning"
        icon={<Database aria-hidden="true" className="size-4" />}
        title="Missing configuration"
      >
        <ul className="list-inside list-disc">
          {setup.missing.map((item) => (
            <li key={item}>
              <code className="font-mono text-xs">{item}</code>
            </li>
          ))}
        </ul>
      </Alert>

      <Card>
        <CardHeader>
          <CardTitle>Local setup</CardTitle>
          <CardDescription>Two minutes with Docker and the Supabase CLI.</CardDescription>
        </CardHeader>
        <CardContent>
          <ol className="flex list-inside list-decimal flex-col gap-3 text-sm text-muted-strong">
            <li>
              Copy the template:{" "}
              <code className="font-mono text-xs">cp .env.example .env.local</code>
            </li>
            <li>
              Start local Supabase:{" "}
              <code className="font-mono text-xs">supabase start</code> (applies migrations
              from <code className="font-mono text-xs">supabase/migrations/</code>).
            </li>
            <li>
              Paste the printed <code className="font-mono text-xs">API URL</code> and{" "}
              <code className="font-mono text-xs">anon key</code> into{" "}
              <code className="font-mono text-xs">.env.local</code>.
            </li>
            <li>Restart the dev server, then create an account on /signup.</li>
          </ol>
        </CardContent>
      </Card>

      <p className="flex items-start gap-2 text-xs text-muted">
        <ShieldCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        The service-role key is never required by the app and never reaches the browser.
        Row Level Security scopes every record to your workspace.
      </p>
    </div>
  );
}
