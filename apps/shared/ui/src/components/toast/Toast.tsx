import {
  CircleCheckIcon,
  InfoIcon,
  CircleAlertIcon,
  XIcon,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { create } from "zustand";
import classNames from "../../classnames";

type ToastKind = "success" | "error" | "info";

type ToastItem = {
  id: string;
  kind: ToastKind;
  title: string;
  description?: string | undefined;
};

type ToastStore = {
  items: ToastItem[];
  add: (item: Omit<ToastItem, "id">) => void;
  remove: (id: string) => void;
};

const useToastStore = create<ToastStore>((set) => ({
  items: [],
  add: (item) =>
    set((state) => ({
      items: [...state.items, { ...item, id: crypto.randomUUID() }],
    })),
  remove: (id) =>
    set((state) => ({ items: state.items.filter((item) => item.id !== id) })),
}));

const show = (kind: ToastKind) => (title: string, description?: string) =>
  useToastStore.getState().add({ kind, title, description });

export const toast = {
  success: show("success"),
  error: show("error"),
  info: show("info"),
};

export function useToast() {
  return toast;
}

const CLOSE_MS = 250;

const KIND = {
  success: { icon: CircleCheckIcon, color: "text-success", duration: 4000 },
  error: { icon: CircleAlertIcon, color: "text-danger", duration: 8000 },
  info: { icon: InfoIcon, color: "text-accent", duration: 4000 },
} as const;

function ToastCard({ item }: { item: ToastItem }) {
  const remove = useToastStore((state) => state.remove);
  const [open, setOpen] = useState(false);
  const { icon: Icon, color, duration } = KIND[item.kind];

  const close = useCallback(() => {
    setOpen(false);
    window.setTimeout(() => remove(item.id), CLOSE_MS);
  }, [item.id, remove]);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setOpen(true));
    const timer = window.setTimeout(close, duration);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, [close, duration]);

  return (
    <div
      role={item.kind === "error" ? "alert" : "status"}
      className={classNames(
        "t-toast pointer-events-auto flex w-full items-start gap-3 rounded-xl border border-edge bg-surface p-3.5 shadow-lg",
        open && "is-open",
      )}
    >
      <Icon className={classNames("mt-px size-5 shrink-0", color)} />
      <div className="min-w-0 flex-1 space-y-0.5">
        <p className="text-[12px] font-semibold text-ink">{item.title}</p>
        {item.description && (
          <p className="text-[12px] text-muted">{item.description}</p>
        )}
      </div>
      <button
        type="button"
        aria-label={"Close"}
        onClick={close}
        className="flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-subtle hover:bg-soft"
      >
        <XIcon className="size-4" />
      </button>
    </div>
  );
}

export function Toaster() {
  const items = useToastStore((state) => state.items);

  return (
    <div
      data-toaster
      className="pointer-events-none fixed inset-x-0 top-4 z-[60] flex flex-col items-center gap-2 px-4"
    >
      <div className="flex w-[min(420px,100%)] flex-col gap-2">
        {items.map((item) => (
          <ToastCard key={item.id} item={item} />
        ))}
      </div>
    </div>
  );
}
