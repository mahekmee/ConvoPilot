"use server";

import { redirect } from "next/navigation";

import { safeNextPath } from "@/lib/auth/redirects";
import type { AuthFormState } from "@/lib/auth/form-state";
import { getAppUrl } from "@/lib/config/env";
import { createServerSupabaseClient } from "@/lib/database/server";
import { isAppError } from "@/lib/errors/app-error";
import { logger } from "@/lib/logging/logger";
import {
  formatFieldErrors,
  signInSchema,
  signUpSchema,
} from "@/lib/validation/auth";

function failure(error: unknown, fallback: string): AuthFormState {
  if (isAppError(error)) {
    return { status: "error", message: error.message };
  }
  logger.error("auth.action_failed", { error });
  return { status: "error", message: fallback };
}

export async function signInAction(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = signInSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    next: formData.get("next") ?? undefined,
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Check the highlighted fields and try again.",
      fieldErrors: formatFieldErrors(parsed.error),
    };
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { error } = await supabase.auth.signInWithPassword({
      email: parsed.data.email,
      password: parsed.data.password,
    });

    if (error) {
      logger.warn("auth.sign_in_rejected", { reason: error.code ?? "unknown" });
      return { status: "error", message: "Email or password is incorrect." };
    }
  } catch (error) {
    return failure(error, "Could not sign you in. Please try again.");
  }

  redirect(safeNextPath(parsed.data.next));
}

export async function signUpAction(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = signUpSchema.safeParse({
    displayName: formData.get("displayName"),
    workspaceName: formData.get("workspaceName"),
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Check the highlighted fields and try again.",
      fieldErrors: formatFieldErrors(parsed.error),
    };
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase.auth.signUp({
      email: parsed.data.email,
      password: parsed.data.password,
      options: {
        emailRedirectTo: `${getAppUrl()}/auth/callback`,
        data: {
          display_name: parsed.data.displayName,
          workspace_name: parsed.data.workspaceName,
        },
      },
    });

    if (error) {
      logger.warn("auth.sign_up_rejected", { reason: error.code ?? "unknown" });
      if (error.code === "user_already_exists") {
        return {
          status: "error",
          message: "An account with this email already exists. Sign in instead.",
        };
      }
      return { status: "error", message: "Could not create your account. Please try again." };
    }

    if (!data.session) {
      return {
        status: "success",
        message:
          "Account created. Check your inbox for the confirmation link, then sign in.",
      };
    }
  } catch (error) {
    return failure(error, "Could not create your account. Please try again.");
  }

  redirect("/dashboard");
}

export async function signOutAction(): Promise<void> {
  const supabase = await createServerSupabaseClient();
  await supabase.auth.signOut();
  redirect("/login");
}
