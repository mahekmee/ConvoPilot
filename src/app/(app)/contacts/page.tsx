import { Users } from "lucide-react";

import { MilestonePreview } from "@/components/dashboard/milestone-preview";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";

export const metadata = {
  title: "Contacts · ConvoPilot",
};

export default function ContactsPage() {
  return (
    <>
      <PageHeader
        title="Contacts"
        description="The people behind your conversations: company, role, relationship context, and a timeline of everything you have discussed."
        badge="Phase 3"
      />

      <EmptyState
        icon={Users}
        title="No contacts yet"
        description="Saving a sender as a contact arrives with the Phase 3 relationship-memory milestone. Every fact will carry provenance and stay editable."
        action={<Badge tone="primary">Planned for Phase 3</Badge>}
      />

      <MilestonePreview
        phase="Phase 3"
        features={[
          {
            title: "Contact CRUD",
            description: "Name, email, company, role, relationship context, and notes.",
          },
          {
            title: "Relationship timeline",
            description:
              "Linked conversations, drafts, tasks, and commitments in one chronological view.",
          },
          {
            title: "Source-linked memory",
            description:
              "Extracted facts start as proposals with confidence and a link to the source message.",
          },
        ]}
      />
    </>
  );
}
