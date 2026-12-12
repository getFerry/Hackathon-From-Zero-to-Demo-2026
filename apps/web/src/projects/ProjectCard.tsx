import type { ProjectDto } from "@app/dto";
import { ArchiveIcon, ArchiveRestoreIcon, FolderIcon, MoreHorizontalIcon } from "lucide-react";
import { Link } from "react-router";
import { BaseButton } from "@app/ui/components/button/BaseButton";
import { DropdownMenu, DropdownMenuItem } from "@app/ui/components/dropdown-menu/DropdownMenu";
import { StatusPill } from "./StatusPill";
import { formatDate, formatDay } from "./format";

interface ProjectCardProps {
  project: ProjectDto;
  onSetStatus: (status: ProjectDto["status"]) => void;
}

export function ProjectCard({ project, onSetStatus }: ProjectCardProps) {
  const closed = project.status === "archived";
  return (
    <div className="group relative">
      <Link
        to={`/projects/${project.id}`}
        className="flex h-36 flex-col gap-5 rounded-3xl border border-line bg-surface p-4 transition hover:border-edge-strong hover:shadow-sm"
      >
        <div className="flex items-start gap-3 pr-8">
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
      <div className="absolute top-3 right-3">
        <DropdownMenu
          align="end"
          className="w-48 rounded-2xl"
          trigger={
            <BaseButton variant="ghost" size="icon-sm" aria-label={`Options for ${project.name}`}>
              <MoreHorizontalIcon className="size-4 text-subtle" />
            </BaseButton>
          }
        >
          <DropdownMenuItem onSelect={() => onSetStatus(closed ? "draft" : "archived")}>
            {closed ? (
              <ArchiveRestoreIcon className="size-[15px] text-muted" />
            ) : (
              <ArchiveIcon className="size-[15px] text-muted" />
            )}
            {closed ? "Reopen project" : "Close project"}
          </DropdownMenuItem>
        </DropdownMenu>
      </div>
    </div>
  );
}
