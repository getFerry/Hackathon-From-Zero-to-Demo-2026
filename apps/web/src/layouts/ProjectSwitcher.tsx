import { CheckIcon, CircleDashedIcon, ChevronsUpDownIcon, LayoutGridIcon, PlusIcon, SettingsIcon } from "lucide-react";
import { Link, useParams } from "react-router";
import Avatar from "@app/ui/components/avatar/Avatar";
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@app/ui/components/dropdown-menu/DropdownMenu";
import { useProject, useProjects } from "../projects/queries";

/** Current project at the top of the project sidebar; opens to the other projects. */
/** `settings`: the list links to each project's settings, and the project-level shortcuts are left out. */
export function ProjectSwitcher({ settings = false }: { settings?: boolean }) {
  const { id = "" } = useParams();
  const { data: project } = useProject(id);
  const { data: projects } = useProjects();

  return (
    <DropdownMenu
      align="start"
      className="rounded-2xl"
      trigger={
        <button className="flex h-8 w-full min-w-0 cursor-pointer items-center gap-1.5 rounded-full pr-2.5 pl-2 text-left transition hover:bg-surface-hover">
          {project ? (
            <Avatar name={project.name} size="sm" />
          ) : (
            <span aria-hidden="true" className="flex size-6 shrink-0 items-center justify-center text-subtle">
              <CircleDashedIcon className="size-5" />
            </span>
          )}
          <span className="min-w-0 flex-1 truncate text-[12px] font-medium text-ink">{project?.name ?? "Select project"}</span>
          <ChevronsUpDownIcon className="size-3 shrink-0 text-faint" />
        </button>
      }
    >
      {project && !settings && (
        <>
          <DropdownMenuItem asChild>
            <Link to={`/projects/${id}/settings`}>
              <SettingsIcon className="size-[15px] text-muted" />
              Project settings
            </Link>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
        </>
      )}
      <DropdownMenuLabel>Projects</DropdownMenuLabel>
      {projects?.map((p) => (
        <DropdownMenuItem key={p.id} asChild>
          <Link to={settings ? `/projects/${p.id}/settings` : `/projects/${p.id}`} aria-current={p.id === id ? "page" : undefined}>
            <Avatar name={p.name} size="xs" className="-mx-[2.5px]" />
            <span className="min-w-0 flex-1 truncate">{p.name}</span>
            {p.id === id && <CheckIcon className="size-4 shrink-0 text-accent" />}
          </Link>
        </DropdownMenuItem>
      ))}
      {!settings && (
        <>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild>
            <Link to="/projects/new">
              <PlusIcon className="size-[15px] text-muted" />
              New project
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link to="/projects">
              <LayoutGridIcon className="size-[15px] text-muted" />
              All projects
            </Link>
          </DropdownMenuItem>
        </>
      )}
    </DropdownMenu>
  );
}
