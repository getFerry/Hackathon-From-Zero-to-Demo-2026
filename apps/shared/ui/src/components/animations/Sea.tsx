import classNames from "../../classnames";

const W = 1440;
const H = 240;
const COUNT = 16;

function line(y: number, amplitude: number, wavelength: number) {
  const half = wavelength / 2;
  const halves = Math.ceil((W + wavelength) / half);
  return `M0 ${y}q${half / 2} ${-amplitude} ${half} 0${` t${half} 0`.repeat(halves - 1)}`;
}

const SWELLS = Array.from({ length: COUNT }, (_, i) => {
  const t = i / (COUNT - 1);
  const k = (i * 97) % 5;
  return {
    d: line(40 + t * t * 190, 2 + t * 6, 360 + k * 60),
    k,
    opacity: 0.05 + t * 0.12,
  };
});

export function Sea({ className }: { className?: string }) {
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      focusable="false"
      className={classNames("sea dark:opacity-40", className)}
    >
      {SWELLS.map((swell) => (
        <path
          key={swell.d}
          className={`sea-line sea-w${swell.k}`}
          d={swell.d}
          fill="none"
          stroke="var(--color-accent)"
          strokeOpacity={swell.opacity}
          strokeWidth="1"
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </svg>
  );
}
