import { FolderIcon, PlusIcon } from "lucide-react";
import { Link } from "react-router";
import { Alert } from "@app/ui/components/alert/Alert";
import { BaseButton } from "@app/ui/components/button/BaseButton";
import EmptyFallback from "@app/ui/components/empty-fallback/EmptyFallback";
import { Spinner } from "@app/ui/components/spinner/Spinner";
import { StatusPill } from "./StatusPill";
import { formatDate, formatDay } from "./format";
import { useProjects } from "./queries";

const NewProjectLink = ({ size }: { size?: "sm" }) => (
  <BaseButton asChild size={size} iconLeft={<PlusIcon />}>
    <Link to="/projects/new">New project</Link>
  </BaseButton>
);

export function ProjectsPage() {
  const { data: projects, error, isPending } = useProjects();

  return (
    <main className="mx-auto flex h-full min-h-0 w-full max-w-5xl min-w-0 flex-1 flex-col p-5 md:p-8">
      {isPending && (
        <div className="m-auto">
          <Spinner />
        </div>
      )}
      {!!error && <Alert tone="danger">Could not load your projects.</Alert>}
      {projects?.length === 0 && (
        <EmptyFallback
          title="No projects yet"
          description="A project holds the data you migrate for one client."
          icon={<FolderIcon />}
          action={<NewProjectLink />}
        />
      )}
      {projects && projects.length > 0 && (
        <div className="flex flex-1 flex-col space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <h1 className="text-[15px] font-semibold tracking-tight">Projects</h1>
            <NewProjectLink size="sm" />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {projects.map((project) => (
              <Link
                key={project.id}
                to={`/projects/${project.id}`}
                className="group relative flex h-36 flex-col gap-5 rounded-3xl border border-line bg-surface p-4 transition hover:border-edge-strong hover:shadow-sm"
              >
                <div className="flex items-start gap-3">
                  <FolderIcon className="mt-0.5 size-5 shrink-0 text-subtle" />
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-[13px] font-medium">{project.name}</span>
                    <p className="truncate text-[12px] text-faint">{project.client}</p>
                  </div>
                </div>
                <div className="flex min-w-0 flex-1 items-end justify-between gap-2 text-[12px] text-subtle">
                  <span className="truncate">
                    {project.deadline ? `Due ${formatDay(project.deadline)}` : formatDate(project.createdAt)}
                  </span>
                  <StatusPill status={project.status} />
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </main>
  );
}
