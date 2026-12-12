import { Tabs as Primitive } from "radix-ui";
import { type ComponentProps, createContext, type ReactNode, useContext, useMemo } from "react";
import classNames from "../../classnames";

export const Tabs = Primitive.Root;

type TabsVariant = "line" | "pill";
type TabsSize = "sm" | "md" | "lg";

const StyleContext = createContext<{ variant: TabsVariant; size: TabsSize }>({ variant: "pill", size: "md" });

const LIST = {
  line: "gap-1",
  pill: "gap-1",
} as const;

const TRIGGER = {
  line: "rounded-xl text-muted hover:bg-surface-hover hover:text-ink focus-visible:outline-2 focus-visible:outline-accent data-[state=active]:bg-surface-hover data-[state=active]:text-ink",
  pill: "rounded-xl text-muted hover:bg-surface-hover hover:text-ink focus-visible:outline-2 focus-visible:outline-accent data-[state=active]:bg-surface-hover data-[state=active]:text-ink",
} as const;

const SIZE = {
  line: {
    sm: { base: "h-8 pl-3 text-[13px]", end: "pr-3", endWithTrailing: "pr-2" },
    md: { base: "h-8 pl-3 text-[13px]", end: "pr-3", endWithTrailing: "pr-2" },
    lg: { base: "h-8 pl-3 text-[13px]", end: "pr-3", endWithTrailing: "pr-2" },
  },
  pill: {
    sm: { base: "h-8 pl-3 text-[13px]", end: "pr-3", endWithTrailing: "pr-2" },
    md: { base: "h-8 pl-3 text-[13px]", end: "pr-3", endWithTrailing: "pr-2" },
    lg: { base: "h-8 pl-3 text-[13px]", end: "pr-3", endWithTrailing: "pr-2" },
  },
} as const;

const BADGE = {
  sm: "h-4.5 min-w-4.5 text-[10px]",
  md: "h-5 min-w-5 text-[12px]",
  lg: "h-6 min-w-6 text-[12px]",
} as const;

export function TabsList({
  className,
  variant = "pill",
  size = "md",
  ...props
}: ComponentProps<typeof Primitive.List> & { variant?: TabsVariant; size?: TabsSize }) {
  const style = useMemo(() => ({ variant, size }), [variant, size]);
  return (
    <StyleContext.Provider value={style}>
      <Primitive.List className={classNames("flex", LIST[variant], className)} {...props} />
    </StyleContext.Provider>
  );
}

export function TabsTrigger({
  className,
  children,
  trailing,
  ...props
}: ComponentProps<typeof Primitive.Trigger> & { trailing?: ReactNode }) {
  const { variant, size } = useContext(StyleContext);
  return (
    <Primitive.Trigger
      className={classNames(
        "flex cursor-pointer flex-row items-center gap-2 font-medium outline-none",
        TRIGGER[variant],
        SIZE[variant][size].base,
        trailing === undefined ? SIZE[variant][size].end : SIZE[variant][size].endWithTrailing,
        className,
      )}
      {...props}
    >
      {trailing === undefined ? (
        children
      ) : (
        <>
          {children}
          <span
            className={classNames(
              "inline-flex items-center justify-center rounded-full bg-edge/70 px-1.5 font-medium text-muted tabular-nums",
              BADGE[size],
            )}
          >
            {trailing}
          </span>
        </>
      )}
    </Primitive.Trigger>
  );
}

export function TabsContent({ className, ...props }: ComponentProps<typeof Primitive.Content>) {
  return <Primitive.Content className={classNames("pt-4 outline-none", className)} {...props} />;
}
