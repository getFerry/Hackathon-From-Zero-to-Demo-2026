import { CircleXIcon, FileSpreadsheetIcon, XIcon } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@app/ui/components/button/Button";
import { Select } from "@app/ui/components/select/Select";
import { Spinner } from "@app/ui/components/spinner/Spinner";
import { UploadField } from "@app/ui/components/upload-field/UploadField";
import { ApiError } from "../lib/api";
import {
  ACCEPT,
  acceptable,
  guessSide,
  SIDE_LABEL,
  SIDES,
  uploadSource,
  type SourceSide,
} from "./sources";

type ItemState = "pending" | "uploading" | "failed";
type Item = { key: string; file: File; side: SourceSide | ""; state: ItemState; reject: string | null };

const SIDE_OPTIONS = SIDES.map((value) => ({ value, label: SIDE_LABEL[value] }));
const uploadable = (item: Item) => !item.reject && (item.state === "pending" || item.state === "failed");

function UploadedItem({
  item,
  busy,
  fixed,
  onSide,
  onRemove,
}: {
  item: Item;
  busy: boolean;
  fixed: boolean;
  onSide: (side: SourceSide) => void;
  onRemove: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-card bg-backdrop px-4 py-3">
      <span className="flex size-7 shrink-0 items-center justify-center">
        {item.state === "uploading" ? (
          <Spinner />
        ) : item.state === "failed" || item.reject ? (
          <CircleXIcon className="size-5 text-danger" />
        ) : (
          <FileSpreadsheetIcon className="size-5 text-subtle" />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[12px] text-ink">{item.file.name}</span>
        {item.state === "failed" && <span className="text-[12px] text-danger-ink">Upload failed</span>}
      </span>
      {item.reject ? (
        <span className="text-[12px] text-danger-ink">{item.reject}</span>
      ) : fixed ? null : (
        <Select
          label={`Contents of ${item.file.name}`}
          value={item.side}
          options={SIDE_OPTIONS}
          placeholder="What is in it?"
          disabled={!uploadable(item) || busy}
          onChange={onSide}
        />
      )}
      {item.state !== "uploading" && (
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Remove ${item.file.name}`}
          disabled={busy}
          onClick={onRemove}
          className="text-subtle"
        >
          <XIcon className="size-4" />
        </Button>
      )}
    </div>
  );
}

/**
 * Drop files, then upload them into the project. With `side` every file comes from that system;
 * without it each file says which system it comes from.
 */
export function SourceUploader({
  projectId,
  side: fixedSide,
  onUploaded,
}: {
  projectId: string;
  side?: SourceSide;
  onUploaded: (failed: boolean) => void;
}) {
  const [items, setItems] = useState<Item[]>([]);
  const added = useRef(0);
  const busy = items.some((i) => i.state === "uploading");
  const ready = items.filter(uploadable);
  const missingSide = ready.some((i) => !i.side);

  const update = (key: string, patch: Partial<Item>) =>
    setItems((list) => list.map((i) => (i.key === key ? { ...i, ...patch } : i)));

  function add(files: FileList | null) {
    if (!files) return;
    const fresh = [...files].map<Item>((file) => ({
      key: `${file.name}-${(added.current += 1)}`,
      file,
      side: fixedSide ?? guessSide(file.name),
      state: "pending",
      reject: acceptable(file) ? null : "Use a CSV, TXT or XLSX file",
    }));
    setItems((list) => [...list, ...fresh]);
  }

  async function uploadAll() {
    let failed = false;
    for (const item of ready) {
      if (!item.side) continue;
      update(item.key, { state: "uploading" });
      try {
        await uploadSource(projectId, item.side, item.file);
        // uploaded: it moves from the tray to the project's file list
        setItems((list) => list.filter((i) => i.key !== item.key));
      } catch (error) {
        const reason = error instanceof ApiError ? error.problem.message : null;
        failed = true;
        update(item.key, { state: "failed", reject: reason });
      }
    }
    onUploaded(failed);
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <UploadField stretch onFiles={add} accept={ACCEPT} title={fixedSide ? `Drop the ${SIDE_LABEL[fixedSide]} export here` : "Drop your exports here"} browse="browse files" />
      {items.length > 0 && (
        <div className="flex max-h-56 shrink-0 flex-col gap-3 overflow-y-auto">
          {items.map((item) => (
            <UploadedItem
              key={item.key}
              item={item}
              busy={busy}
              fixed={fixedSide !== undefined}
              onSide={(side) => update(item.key, { side })}
              onRemove={() => setItems((list) => list.filter((i) => i.key !== item.key))}
            />
          ))}
        </div>
      )}
      {ready.length > 0 && (
        <div className="flex shrink-0 items-center justify-end gap-3">
          {missingSide && !busy && <span className="text-[12px] text-subtle">Choose what is in each file first.</span>}
          <Button variant="secondary" disabled={busy || missingSide} onClick={() => void uploadAll()}>
            {busy ? "Uploading…" : `Upload ${ready.length} ${ready.length === 1 ? "file" : "files"}`}
          </Button>
        </div>
      )}
    </div>
  );
}
