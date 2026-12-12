import { PROJECT_TEXT_MAX } from "@app/dto";
import { ArchiveIcon, DatabaseIcon, FileTextIcon, UploadIcon, WandSparklesIcon, XIcon } from "lucide-react";
import { type ChangeEvent, useState, useTransition } from "react";
import { useNavigate } from "react-router";
import { Alert } from "@app/ui/components/alert/Alert";
import { Button } from "@app/ui/components/button/Button";
import { DatePicker, toISODate } from "@app/ui/components/date-picker/DatePicker";
import { Field } from "@app/ui/components/input/Field";
import { Input } from "@app/ui/components/input/Input";
import SetupSidebar, { type IStep, StepProgressBar } from "@app/ui/components/setup/SetupSidebar";
import SetupStepPage from "@app/ui/components/setup/SetupStepPage";
import { useToast } from "@app/ui/components/toast/Toast";
import { ApiError } from "../lib/api";
import { ProfileStep } from "./ProfileStep";
import { createProject, updateProject } from "./queries";
import { UploadStep } from "./UploadStep";
import { SIDE_HINT, useSources, type SourceSide } from "./sources";

const UPLOAD_TITLE: Record<SourceSide, string> = {
  old: "Upload old ERP files",
  bc: "Upload Business Central config files",
};

const STEPS: IStep[] = [
  { id: "details", title: "Project details", description: "Name, client and deadline", icon: <FileTextIcon /> },
  { id: "erp", title: "Target ERP", description: "Where the data goes", icon: <DatabaseIcon /> },
  { id: "old", title: UPLOAD_TITLE.old, description: "Your current article export", icon: <ArchiveIcon /> },
  { id: "bc", title: UPLOAD_TITLE.bc, description: "The item list to match against", icon: <UploadIcon /> },
  { id: "profile", title: "Check the files", description: "What we found in them", icon: <WandSparklesIcon /> },
];

const UPLOAD_SIDE: Record<2 | 3, SourceSide> = { 2: "old", 3: "bc" };

type Values = { name: string; client: string; deadline: string };
const DETAIL_FIELDS = ["name", "client", "deadline"] as const;

/** Full-page project setup: the steps on the left, the current step on the right. */
export function NewProjectPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [step, setStep] = useState(0);
  const [values, setValues] = useState<Values>({ name: "", client: "", deadline: "" });
  const [error, setError] = useState<unknown>();
  const [pending, startTransition] = useTransition();
  // the project exists from the ERP step on; the steps after it work on this id
  const [projectId, setProjectId] = useState("");
  const { data: sources, reload } = useSources(projectId);
  const uploaded = sources ?? [];
  const has = (side: SourceSide) => uploaded.some((s) => s.side === side);
  const problem = error instanceof ApiError ? error.problem : undefined;
  const errors = problem?.errors ?? {};
  const isLast = step === STEPS.length - 1;

  function finish() {
    startTransition(async () => {
      try {
        await updateProject(projectId, { status: "active" });
        toast.success("Project created");
        navigate(`/projects/${projectId}`, { replace: true });
      } catch {
        toast.error("Could not finish the setup. Try again.");
      }
    });
  }

  function onChange(event: ChangeEvent<HTMLInputElement>) {
    const { name, value } = event.currentTarget;
    setValues((current) => ({ ...current, [name]: value }));
  }

  function create() {
    if (projectId) return setStep(2);
    setError(undefined);
    startTransition(async () => {
      try {
        const project = await createProject({
          name: values.name,
          client: values.client,
          deadline: values.deadline || null,
          targetErp: "business_central",
        });
        setProjectId(project.id);
        setStep(2);
      } catch (err) {
        setError(err);
        // a rejected field lives on the first step
        if (err instanceof ApiError && DETAIL_FIELDS.some((field) => err.problem.errors?.[field])) setStep(0);
      }
    });
  }

  return (
    <div className="relative flex h-dvh flex-row bg-backdrop p-2 max-md:p-0 lg:p-3">
      <div className="hidden h-full w-1/4 min-w-56 flex-col px-5 py-10 lg:flex">
        <span className="mb-2 text-xl font-bold">New project</span>
        <p className="text-[13px] text-faint">A few details and your project is ready.</p>
        <SetupSidebar steps={STEPS} activeId={STEPS[step]!.id} />
      </div>

      <div className="relative flex min-h-0 min-w-0 flex-1 flex-col rounded-3xl border border-edge bg-surface max-md:rounded-none max-md:border-0">
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-5 sm:p-8 lg:p-10">
          <div className="mb-5 pr-10 lg:hidden">
            <StepProgressBar current={step} total={STEPS.length} />
          </div>
          {step === 0 ? (
            <SetupStepPage
              title="Project details"
              text="Name the project and say who it is for. The deadline is optional."
              canContinue={!!values.name.trim() && !!values.client.trim()}
              onNext={() => setStep(1)}
              isLast={false}
            >
              <div className="mt-6 max-w-lg space-y-4.5">
                <TextField
                  label="Project name"
                  name="name"
                  value={values.name}
                  onChange={onChange}
                  placeholder="Franky customers"
                  error={errors.name}
                  autoFocus
                />
                <TextField
                  label="Client"
                  name="client"
                  value={values.client}
                  onChange={onChange}
                  placeholder="Franky Heftrucks"
                  error={errors.client}
                />
                <Field label="Deadline" error={errors.deadline}>
                  {(aria) => (
                    <DatePicker
                      value={values.deadline}
                      onChange={(deadline) => setValues((current) => ({ ...current, deadline }))}
                      min={toISODate(new Date())}
                      placeholder="No deadline"
                      {...aria}
                    />
                  )}
                </Field>
              </div>
            </SetupStepPage>
          ) : step === 1 ? (
            <SetupStepPage
              title="Target ERP"
              text="Choose the system the cleaned data is migrated to."
              canContinue
              onBack={projectId ? undefined : () => setStep(0)}
              onNext={create}
              isLast={false}
              loading={pending}
            >
              <fieldset className="mt-6 max-w-lg space-y-2">
                <legend className="sr-only">Target ERP</legend>
                <label className="flex cursor-pointer items-center gap-3 rounded-[10px] border-[1.5px] border-accent bg-accent-wash px-3.5 py-3">
                  <input type="radio" name="targetErp" defaultChecked className="accent-accent" />
                  <span className="text-[12px] font-semibold text-ink">Business Central</span>
                </label>
                <label className="flex items-center gap-3 rounded-[10px] border border-dashed border-edge-strong px-3.5 py-3 text-subtle">
                  <input type="radio" name="targetErp" disabled />
                  <span className="text-[12px] font-semibold text-muted">More ERPs soon</span>
                </label>
              </fieldset>
              {problem && !problem.errors && (
                <Alert tone="danger" className="mt-4 max-w-lg">
                  {problem.message}
                </Alert>
              )}
              {error !== undefined && !problem && (
                <Alert tone="danger" className="mt-4 max-w-lg">
                  Could not create the project. Try again.
                </Alert>
              )}
            </SetupStepPage>
          ) : step === 2 || step === 3 ? (
            <SetupStepPage
              title={UPLOAD_TITLE[UPLOAD_SIDE[step]]}
              text={SIDE_HINT[UPLOAD_SIDE[step]]}
              canContinue={has(UPLOAD_SIDE[step])}
              onBack={step === 3 ? () => setStep(2) : undefined}
              onNext={() => setStep(step + 1)}
              isLast={false}
            >
              <UploadStep
                key={step}
                projectId={projectId}
                side={UPLOAD_SIDE[step]}
                sources={uploaded}
                onChange={reload}
              />
            </SetupStepPage>
          ) : (
            <SetupStepPage
              title="Check the files"
              text="This is what we found. Rows to check are repaired on the way in; look at them later on the Sources page."
              canContinue={uploaded.length > 0}
              onBack={() => setStep(3)}
              onNext={finish}
              isLast={isLast}
              loading={pending}
              finishLabel="Create project"
            >
              <ProfileStep sources={uploaded} />
            </SetupStepPage>
          )}
        </div>
        <Button
          variant="secondary"
          size="icon"
          aria-label="Close"
          className="absolute top-3 right-3 shrink-0 text-muted"
          onClick={() => navigate(projectId ? `/projects/${projectId}` : "/projects")}
        >
          <XIcon className="size-4" />
        </Button>
      </div>
    </div>
  );
}

function TextField({
  label,
  name,
  value,
  onChange,
  placeholder,
  error,
  autoFocus,
}: {
  label: string;
  name: "name" | "client";
  value: string;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  placeholder: string;
  error: string | undefined;
  autoFocus?: boolean;
}) {
  const length = value.trim().length;
  return (
    <Field
      label={label}
      error={error}
      aside={
        <span className={`font-normal tabular-nums ${length > PROJECT_TEXT_MAX ? "text-danger-ink" : "text-subtle"}`}>
          {length}/{PROJECT_TEXT_MAX}
        </span>
      }
    >
      {(aria) => (
        <Input
          name={name}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          autoFocus={autoFocus}
          {...aria}
        />
      )}
    </Field>
  );
}
