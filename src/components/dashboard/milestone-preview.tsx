import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export interface PlannedFeature {
  title: string;
  description: string;
}

export interface MilestonePreviewProps {
  phase: string;
  features: PlannedFeature[];
}

/** Honest "not built yet" panel: states what is planned instead of faking data. */
export function MilestonePreview({ phase, features }: MilestonePreviewProps) {
  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center gap-2">
          <CardTitle>Planned for {phase}</CardTitle>
          <Badge tone="neutral">Not implemented yet</Badge>
        </div>
        <CardDescription>
          This screen is part of the v0.1 five-screen MVP. Its data model and navigation
          exist now; the workflow below lands in {phase}.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {features.map((feature) => (
          <div
            key={feature.title}
            className="rounded-lg border border-border bg-surface-muted p-4"
          >
            <p className="text-sm font-medium text-foreground">{feature.title}</p>
            <p className="mt-1 text-sm text-muted">{feature.description}</p>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
