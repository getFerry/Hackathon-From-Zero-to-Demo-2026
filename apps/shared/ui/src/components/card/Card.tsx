import type { HTMLAttributes, ReactNode } from "react";
import classNames from "../../classnames";

type CardVariant = "default" | "muted" | "outline" | "dashed" | "ai";
type CardPadding = "none" | "sm" | "md";

const VARIANT: Record<CardVariant, string> = {
  default: "border-edge bg-surface shadow-xs",
  muted: "border-line bg-backdrop",
  outline: "border-line",
  dashed: "border-[1.5px] border-dashed border-edge-strong",
  ai: "border-ai-line bg-linear-to-br from-ai-from to-ai-to",
};

const PADDING: Record<CardPadding, string> = {
  none: "",
  sm: "px-4 py-3",
  md: "p-5",
};

interface ICardProps extends HTMLAttributes<HTMLElement> {
  children?: ReactNode;
  variant?: CardVariant;
  padding?: CardPadding;
  as?: "div" | "li" | "section" | "article";
}

const Card: React.FC<ICardProps> = (props) => {
  const { children, variant = "default", padding = "md", as: Tag = "div", className, ...rest } = props;
  return (
    <Tag className={classNames("rounded-4xl border text-ink", VARIANT[variant], PADDING[padding], className)} {...rest}>
      {children}
    </Tag>
  );
};

Card.displayName = "Card";
export default Card;
