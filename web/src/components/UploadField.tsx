import { UploadIcon } from "lucide-react";
import { useId, useState } from "react";
import classNames from "../utils/classnames";

interface UploadFieldProps {
  title: string;
  accept?: string;
  onFile: (file: File) => void;
}

export function UploadField({ title, accept, onFile }: UploadFieldProps) {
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
        "flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed bg-surface px-6 py-10 text-center",
        dragging ? "border-accent bg-accent-soft" : "border-edge-strong",
      )}
    >
      <UploadIcon className="size-6 text-ink-faint" />
      <span className="text-sm font-medium">{title}</span>
      <span className="text-xs text-ink-muted">sleep een bestand hierheen of klik om te kiezen</span>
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
