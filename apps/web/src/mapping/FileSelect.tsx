import { Select } from "@app/ui/components/select/Select";
import { SIDE_LABEL, type SourceDto } from "../projects/sources";

interface FileSelectProps {
  files: readonly SourceDto[];
  value: string;
  onChange: (fileId: string) => void;
}

export function FileSelect({ files, value, onChange }: FileSelectProps) {
  if (files.length < 2) return null;
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="text-[13px] font-medium text-body">File</span>
      <Select
        size="lg"
        label="File"
        placeholder="File"
        value={value}
        options={files.map((f) => ({ value: f.id, label: `${f.filename} · ${SIDE_LABEL[f.side]}` }))}
        onChange={onChange}
      />
    </div>
  );
}
