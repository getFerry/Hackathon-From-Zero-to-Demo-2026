import { Dialog as Primitive } from "radix-ui";
import type { ComponentProps } from "react";
import classNames from "../../classnames";

export const Dialog = Primitive.Root;
export const DialogTrigger = Primitive.Trigger;
export const DialogClose = Primitive.Close;

const SIZE = {
  sm: "top-1/2 left-1/2 w-[min(440px,calc(100%-32px))] -translate-x-1/2 -translate-y-1/2 rounded-4xl",
  md: "top-1/2 left-1/2 w-[min(560px,calc(100%-32px))] -translate-x-1/2 -translate-y-1/2 rounded-4xl",
  lg: "top-1/2 left-1/2 w-[min(860px,calc(100%-32px))] -translate-x-1/2 -translate-y-1/2 rounded-4xl",
  // Under md it reads as a page of its own: edge to edge, no rounding.
  xl: "top-1/2 left-1/2 w-[min(1200px,calc(100%-32px))] -translate-x-1/2 -translate-y-1/2 rounded-4xl max-md:top-0 max-md:left-0 max-md:h-dvh max-md:w-full max-md:translate-x-0 max-md:translate-y-0 max-md:rounded-none",
  sheet: "inset-y-0 right-0 w-[min(560px,100vw)]",
} as const;

export function DialogContent({
  size = "md",
  noAnimate = false,
  className,
  onInteractOutside,
  ...props
}: ComponentProps<typeof Primitive.Content> & { size?: keyof typeof SIZE; noAnimate?: boolean }) {
  return (
    <Primitive.Portal>
      <Primitive.Overlay className={classNames("fixed inset-0 z-40 bg-zinc-900/40", !noAnimate && "t-modal-overlay")} />
      <Primitive.Content
        aria-describedby={undefined}
        className={classNames(
          "fixed z-50 max-h-dvh overflow-y-auto bg-surface text-ink shadow-2xl outline-none",
          size !== "sheet" && !noAnimate && "t-modal",
          SIZE[size],
          className,
        )}
        onInteractOutside={(event) => {
          if (event.target instanceof Element && event.target.closest("[data-toaster]")) event.preventDefault();
          onInteractOutside?.(event);
        }}
        {...props}
      />
    </Primitive.Portal>
  );
}

export function DialogTitle({ className, ...props }: ComponentProps<typeof Primitive.Title>) {
  return (
    <Primitive.Title
      className={classNames("text-[15px] font-semibold tracking-tight break-words", className)}
      {...props}
    />
  );
}

export function DialogDescription({ className, ...props }: ComponentProps<typeof Primitive.Description>) {
  return <Primitive.Description className={classNames("text-[12px] text-muted", className)} {...props} />;
}

export function DialogFooter({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={classNames("flex flex-wrap items-center gap-2.5 border-t border-edge px-6 py-4", className)}
      {...props}
    />
  );
}
