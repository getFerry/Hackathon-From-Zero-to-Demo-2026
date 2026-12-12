import type { UpdateProjectDto } from "@app/dto";
import { GitCompareIcon, Trash2Icon } from "lucide-react";
import { useState, useTransition } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { Alert } from "@app/ui/components/alert/Alert";
import { BaseButton } from "@app/ui/components/button/BaseButton";
import { Button } from "@app/ui/components/button/Button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@app/ui/components/dialog/Dialog";
import EmptyFallback from "@app/ui/components/empty-fallback/EmptyFallback";
import {
  SETTINGS_PAGE,
  SettingsRow,
  SettingsSection,
  SettingsTextRow,
} from "@app/ui/components/settings/SettingsSection";
import { Spinner } from "@app/ui/components/spinner/Spinner";
import { useToast } from "@app/ui/components/toast/Toast";
import { PageTitle } from "../components/layout/PageTitle";
import { StatusPill } from "./StatusPill";
import { ERP_LABEL, formatDate, formatDay } from "./format";
import { deleteProject, updateProject, useProject } from "./queries";

export function ProjectSettingsPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { data: project, isPending, error, reload } = useProject(id);
  const [pending, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);
  const [removing, setRemoving] = useState(false);

  const save = (change: UpdateProjectDto) =>
    updateProject(id, change).then(reload, () => toast.error("Could not save the change. Try again."));

  if (isPending)
    return (
      <div className="m-auto">
        <Spinner />
      </div>
    );
  if (error || !project)
    return (
      <EmptyFallback
        title="Project not found"
        description="It may have been deleted."
        action={
          <BaseButton asChild variant="secondary" size="sm">
            <Link to="/projects">Back to projects</Link>
          </BaseButton>
        }
      />
    );

  return (
    <main className={SETTINGS_PAGE}>
      <PageTitle title="General" />

      <SettingsSection title="Details">
        <SettingsTextRow label="Name" value={project.name} onSave={(name) => save({ name })} />
        <SettingsTextRow label="Client" value={project.client} onSave={(client) => save({ client })} />
        <SettingsRow label="Status">
          <StatusPill status={project.status} />
        </SettingsRow>
        <SettingsRow label="Target ERP">
          {ERP_LABEL[project.targetErp]}
        </SettingsRow>
        <SettingsRow label="Deadline">
          {project.deadline ? formatDay(project.deadline) : "None"}
        </SettingsRow>
        <SettingsRow label="Created">
          {formatDate(project.createdAt)}
        </SettingsRow>
        <SettingsRow label="Updated">
          {formatDate(project.updatedAt)}
        </SettingsRow>
      </SettingsSection>

      <SettingsSection title="Artikelmatching">
        <SettingsRow
          label="Oud ERP tegen Business Central"
          description="Upload twee artikelexports, bekijk de koppelingen en exporteer het resultaat."
        >
          <BaseButton asChild size="sm" iconLeft={<GitCompareIcon />}>
            <Link to={`/projects/${project.id}/matching`}>Start matching</Link>
          </BaseButton>
        </SettingsRow>
      </SettingsSection>

      <SettingsSection title="Danger zone" tone="danger">
        <SettingsRow
          label="Delete this project"
          description="This cannot be undone."
        >
          <Button
            variant="danger"
            size="sm"
            iconLeft={<Trash2Icon className="size-3.5" />}
            onClick={() => setRemoving(true)}
          >
            Delete project
          </Button>
        </SettingsRow>
      </SettingsSection>

      <Dialog open={removing} onOpenChange={setRemoving}>
        <DialogContent size="sm">
          <div className="space-y-1.5 px-6 pt-5.5 pb-5">
            <DialogTitle>Delete {project.name}?</DialogTitle>
            <DialogDescription>
              The project is removed for good.
            </DialogDescription>
            {failed && (
              <Alert tone="danger">
                Could not delete the project. Try again.
              </Alert>
            )}
          </div>
          <DialogFooter className="justify-end">
            <DialogClose asChild>
              <Button variant="secondary">Cancel</Button>
            </DialogClose>
            <Button
              variant="danger"
              loading={pending}
              onClick={() =>
                startTransition(async () => {
                  setFailed(false);
                  try {
                    await deleteProject(project.id);
                    toast.success("Project deleted");
                    navigate("/projects", { replace: true });
                  } catch {
                    setFailed(true);
                  }
                })
              }
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  );
}
