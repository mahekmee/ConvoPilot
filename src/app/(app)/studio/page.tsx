import { WandSparkles } from "lucide-react";

import { MilestonePreview } from "@/components/dashboard/milestone-preview";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";

export const metadata = {
  title: "Communication Studio · ConvoPilot",
};

export default function StudioPage() {
  return (
    <>
      <PageHeader
        title="Communication Studio"
        description="Paste an email or thread, understand what the sender needs, and draft a reply in your own voice — with you approving anything that leaves the system."
        badge="Phase 2"
      />

      <EmptyState
        icon={WandSparkles}
        title="Thread import arrives in Phase 2"
        description="The editor, structured intent analysis, reply generation with tone controls, and saved draft revisions are the next milestone. No message can be sent from ConvoPilot in v0.1."
        action={<Badge tone="primary">Planned for Phase 2</Badge>}
      />

      <MilestonePreview
        phase="Phase 2"
        features={[
          {
            title: "Paste or upload a thread",
            description:
              "Paste text, or import .txt/.md/.eml files with provenance stored per message.",
          },
          {
            title: "Structured analysis",
            description:
              "Intent, main points, expected response, urgency, and risks — validated with Zod before storage.",
          },
          {
            title: "Draft with approval",
            description:
              "Tone and length controls, revisions, and copy-to-clipboard. Approval changes status only.",
          },
        ]}
      />
    </>
  );
}
