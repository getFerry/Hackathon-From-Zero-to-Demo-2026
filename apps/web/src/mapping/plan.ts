import type { SourceDto, SourceSide } from "../projects/sources";

export type MatchMode = "current" | "all";

/** Which files go into a run. Files without an item number and description column cannot. */
export function matchPlan(
  files: readonly SourceDto[],
  current: SourceDto | undefined,
  mode: MatchMode,
): Record<SourceSide, SourceDto[]> {
  const usable = files.filter((f) => f.runnable);
  const of = (side: SourceSide) => usable.filter((f) => f.side === side);
  if (mode === "all") return { old: of("old"), bc: of("bc") };
  // the file on screen for its side, every file of the other side
  const pick = (side: SourceSide) => (current?.side === side ? usable.filter((f) => f.id === current.id) : of(side));
  return { old: pick("old"), bc: pick("bc") };
}
