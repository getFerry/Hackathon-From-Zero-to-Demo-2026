import {Ghost, Trash2Icon} from "lucide-react";
import { useState } from "react";
import { Button } from "@app/ui/components/button/Button";
import { CheckBox } from "@app/ui/components/checkbox/CheckBox";
import { ConfirmRemove } from "@app/ui/components/confirm-remove/ConfirmRemove";
import { deleteSource, SIDE_LABEL, type SourceDto } from "./sources";
import EmptyFallback from "@app/ui/components/empty-fallback/EmptyFallback";

export function UploadedFiles({ sources, onRemoved }: { sources: SourceDto[]; onRemoved: () => void }) {
  const [picked, setPicked] = useState<string[]>([]);
  const heading = `Uploaded · ${sources.length}`;
  if (sources.length === 0)
    return (
      <div className="space-y-2 flex-1 flex flex-col w-full h-full">
        <span className="flex h-8 items-center px-3 text-[12px] font-medium text-ink">{heading}</span>
        <EmptyFallback
            icon={<Ghost/>}
            stretch
            title={"Nothing uploaded yet"}
        />

      </div>
    );
  const ids = picked.filter((id) => sources.some((s) => s.id === id));
  const all = ids.length === sources.length;
  const toggle = (id: string) => setPicked(ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id]);

  return (
    <div className="space-y-2">
      <div className="flex h-8 items-center justify-between gap-2 px-3">
        <CheckBox
          size="sm"
          label={<span className="font-medium">{heading}</span>}
          checked={all ? true : ids.length > 0 ? "indeterminate" : false}
          onCheckedChange={() => setPicked(all ? [] : sources.map((s) => s.id))}
        />
        {ids.length > 0 && (
          <ConfirmRemove
            title={`Remove ${ids.length} ${ids.length === 1 ? "file" : "files"}?`}
            description="The files are removed from this project. Your originals stay untouched."
            remove={() => Promise.all(ids.map(deleteSource))}
            onRemoved={() => {
              setPicked([]);
              onRemoved();
            }}
            trigger={
              <Button variant="secondary" size="sm" iconLeft={<Trash2Icon />}>
                Remove {ids.length}
              </Button>
            }
          />
        )}
      </div>
      <ul className="space-y-2">
        {sources.map((source) => (
          <li key={source.id} className="flex items-center gap-3 rounded-card border border-line px-3 py-2 text-[12px]">
            <CheckBox
              size="sm"
              checked={ids.includes(source.id)}
              onCheckedChange={() => toggle(source.id)}
              aria-label={source.filename}
            />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="truncate text-ink">{source.filename}</span>
              <span className="text-subtle">{SIDE_LABEL[source.side]}</span>
            </span>
            <ConfirmRemove
              title={`Remove ${source.filename}?`}
              description="The file is removed from this project. Your original stays untouched."
              remove={() => deleteSource(source.id)}
              onRemoved={onRemoved}
              trigger={
                <Button variant="ghost" size="icon-sm" aria-label={`Remove ${source.filename}`} className="text-subtle hover:text-ink">
                  <Trash2Icon className="size-4" />
                </Button>
              }
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
