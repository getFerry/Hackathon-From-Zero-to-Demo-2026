import type React from "react";
import { type ReactNode } from "react";
import classNames from "../../classnames";

interface IEmptyFallbackProps {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  size?: "xs" | "sm" | "md" | "lg";
  stretch?: boolean;
}

const SIZES = {
  xs: { gap: "gap-1.5", icon: "size-8 text-[13px]", title: "text-[12px] font-medium", description: "text-[12px]" },
  sm: { gap: "gap-2", icon: "size-11 text-base", title: "text-[13px] font-semibold", description: "text-[12px]" },
  md: { gap: "gap-3", icon: "size-15 text-xl", title: "text-md font-semibold", description: "text-[13px]" },
  lg: { gap: "gap-4", icon: "size-20 text-3xl", title: "text-lg font-semibold", description: "text-base" },
};

const EmptyFallback: React.FC<IEmptyFallbackProps> = ({
  icon,
  title,
  description,
  action,
  size = "md",
  stretch = false,
}: IEmptyFallbackProps) => {
  const s = SIZES[size];
  return (
    <div
      className={classNames(
        "flex flex-col text-center justify-center flex-1 items-center",
        s.gap,
        stretch && "h-full w-full",
      )}
    >
      {icon && (
        <div className={classNames("rounded-full flex items-center justify-center bg-edge/50 text-subtle", s.icon)}>
          {icon}
        </div>
      )}
      <h3 className={classNames("tracking-tight", s.title)}>{title}</h3>
      {description && <p className={classNames("text-muted", s.description)}>{description}</p>}
      {action}
    </div>
  );
};

EmptyFallback.displayName = "EmptyFallback";
export default EmptyFallback;
