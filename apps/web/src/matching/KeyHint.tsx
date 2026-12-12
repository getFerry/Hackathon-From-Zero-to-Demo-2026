/** The shortcut key of a button, drawn in the button's own colour so it works on every variant. */
export function KeyHint({ children }: { children: string }) {
  return (
    <kbd className="rounded-md border border-current px-1 font-mono text-[10px] leading-4 opacity-60">{children}</kbd>
  );
}
