import { FolderIcon, PlusIcon } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { Alert } from "@app/ui/components/alert/Alert";
import { BaseButton } from "@app/ui/components/button/BaseButton";
import EmptyFallback from "@app/ui/components/empty-fallback/EmptyFallback";
import { Spinner } from "@app/ui/components/spinner/Spinner";
import SearchBar from "@app/ui/components/search-bar/SearchBar";
import { useToast } from "@app/ui/components/toast/Toast";
import { PageTitle } from "../components/layout/PageTitle";
import { ProjectCard } from "./ProjectCard";
import { ProjectSort } from "./ProjectSort";
import { updateProject, useProjects } from "./queries";
import { filterAndSort, type ProjectSortKey } from "./sort";

const NewProjectLink = ({ size }: { size?: "sm" }) => (
  <BaseButton asChild size={size} iconLeft={<PlusIcon />}>
    <Link to="/projects/new">New project</Link>
  </BaseButton>
);

export function ProjectsPage() {
  const { data: projects, error, isPending, reload } = useProjects();
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<ProjectSortKey>("newest");
  const visible = projects ? filterAndSort(projects, query, sort) : [];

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
          <PageTitle
            title="Projects"
            actions={
              <>
                <SearchBar
                  value={query}
                  onChange={setQuery}
                  label="Search projects"
                  placeholder="Search by name or client"
                  size="sm"
                />
                <ProjectSort value={sort} onChange={setSort} />
                <NewProjectLink size="sm" />
              </>
            }
          />
          {visible.length === 0 ? (
            <EmptyFallback size="sm" title="No matching projects" description="Try another search." />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {visible.map((project) => (
                <ProjectCard
                  key={project.id}
                  project={project}
                  onSetStatus={(status) => updateProject(project.id, { status }).then(reload, () => toast.error("Could not update the project"))}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </main>
  );
}
