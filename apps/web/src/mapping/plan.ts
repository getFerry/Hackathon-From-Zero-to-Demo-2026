import type { SourceDto } from "../projects/sources";
import type { MatchMode } from "./labels";

/** The old ERP files the automatic mapping goes through. */
export const matchPlan = (oldFiles: readonly SourceDto[], current: SourceDto | undefined, mode: MatchMode) =>
  mode === "all" ? [...oldFiles] : oldFiles.filter((f) => f.id === current?.id);
