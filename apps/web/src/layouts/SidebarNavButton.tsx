import type { LucideIcon } from "lucide-react";
import { Link } from "react-router";
import classNames from "@app/ui/classnames";

export function SidebarNavButton({
  href,
  label,
  icon: Icon,
  currentIcon,
  current,
}: {
  href: string;
  label: string;
  icon: LucideIcon;
  currentIcon?: LucideIcon;
  current: boolean;
}) {
  const Shown = current && currentIcon ? currentIcon : Icon;
  return (
    <Link
      to={href}
      aria-current={current ? "page" : undefined}
      className={classNames(
        "flex h-8 items-center gap-2.5 rounded-xl border border-transparent px-3 text-[13px] font-medium transition",
        current ? "bg-edge/70 text-ink" : "text-ink hover:bg-surface-hover",
      )}
    >
      <Shown className={classNames("size-4 shrink-0", current ? "text-ink" : "text-subtle")} />
      <span className="min-w-0 flex-1 truncate">{label}</span>
    </Link>
  );
}
