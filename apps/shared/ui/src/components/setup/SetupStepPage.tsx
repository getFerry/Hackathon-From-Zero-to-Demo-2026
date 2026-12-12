import type { ReactNode } from "react";
import { Button } from "../button/Button";

interface ISetupStepPageProps {
  title: string;
  text: string;
  canContinue: boolean;
  onBack?: (() => void) | undefined;
  onNext: () => void;
  isLast: boolean;
  /** Spinner on the last step's button while it saves. */
  loading?: boolean;
  finishLabel?: string;
  children?: ReactNode;
}

const SetupStepPage: React.FC<ISetupStepPageProps> = (props) => {
  const { title, text, canContinue, onBack, onNext, isLast, loading, finishLabel = "Finish", children } = props;
  return (
    <section className={"flex min-h-0 flex-1 flex-col text-[12px] text-muted"}>
      <div className={"flex min-h-0 flex-1 flex-col"}>
        <h2 className={"text-[15px] font-semibold text-ink"}>{title}</h2>
        <p className={"mt-2"}>{text}</p>
        {children}
      </div>
      <div className={"flex shrink-0 items-center gap-3 pt-6"}>
        {onBack && (
          <Button variant="secondary" className={"rounded-full"} onClick={onBack} disabled={loading}>
            Back
          </Button>
        )}
        <div className={"ml-auto flex items-center gap-3"}>
          <Button
            variant="primary"
            className={"rounded-full"}
            disabled={!canContinue}
            loading={loading}
            onClick={onNext}
          >
            {isLast ? finishLabel : "Next"}
          </Button>
        </div>
      </div>
    </section>
  );
};

SetupStepPage.displayName = "SetupStepPage";
export default SetupStepPage;
