import { UploadIcon } from "lucide-react";

import { type ReactNode, useId, useState } from "react";
import classNames from "../../classnames";

export function UploadField({
  onFiles,
  accept,
  multiple = true,
  title,
  browse,
  children,
  stretch,
}: {
  onFiles: (files: FileList | null) => void;
  accept?: string;
  multiple?: boolean;
  title: string;
  browse: string;
  children?: ReactNode;
  stretch?: boolean;
}) {
  const inputId = useId();
  const [dragging, setDragging] = useState(false);

  return (
    <label
      htmlFor={inputId}
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        onFiles(event.dataTransfer.files);
      }}
      className={classNames(
        "flex cursor-pointer flex-col items-center gap-2 rounded-card border-[1.5px] border-dashed px-5 py-6 text-center transition-colors",
        dragging ? "border-accent bg-accent-soft" : "border-edge-strong",
        stretch && "min-w-0 min-h-0 flex-1 justify-center",
      )}
    >
      <span
        aria-hidden="true"
        className={classNames(
          "flex size-10 items-center justify-center rounded-full",
          dragging ? "bg-accent-glow text-accent-ink" : "bg-soft text-faint",
        )}
      >
        <UploadIcon className="size-5 " />
      </span>
      <span className="text-[13px] font-medium text-ink">{title}</span>
      <span className="text-[12px] text-muted">
        or <span className="font-medium text-accent-ink">{browse}</span>
      </span>
      {children}
      <input
        id={inputId}
        type="file"
        multiple={multiple}
        accept={accept}
        className="sr-only"
        onChange={(event) => {
          onFiles(event.target.files);
          event.target.value = "";
        }}
      />
    </label>
  );
}
