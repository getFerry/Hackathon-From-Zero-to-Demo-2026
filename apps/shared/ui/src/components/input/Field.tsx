import { type ReactNode, useId } from "react";
import classNames from "../../classnames";

export function Field({
  label,
  aside,
  hint,
  error,
  children,
}: {
  label: string;
  aside?: ReactNode;
  hint?: string | undefined;
  error?: string | undefined;
  children: (props: { "aria-invalid": true | undefined; "aria-describedby": string | undefined }) => ReactNode;
}) {
  const noteId = useId();
  const note = error ?? hint;
  return (
    <label className="block space-y-1.5">
      <span className="flex justify-between text-[12px] font-medium">
        {label}
        {aside}
      </span>
      {children({ "aria-invalid": error ? true : undefined, "aria-describedby": note ? noteId : undefined })}
      {note && (
        <span id={noteId} className={classNames("block text-[12px]", error ? "text-danger-ink" : "text-subtle")}>
          {note}
        </span>
      )}
    </label>
  );
}
