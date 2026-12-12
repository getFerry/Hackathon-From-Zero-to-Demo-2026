import type { CreateProjectDto, ProjectDto, UpdateProjectDto } from "@app/dto";
import { useEffect, useState } from "react";
import { api } from "../lib/api";

/** Fetches on mount (and when `path` changes), so every screen shows fresh data after create/delete. A null path fetches nothing. */
export function useGet<T>(path: string | null) {
  const [state, setState] = useState<{ path: string | null; data?: T; error?: unknown }>({ path });
  const [reloads, setReloads] = useState(0);
  useEffect(() => {
    if (path === null) return;
    let live = true;
    api<T>(path).then(
      (data) => live && setState({ path, data }),
      (error) => live && setState({ path, error }),
    );
    return () => {
      live = false;
    };
  }, [path, reloads]);
  const current = state.path === path ? state : { path };
  return {
    data: current.data,
    error: current.error,
    isPending: path !== null && !current.data && !current.error,
    reload: () => setReloads((n) => n + 1),
  };
}

export const useProjects = () => useGet<ProjectDto[]>("/projects");
export const useProject = (id: string) => useGet<ProjectDto>(id ? `/projects/${id}` : null);

export const createProject = (body: CreateProjectDto) => api<ProjectDto>("/projects", { method: "POST", body });
export const deleteProject = (id: string) => api<void>(`/projects/${id}`, { method: "DELETE" });
export const updateProject = (id: string, body: UpdateProjectDto) =>
  api<ProjectDto>(`/projects/${id}`, { method: "PATCH", body });
