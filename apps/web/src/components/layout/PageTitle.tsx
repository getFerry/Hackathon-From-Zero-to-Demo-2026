import { ArrowLeftIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { BaseButton } from "@app/ui/components/button/BaseButton";
import classNames from "@app/ui/classnames";

interface IPageTitleProps {
  title: string;
  description?: ReactNode;
  badge?: ReactNode;
  actions?: ReactNode;
  tabs?: ReactNode;
  back?: { href: string; label: string };
  noIndent?: boolean;
}

const INDENT = "pl-(--page-title-indent,0px) transition-[padding] duration-200 ease-out motion-reduce:transition-none";

export function PageTitle({ title, description, badge, actions, tabs, back, noIndent }: IPageTitleProps) {
  const indent = !noIndent && INDENT;
  return (
    <header className="flex w-full flex-col gap-1.5">
      {back && (
        <div className={classNames("flex h-8 items-center", indent)}>
          <BaseButton asChild variant="ghost" size="sm" iconLeft={<ArrowLeftIcon />} className="w-fit">
            <Link to={back.href}>{back.label}</Link>
          </BaseButton>
        </div>
      )}
      <div className={classNames("flex flex-wrap items-start justify-between gap-4", !back && indent)}>
        <div className="space-y-1.5">
          <div className="flex min-h-8 flex-wrap items-center gap-2.5">
            <h1 className="text-[15px] font-semibold tracking-tight">{title}</h1>
            {badge}
          </div>
          {description && <p className="text-[12px] text-muted">{description}</p>}
        </div>
        {actions && <div className="flex min-h-8 flex-row items-center gap-1">{actions}</div>}
      </div>
      {tabs}
    </header>
  );
}
