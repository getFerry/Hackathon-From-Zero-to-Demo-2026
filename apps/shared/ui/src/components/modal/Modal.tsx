import type { ReactNode } from "react";
import { Dialog, DialogContent } from "../dialog/Dialog";

export function Modal({
  open,
  onOpenChange,
  size = "md",
  noAnimate = false,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  size?: "sm" | "md" | "lg" | "xl" | "sheet";
  noAnimate?: boolean;
  children?: ReactNode;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size={size} noAnimate={noAnimate} className={" flex-1 flex no-scrollbar"}>
        {children}
      </DialogContent>
    </Dialog>
  );
}
