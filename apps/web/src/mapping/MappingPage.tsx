import { ArrowDownUpIcon, ChevronLeftIcon, ChevronRightIcon, FileUpIcon, PlayIcon } from "lucide-react";
import { useState, useTransition } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { Alert } from "@app/ui/components/alert/Alert";
import { BaseButton } from "@app/ui/components/button/BaseButton";
import { Button } from "@app/ui/components/button/Button";
import EmptyFallback from "@app/ui/components/empty-fallback/EmptyFallback";
import { FilterOptions } from "@app/ui/components/filter-options/FilterOptions";
import { Spinner } from "@app/ui/components/spinner/Spinner";
import {
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
} from "@app/ui/components/dropdown-menu/DropdownMenu";
import SplitButton from "@app/ui/components/split-button/SplitButton";
import Tooltip from "@app/ui/components/tooltip/Tooltip";
import { useToast } from "@app/ui/components/toast/Toast";
import { PageTitle } from "../components/layout/PageTitle";
import type { Field } from "../matching/queries";
import { SIDE_LABEL, SIDES, useSources, type SourceDto } from "../projects/sources";
import { FieldTable } from "./FieldTable";
import { FileSelect } from "./FileSelect";
import { ROW_SORTS, SORT_LABEL, type Filter, type RowSort } from "./labels";
import { MatchDialog } from "./MatchDialog";
import { MappingFilter } from "./MappingFilter";
import { MappingProgress } from "./MappingProgress";
import { matchPlan, type MatchMode } from "./plan";
import { clearField, decideField, startRunWith, useMappedUpload } from "./queries";
import {
  currentFilter,
  fieldRows,
  freeColumns,
  filterRows,
  NO_COLUMN,
  pickerOptions,
  rowCounts,
  sortRows,
  type FieldRowData,
} from "./rows";

const planLine = (files: SourceDto[]) =>
  files.length === 0 ? "No usable file" : files.length === 1 ? files[0]!.filename : `All ${files.length} files`;

const SORT_OPTIONS = ROW_SORTS.map((value) => ({ value, label: SORT_LABEL[value] }));

export function MappingPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [filter, setFilter] = useState<Filter | null>(null);
  const [sort, setSort] = useState<RowSort>("field");
  const [mode, setMode] = useState<MatchMode>("current");
  const [matchOpen, setMatchOpen] = useState(false);
  const [runId, setRunId] = useState<string | null>(null);
  const [starting, startTransition] = useTransition();
  const { data: sources, error, isPending, reload: reloadSources } = useSources(id);

  const files = sources ?? [];
  const file = files.find((f) => f.id === params.get("file")) ?? files[0];
  const shown = useMappedUpload(file?.id ?? null);
  const info = shown.data;
  const reloadAll = () => {
    reloadSources();
    shown.reload();
  };

  const rows = info ? fieldRows(info) : [];
  const counts = rowCounts(rows);
  const current = currentFilter(filter, counts.todo);
  const visible = sortRows(filterRows(rows, current), sort);
  // progress over every file: what the others have decided (from the list) plus the file on screen (live)
  const position = file ? files.findIndex((f) => f.id === file.id) : -1;
  const otherDone = files.filter((f) => f.id !== file?.id).reduce((sum, f) => sum + f.decided, 0);
  const goTo = (delta: number) => {
    const next = files[position + delta];
    if (!next) return;
    setFilter(null);
    setParams({ file: next.id }, { replace: true });
  };
  const plan = matchPlan(files, file, mode);
  const runnable = plan.old.length > 0 && plan.bc.length > 0;

  const save = (action: Promise<unknown>) =>
    action.then(reloadAll, () => toast.error("Could not save the mapping. Try again."));

  function start() {
    startTransition(async () => {
      try {
        const { run_id } = await startRunWith({
          old_upload_ids: plan.old.map((f) => f.id),
          bc_upload_ids: plan.bc.map((f) => f.id),
          project_id: id,
        });
        setRunId(run_id);
      } catch {
        toast.error("Could not start the matching. Try again.");
      }
    });
  }

  return (
    <main className="flex min-h-0 flex-1 flex-col gap-5.5 p-5 md:px-3 md:pt-2">
      <PageTitle
        title="Mapping"
        tabs={info && <MappingFilter value={current} counts={counts} onChange={setFilter} />}
        actions={
          info && (
            <div className="flex flex-row items-center gap-3">
              {files.length > 1 && (
                <div className="flex items-center gap-1">
                  <Tooltip content="Previous file">
                    <Button
                      variant="ghost"
                      shape="circle"
                      aria-label="Previous file"
                      disabled={position <= 0}
                      onClick={() => goTo(-1)}
                    >
                      <ChevronLeftIcon />
                    </Button>
                  </Tooltip>
                  <span className="min-w-10 text-center text-[12px] text-subtle tabular-nums">
                    {position + 1} / {files.length}
                  </span>
                  <Tooltip content="Next file">
                    <Button
                      variant="ghost"
                      shape="circle"
                      aria-label="Next file"
                      disabled={position >= files.length - 1}
                      onClick={() => goTo(1)}
                    >
                      <ChevronRightIcon />
                    </Button>
                  </Tooltip>
                </div>
              )}
              <MappingProgress
                other={otherDone}
                current={counts.done}
                total={files.length * counts.all}
                files={files.length}
              />
              <FilterOptions
                label="Sort"
                value={sort}
                options={SORT_OPTIONS}
                onChange={setSort}
                icon={<ArrowDownUpIcon />}
              />
              <Button
                iconLeft={<PlayIcon />}
                disabled={!runnable}
                title={runnable ? undefined : "Needs an old ERP and a Business Central file with an item number and description column"}
                onClick={() => {
                  setRunId(null);
                  setMatchOpen(true);
                }}
              >
                Start matching
              </Button>
            </div>
          )
        }
      />

      <MatchDialog
        open={matchOpen}
        onOpenChange={setMatchOpen}
        mode={mode}
        onModeChange={setMode}
        plan={plan}
        skipped={files.filter((f) => !f.runnable).length}
        runnable={runnable}
        starting={starting}
        runId={runId}
        onStart={start}
        onViewResults={() => navigate(`/projects/${id}/matching/${runId}`)}
      />

      {!!error && <Alert tone="danger">Could not load the files.</Alert>}
      {isPending && (
        <div className="m-auto">
          <Spinner />
        </div>
      )}

      {sources && !file && (
        <div className="min-h-0 min-w-0 flex-1 py-12">
          <EmptyFallback
            stretch
            icon={<FileUpIcon />}
            title="No files to map yet"
            description="Upload an export first, then tell us which column holds what."
            action={
              <BaseButton asChild variant="secondary">
                <Link to={`/projects/${id}/sources`}>Go to sources</Link>
              </BaseButton>
            }
          />
        </div>
      )}

      {file && (
        <FileSelect
          files={files}
          value={file.id}
          onChange={(next) => {
            setFilter(null);
            setParams({ file: next }, { replace: true });
          }}
        />
      )}

      {file && !info && !shown.error && (
        <div className="m-auto">
          <Spinner />
        </div>
      )}
      {file && !!shown.error && <Alert tone="danger">Could not read this file.</Alert>}

      {file && info && (
        <div className="relative -mx-5 flex min-h-0 min-w-0 flex-1 flex-col gap-5 overflow-y-auto border-y border-line md:-mx-3">
          <FieldTable
            current={current}
            rows={visible}
            optionsOf={(field) => pickerOptions(info, rows, field)}
            free={current === "done" ? [] : freeColumns(info, rows)}
            samplesOf={(column) => info.columns.find((c) => c.name === column)?.samples.slice(0, 3) ?? []}
            onChoose={(field: Field, choice) => save(decideField(file.id, field, choice === NO_COLUMN ? null : choice))}
            onChooseFree={(column, field) => save(decideField(file.id, field, column.name))}
            onApprove={(row: FieldRowData) => save(decideField(file.id, row.field, row.column))}
            onClear={(field) => save(clearField(file.id, field))}
          />
        </div>
      )}
    </main>
  );
}
