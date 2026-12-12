import type { ProjectDto } from "@app/dto";

export type ProjectSortKey = "newest" | "oldest" | "name" | "deadline";

export const SORTS: ProjectSortKey[] = ["newest", "oldest", "name", "deadline"];

export const SORT_LABEL: Record<ProjectSortKey, string> = {
  newest: "Newest first",
  oldest: "Oldest first",
  name: "Name (A–Z)",
  deadline: "Deadline",
};

const COMPARE: Record<ProjectSortKey, (a: ProjectDto, b: ProjectDto) => number> = {
  newest: (a, b) => b.createdAt.localeCompare(a.createdAt),
  oldest: (a, b) => a.createdAt.localeCompare(b.createdAt),
  name: (a, b) => a.name.localeCompare(b.name),
  // no deadline sorts last
  deadline: (a, b) => (a.deadline ?? "9999").localeCompare(b.deadline ?? "9999"),
};

export function filterAndSort(projects: ProjectDto[], query: string, sort: ProjectSortKey): ProjectDto[] {
  const needle = query.trim().toLowerCase();
  return projects
    .filter((p) => !needle || `${p.name} ${p.client}`.toLowerCase().includes(needle))
    .sort(COMPARE[sort]);
}
