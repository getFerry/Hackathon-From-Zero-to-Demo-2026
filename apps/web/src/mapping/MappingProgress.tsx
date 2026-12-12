interface MappingProgressProps {
  /** Columns done in the other files. */
  other: number;
  /** Columns done in the file on screen. */
  current: number;
  total: number;
  files: number;
}

const percent = (part: number, total: number) => `${(100 * part) / Math.max(total, 1)}%`;

/** One bar for all files: the other files in a light colour, the file on screen in the strong one. */
export function MappingProgress({ other, current, total, files }: MappingProgressProps) {
  const done = other + current;
  const label = `${done} of ${total} columns done${files > 1 ? ` in ${files} files` : ""}`;
  return (
    <div className="mr-1.5 space-y-1.5">
      <p className="text-[12px] font-medium text-ink">{label}</p>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        className="flex h-1.5 w-full overflow-hidden rounded-full bg-soft"
      >
        <span className="bg-accent-glow transition-[width]" style={{ width: percent(other, total) }} />
        <span className="bg-accent transition-[width]" style={{ width: percent(current, total) }} />
      </div>
    </div>
  );
}
