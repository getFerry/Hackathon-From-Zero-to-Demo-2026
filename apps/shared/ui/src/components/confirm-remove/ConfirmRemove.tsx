import { type ReactNode, useState, useTransition } from "react";
import { Alert } from "../alert/Alert";
import { Button } from "../button/Button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
  DialogTrigger,
} from "../dialog/Dialog";

/**
 * A remove action behind a confirmation dialog. `trigger` is the button that opens it;
 * `remove` does the request and throws when it fails; on success the dialog closes and `onRemoved` runs.
 */
export function ConfirmRemove({
  title,
  description,
  confirmLabel = "Remove",
  trigger,
  open: controlledOpen,
  onOpenChange,
  remove,
  onRemoved,
}: {
  title: string;
  description: ReactNode;
  confirmLabel?: string;
  /** Omit when `open` is controlled, e.g. from a context menu. */
  trigger?: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  remove: () => Promise<unknown>;
  onRemoved: () => void;
}) {
  const [ownOpen, setOwnOpen] = useState(false);
  const open = controlledOpen ?? ownOpen;
  const setOpen = onOpenChange ?? setOwnOpen;
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();

  function confirm() {
    startTransition(async () => {
      try {
        await remove();
      } catch {
        setFailed(true);
        return;
      }
      setOpen(false);
      onRemoved();
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) setFailed(false);
        setOpen(next);
      }}
    >
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent size="sm">
        <div className="space-y-4 px-6 pt-5.5 pb-5">
          <div className="space-y-1.5">
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </div>
          {failed && <Alert tone="danger">Could not remove it. Try again.</Alert>}
        </div>
        <DialogFooter className="justify-end">
          <DialogClose asChild>
            <Button variant="secondary">Cancel</Button>
          </DialogClose>
          <Button variant="danger" loading={pending} onClick={confirm}>
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
