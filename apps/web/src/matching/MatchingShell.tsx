import { BaseButton } from "@app/ui/components/button/BaseButton";
import { ArrowLeftIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { PageTitle } from "../components/layout/PageTitle";
import { useProject } from "../projects/queries";
import type { Step } from "./labels";
import { Stepper } from "./Stepper";

/** The frame of every matching screen: back to the project, title, and where the user is in the flow. */
export function MatchingShell({ projectId, step, children }: { projectId: string; step: Step; children: ReactNode }) {
  const { data: project } = useProject(projectId);
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-5 p-5 md:p-8">
      <BaseButton asChild variant="ghost" size="sm" iconLeft={<ArrowLeftIcon />} className="w-fit">
        <Link to={`/projects/${projectId}`}>{project?.name ?? "Project"}</Link>
      </BaseButton>
      <PageTitle
        title="Artikelmatching"
        description="Koppel de artikelen van het oude ERP aan Business Central. Een mens bevestigt elke koppeling."
      />
      <Stepper current={step} />
      {children}
    </main>
  );
}
