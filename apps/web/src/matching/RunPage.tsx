import { BaseButton } from "@app/ui/components/button/BaseButton";
import EmptyFallback from "@app/ui/components/empty-fallback/EmptyFallback";
import { Spinner } from "@app/ui/components/spinner/Spinner";
import { useState } from "react";
import { Link, useParams } from "react-router";
import { MatchingShell } from "./MatchingShell";
import { useRunStatus } from "./queries";
import { ResultsView } from "./ResultsView";
import { RunProgress } from "./RunProgress";

/** A run: progress while it matches, then the buckets with review and export. */
export function RunPage() {
  const { id = "", runId = "" } = useParams();
  const [version, setVersion] = useState(0);
  const { data: status, error } = useRunStatus(runId, version);

  return (
    <MatchingShell projectId={id} step="results">
      {error ? (
        <EmptyFallback
          title="Deze run bestaat niet meer"
          description="Runs staan alleen in het geheugen van de server. Na een herstart moet je de matching opnieuw starten."
          action={
            <BaseButton asChild variant="secondary" size="sm">
              <Link to={`/projects/${id}/matching`}>Nieuwe matching</Link>
            </BaseButton>
          }
        />
      ) : !status ? (
        <div className="flex justify-center py-12">
          <Spinner />
        </div>
      ) : status.status === "done" ? (
        <ResultsView
          runId={runId}
          counts={status.counts}
          warnings={status.warnings}
          version={version}
          onChanged={() => setVersion((n) => n + 1)}
        />
      ) : (
        <RunProgress status={status} />
      )}
    </MatchingShell>
  );
}
