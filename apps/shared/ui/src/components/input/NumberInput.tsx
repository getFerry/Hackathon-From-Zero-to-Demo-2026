import { type ComponentProps, useState } from "react";
import classNames from "../../classnames";

type NumberInputProps = Omit<
  ComponentProps<"input">,
  "value" | "onChange" | "maxLength"
> & {
  length?: number;
  value: string;
  onChange: (value: string) => void;
  invalid?: boolean;
};

const NumberInput = ({
  length = 6,
  value,
  onChange,
  invalid,
  className,
  ...props
}: NumberInputProps) => {
  const [focused, setFocused] = useState(false);
  const active = Math.min(value.length, length - 1);

  return (
    <div
      className={classNames(
        "relative flex gap-2",
        invalid && "number-input-shake",
        className,
      )}
    >
      {Array.from({ length }, (_, i) => (
        <span
          key={i}
          aria-hidden="true"
          className={classNames(
            "flex h-12 min-w-0 flex-1 items-center justify-center rounded-control border bg-surface font-mono text-xl font-medium tabular-nums",
            invalid
              ? "border-danger text-danger-ink"
              : focused && i === active
                ? "border-accent ring-1 ring-accent"
                : "border-edge-strong",
          )}
        >
          {value[i] ? (
            <span key={`${i}-${value[i]}`} className="number-input-digit">
              {value[i]}
            </span>
          ) : (
            focused &&
            i === active && (
              <span className="number-input-caret h-5 w-px bg-ink" />
            )
          )}
        </span>
      ))}
      <input
        {...props}
        value={value}
        onChange={(event) =>
          onChange(event.target.value.replace(/\D/g, "").slice(0, length))
        }
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={length}
        aria-invalid={invalid || undefined}
        spellCheck={false}
        data-1p-ignore
        data-lpignore="true"
        data-bwignore
        className="absolute inset-0 size-full cursor-text text-base opacity-0"
      />
    </div>
  );
};

NumberInput.displayName = "NumberInput";
export default NumberInput;
