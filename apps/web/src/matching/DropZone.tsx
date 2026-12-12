import classNames from "@app/ui/classnames";
import { UploadIcon } from "lucide-react";
import { useId, useState } from "react";

interface DropZoneProps {
  title: string;
  hint: string;
  accept?: string;
  onFile: (file: File) => void;
}

export function DropZone({ title, hint, accept, onFile }: DropZoneProps) {
  const id = useId();
  const [dragging, setDragging] = useState(false);
  return (
    <label
      htmlFor={id}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        const file = e.dataTransfer.files[0];
        if (file) onFile(file);
      }}
      className={classNames(
        "flex cursor-pointer flex-col items-center gap-2 rounded-3xl border-2 border-dashed px-6 py-8 text-center transition",
        "focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent",
        dragging ? "border-accent bg-accent-soft" : "border-edge-strong bg-surface hover:bg-backdrop",
      )}
    >
      <UploadIcon className="size-5 text-subtle" aria-hidden="true" />
      <span className="text-[13px] font-medium text-ink">{title}</span>
      <span className="text-[12px] text-muted">{hint}</span>
      <input
        id={id}
        type="file"
        accept={accept}
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onFile(file);
          e.target.value = "";
        }}
      />
    </label>
  );
}
