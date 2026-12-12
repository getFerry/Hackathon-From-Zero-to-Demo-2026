import { UploadIcon } from "lucide-react";
import { useId, useState } from "react";

export function UploadField({ title, accept, onFile }: {
  title: string; accept?: string; onFile: (file: File) => void;
}) {
  const id = useId();
  const [dragging, setDragging] = useState(false);
  return (
    <label
      htmlFor={id}
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault(); setDragging(false);
        const file = e.dataTransfer.files[0];
        if (file) onFile(file);
      }}
      className={`flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed px-6 py-10 text-center ${
        dragging ? "border-blue-500 bg-blue-50" : "border-slate-300"
      }`}
    >
      <UploadIcon className="size-6 text-slate-400" />
      <span className="text-sm font-medium">{title}</span>
      <span className="text-xs text-slate-500">sleep een bestand of klik om te kiezen</span>
      <input id={id} type="file" accept={accept} className="sr-only"
        onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = ""; }} />
    </label>
  );
}
