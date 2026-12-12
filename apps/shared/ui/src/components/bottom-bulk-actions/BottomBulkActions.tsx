import { XIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "../button/Button";

export interface BulkAction {
  key: string;
  label: string;
  icon: ReactNode;
  onClick?: () => void;
  wrap?: (button: ReactNode) => ReactNode;
}

interface IBottomBulkActionsProps {
  label: string;
  open: boolean;
  onClear: () => void;
  actions: readonly BulkAction[];
  className?: string;
}

/** The bar that floats at the foot of a list while rows are selected. */
const BottomBulkActions: React.FC<IBottomBulkActionsProps> = ({ label, open, onClear, actions, className }) => {
  if (!open) return null;
  return (
    <div className={className ?? "sticky bottom-6 z-30 -mt-5.5 h-0"}>
      <div className="absolute inset-x-0 bottom-0 mx-auto flex h-14 w-fit max-w-full items-center gap-2 rounded-full border border-edge bg-backdrop pr-2.5 pl-5 shadow-sm">
        <span className="min-w-0 flex-1 truncate text-[12px] font-medium text-ink">{label}</span>
        {actions.map((action) => (
          <span key={action.key}>
            {(action.wrap ?? ((button) => button))(
              <Button variant="secondary" size="sm" iconLeft={action.icon} onClick={action.onClick}>
                {action.label}
              </Button>,
            )}
          </span>
        ))}
        <Button shape="circle" size="icon" variant="ghost" className="rounded-full" aria-label="Dismiss" onClick={onClear}>
          <XIcon />
        </Button>
      </div>
    </div>
  );
};

BottomBulkActions.displayName = "BottomBulkActions";
export default BottomBulkActions;
