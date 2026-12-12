import { Tooltip as Primitive } from "radix-ui";
import type { ComponentProps, ReactNode } from "react";

interface ITooltipProps {
  content: ReactNode;
  side?: ComponentProps<typeof Primitive.Content>["side"];
  delayDuration?: number;
  children: ReactNode;
}

const Tooltip: React.FC<ITooltipProps> = (props) => {
  const { content, side = "top", delayDuration = 300, children } = props;

  return (
    <Primitive.Provider delayDuration={delayDuration}>
      <Primitive.Root>
        <Primitive.Trigger asChild>{children}</Primitive.Trigger>
        <Primitive.Portal>
          <Primitive.Content
            side={side}
            sideOffset={6}
            className="t-tooltip z-50 max-w-72 rounded-xl bg-primary px-2.5 py-1.5 text-[12px] text-on-primary shadow-lg"
          >
            {content}
          </Primitive.Content>
        </Primitive.Portal>
      </Primitive.Root>
    </Primitive.Provider>
  );
};

Tooltip.displayName = "Tooltip";
export default Tooltip;
