interface MappingProgressProps {
  done: number;
  total: number;
}

export function MappingProgress({ done, total }: MappingProgressProps) {
  const label = `${done} of ${total} fields done`;
  return (
    <div className="mr-1.5 space-y-1.5">
      <p className="text-[12px] font-medium text-ink">{label}</p>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        className="flex h-1.5 w-full rounded-full bg-soft"
      >
        <span
          className="rounded-full bg-accent transition-[width]"
          style={{ width: `${(100 * done) / Math.max(total, 1)}%` }}
        />
      </div>
    </div>
  );
}
