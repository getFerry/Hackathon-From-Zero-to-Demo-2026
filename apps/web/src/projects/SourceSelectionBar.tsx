import { Trash2Icon } from "lucide-react";
import BottomBulkActions from "@app/ui/components/bottom-bulk-actions/BottomBulkActions";
import { ConfirmRemove } from "@app/ui/components/confirm-remove/ConfirmRemove";
import { deleteSource } from "./sources";

interface SourceSelectionBarProps {
  ids: string[];
  onClear: () => void;
  onRemoved: () => void;
}

export function SourceSelectionBar({ ids, onClear, onRemoved }: SourceSelectionBarProps) {
  const count = ids.length;
  return (
    <BottomBulkActions
      label={`${count} selected`}
      open={count > 0}
      onClear={onClear}
      actions={[
        {
          key: "remove",
          label: "Remove",
          icon: <Trash2Icon />,
          wrap: (button) => (
            <ConfirmRemove
              title={`Remove ${count} ${count === 1 ? "file" : "files"}?`}
              description="The files are removed from this project. Your originals stay untouched."
              remove={() => Promise.all(ids.map(deleteSource))}
              onRemoved={() => {
                onClear();
                onRemoved();
              }}
              trigger={button}
            />
          ),
        },
      ]}
    />
  );
}
