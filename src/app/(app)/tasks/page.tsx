import { ListTodo } from "lucide-react";

import { MilestonePreview } from "@/components/dashboard/milestone-preview";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";

export const metadata = {
  title: "Tasks · ConvoPilot",
};

export default function TasksPage() {
  return (
    <>
      <PageHeader
        title="Tasks"
        description="Follow-ups and commitments in two directions: what you owe others and what they owe you. Agent proposals wait for your approval."
        badge="Phase 4"
      />

      <EmptyState
        icon={ListTodo}
        title="No tasks yet"
        description="Manual tasks and the commitment approval queue arrive in Phase 4. Ambiguous dates stay ambiguous until you confirm them."
        action={<Badge tone="primary">Planned for Phase 4</Badge>}
      />

      <MilestonePreview
        phase="Phase 4"
        features={[
          {
            title: "Manual task CRUD",
            description:
              "Title, status, priority, due date, and links to a contact, conversation, or commitment.",
          },
          {
            title: "Approval queue",
            description:
              "Extracted commitments enter as proposals with confidence and a source link — never as facts.",
          },
          {
            title: "Follow-up view",
            description:
              "Overdue indicators and a two-way view of promises made in each direction.",
          },
        ]}
      />
    </>
  );
}
