import { z } from "zod";

import { AppError } from "@/lib/errors/app-error";

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "Email is required.")
  .max(254, "Email is too long.")
  .pipe(z.email("Enter a valid email address."));

const passwordSchema = z
  .string()
  .min(8, "Use at least 8 characters.")
  .max(72, "Use 72 characters or fewer (Supabase's password limit).");

const displayNameSchema = z
  .string()
  .trim()
  .min(1, "Your name is required.")
  .max(80, "Keep your name under 80 characters.");

const workspaceNameSchema = z
  .string()
  .trim()
  .min(1, "Workspace name is required.")
  .max(80, "Keep the workspace name under 80 characters.");

export const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required."),
  next: z.string().optional(),
});

export const signUpSchema = z.object({
  displayName: displayNameSchema,
  workspaceName: workspaceNameSchema,
  email: emailSchema,
  password: passwordSchema,
});

export type SignInInput = z.infer<typeof signInSchema>;
export type SignUpInput = z.infer<typeof signUpSchema>;

/** Flattens a Zod error into one message per field so the UI can annotate inputs. */
export function formatFieldErrors(error: z.ZodError): Record<string, string> {
  const result: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? String(issue.path[0]) : "form";
    if (!(key in result)) {
      result[key] = issue.message;
    }
  }
  return result;
}

/** Parses a form submission, throwing a typed validation error when invalid. */
export function parseOrThrow<T>(schema: z.ZodType<T>, value: unknown): T {
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    throw AppError.validation("The submitted data is invalid.", formatFieldErrors(parsed.error));
  }
  return parsed.data;
}
