import { MessagesSquare } from "lucide-react";

import { MilestonePreview } from "@/components/dashboard/milestone-preview";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";

export const metadata = {
  title: "Conversations · ConvoPilot",
};

export default function ConversationsPage() {
  return (
    <>
      <PageHeader
        title="Conversations"
        description="Stored imported threads, searchable and linked to the people involved. Raw messages are kept separate from anything the AI infers."
        badge="Phase 2"
      />

      <EmptyState
        icon={MessagesSquare}
        title="No conversations stored yet"
        description="Import lands with the Communication Studio. Provenance (paste, file, or API), direction, and timestamps are recorded per message."
        action={<Badge tone="primary">Planned for Phase 2</Badge>}
      />

      <MilestonePreview
        phase="Phase 2"
        features={[
          {
            title: "Provenance per message",
            description:
              "Each message records how it arrived and whether it was inbound or outbound.",
          },
          {
            title: "Keyword search",
            description:
              "Find threads by subject, participant, or message text; semantic search follows in Phase 3.",
          },
          {
            title: "Contact association",
            description:
              "Match the sender to an existing contact or create one without leaving the thread.",
          },
        ]}
      />
    </>
  );
}
