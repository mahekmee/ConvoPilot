/**
 * Hand-written row types for the Phase 1 schema (`supabase/migrations/0001_*.sql`).
 * Regenerate with `supabase gen types typescript` once the CLI is linked; until
 * then these stay the single source of truth for repository queries.
 */

export type WorkspaceRole = "owner" | "member";
export type ConversationSourceType = "email" | "linkedin" | "manual" | "other";
export type MessageDirection = "inbound" | "outbound";
export type MessageProvenance = "paste" | "file" | "api" | "manual";
export type DraftStatus = "draft" | "approved" | "discarded";
export type CommitmentOwner = "me" | "them";
export type CommitmentStatus = "proposed" | "active" | "completed" | "dismissed";
export type TaskStatus = "todo" | "in_progress" | "done" | "cancelled";
export type TaskPriority = "low" | "medium" | "high" | "urgent";
export type TaskOrigin = "manual" | "proposed";
export type MemoryKind = "fact" | "preference" | "context";
export type EmbeddingOwnerType =
  | "contact"
  | "conversation"
  | "message"
  | "memory"
  | "relationship_note";

export interface UserRow {
  id: string;
  workspace_id: string;
  email: string;
  display_name: string | null;
  role: WorkspaceRole;
  writing_style_profile: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface WorkspaceRow {
  id: string;
  name: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface ContactRow {
  id: string;
  workspace_id: string;
  company_id: string | null;
  full_name: string;
  email: string | null;
  role: string | null;
  relationship_context: string | null;
  last_interaction_at: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface ConversationRow {
  id: string;
  workspace_id: string;
  contact_id: string | null;
  subject: string | null;
  source_type: ConversationSourceType;
  source_metadata: Record<string, unknown>;
  last_message_at: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface TaskRow {
  id: string;
  workspace_id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  due_date: string | null;
  contact_id: string | null;
  conversation_id: string | null;
  commitment_id: string | null;
  origin: TaskOrigin;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}
