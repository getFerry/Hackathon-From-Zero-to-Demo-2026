import type { CSSProperties } from "react";

type Variant = "scan" | "twinkle" | "orbit" | "pulse";

const CORNERS = [0, 3, 12, 15];
const RING = [0, 1, 2, 3, 7, 11, 15, 14, 13, 12, 8, 4];

const DELAY: Record<Variant, (idx: number) => number | null> = {
  scan: (idx) => (idx % 4) * 150,
  twinkle: (idx) => ((idx * 7) % 16) * 75,
  orbit: (idx) => {
    const step = RING.indexOf(idx);
    return step === -1 ? null : step * 100;
  },
  pulse: (idx) => Math.round(Math.hypot((idx % 4) - 1.5, Math.floor(idx / 4) - 1.5) * 250),
};

export function Spinner({
  variant = "scan",
  rounded = true,
  label,
}: {
  variant?: Variant;
  rounded?: boolean;
  label?: string;
}) {
  return (
    <div className="t-matrix" data-variant={variant} role="status" aria-label={label ?? "Loading"}>
      {Array.from({ length: 16 }, (_, idx) => {
        const delay = DELAY[variant](idx);
        const className = rounded && CORNERS.includes(idx) ? "is-gap" : delay === null ? "is-still" : undefined;
        return <i key={idx} className={className} style={{ "--d": delay ?? 0 } as CSSProperties} />;
      })}
    </div>
  );
}
