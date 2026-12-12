import { ChevronDownIcon } from "lucide-react";
import { type ReactNode, useState } from "react";
import { Button } from "../button/Button";
import classNames from "../../classnames";

interface INavSectionProps {
  title: string;
  children: ReactNode;
  /** In the folded sidebar: a short line in place of the title, the icons only. */
  collapsed?: boolean;
}

export const NavSection: React.FC<INavSectionProps> = (props) => {
  const [isOpen, setIsOpen] = useState(true);
  const { title, children, collapsed = false } = props;
  if (collapsed) {
    return (
      <div className="flex flex-col gap-1 mb-8">
        <div aria-hidden="true" className="flex h-4 w-8 items-center justify-center">
          <span className="h-px w-4 bg-edge" />
        </div>
        <section aria-label={title} className="flex flex-col gap-0.5">
          {children}
        </section>
      </div>
    );
  }
  return (
    <div className={"flex flex-col gap-1 mb-8"}>
      <Button
        size={"icon-sm"}
        variant={"bare"}
        className={"cursor-pointer"}
        onClick={() => {
          setIsOpen((prev) => !prev);
        }}
      >
        <div className={"flex flex-row text-faint justify-between items-center min-w-0 flex-1 max-h-fit px-3"}>
          <span className={"text-[12px] tracking-wide"}>{title}</span>
          <ChevronDownIcon
            className={classNames("size-3 transition-rotation duration-300", isOpen ? "" : "rotate-90")}
          />
        </div>
      </Button>
      {isOpen && <section className={classNames("flex flex-col gap-0.5 w-full transition-scale")}>{children}</section>}
    </div>
  );
};

NavSection.displayName = "NavSection";
