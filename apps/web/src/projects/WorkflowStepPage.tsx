import EmptyFallback from "@app/ui/components/empty-fallback/EmptyFallback";

/** Stand-in until the step's real screen lands. */
export function WorkflowStepPage({ title }: { title: string }) {
  return <EmptyFallback title={title} description="Coming soon." />;
}
