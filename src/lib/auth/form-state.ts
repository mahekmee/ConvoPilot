export type AuthFormStatus = "idle" | "error" | "success";

export interface AuthFormState {
  status: AuthFormStatus;
  message?: string;
  fieldErrors?: Record<string, string>;
}

export const initialAuthFormState: AuthFormState = { status: "idle" };
