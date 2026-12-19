import { AuthShell } from "@/components/auth/auth-shell";
import { SetupNotice } from "@/components/dashboard/setup-notice";
import { isSupabaseConfigured } from "@/lib/config/env";

import { SignUpForm } from "./signup-form";

export const metadata = {
  title: "Create account · ConvoPilot",
};

export default function SignUpPage() {
  if (!isSupabaseConfigured()) {
    return <SetupNotice />;
  }

  return (
    <AuthShell
      title="Create your ConvoPilot account"
      description="Each account gets its own isolated workspace. Everything the agent proposes waits for your approval."
    >
      <SignUpForm />
    </AuthShell>
  );
}
