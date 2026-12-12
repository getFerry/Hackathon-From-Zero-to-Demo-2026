import { ArrowDownUpIcon, FileUpIcon, PlayIcon } from "lucide-react";
import { useState, useTransition } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { Alert } from "@app/ui/components/alert/Alert";
import { BaseButton } from "@app/ui/components/button/BaseButton";
import { Button } from "@app/ui/components/button/Button";
import EmptyFallback from "@app/ui/components/empty-fallback/EmptyFallback";
import { FilterOptions } from "@app/ui/components/filter-options/FilterOptions";
import { Spinner } from "@app/ui/components/spinner/Spinner";
import { useToast } from "@app/ui/components/toast/Toast";
import { PageTitle } from "../components/layout/PageTitle";
import { startRun, type Field } from "../matching/queries";
import { useSources } from "../projects/sources";
import { FieldTable } from "./FieldTable";
import { FileSelect } from "./FileSelect";
import { ROW_SORTS, SORT_LABEL, type Filter, type RowSort } from "./labels";
import { MappingFilter } from "./MappingFilter";
import { MappingProgress } from "./MappingProgress";
import { clearField, decideField, useMappedUpload } from "./queries";
import {
  columnMap,
  currentFilter,
  fieldRows,
  freeColumns,
  filterRows,
  isRunnable,
  NO_COLUMN,
  pickerOptions,
  rowCounts,
  sortRows,
  type FieldRowData,
} from "./rows";

const SORT_OPTIONS = ROW_SORTS.map((value) => ({ value, label: SORT_LABEL[value] }));

export function MappingPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [filter, setFilter] = useState<Filter | null>(null);
  const [sort, setSort] = useState<RowSort>("field");
  const [starting, startTransition] = useTransition();
  const { data: sources, error, isPending } = useSources(id);

  const files = sources ?? [];
  const file = files.find((f) => f.id === params.get("file")) ?? files[0];
  // a run matches the newest file of each system (the API lists newest first)
  const oldId = files.find((f) => f.side === "old")?.id ?? null;
  const bcId = files.find((f) => f.side === "bc")?.id ?? null;
  const shown = useMappedUpload(file?.id ?? null);
  const oldInfo = useMappedUpload(oldId);
  const bcInfo = useMappedUpload(bcId);
  const info = shown.data;
  const reloadAll = () => {
    shown.reload();
    oldInfo.reload();
    bcInfo.reload();
  };

  const rows = info ? fieldRows(info) : [];
  const counts = rowCounts(rows);
  const current = currentFilter(filter, counts.todo);
  const visible = sortRows(filterRows(rows, current), sort);
  const runnable = isRunnable(oldInfo.data) && isRunnable(bcInfo.data);

  const save = (action: Promise<unknown>) =>
    action.then(reloadAll, () => toast.error("Could not save the mapping. Try again."));

  function start() {
    if (!oldInfo.data || !bcInfo.data) return;
    startTransition(async () => {
      try {
        const { run_id } = await startRun({
          old_upload_id: oldInfo.data!.upload_id,
          bc_upload_id: bcInfo.data!.upload_id,
          column_map: { old: columnMap(oldInfo.data!), bc: columnMap(bcInfo.data!) },
        });
        navigate(`/projects/${id}/matching/${run_id}`);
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
              <MappingProgress done={counts.done} total={counts.all} />
              <FilterOptions
                label="Sort"
                value={sort}
                options={SORT_OPTIONS}
                onChange={setSort}
                icon={<ArrowDownUpIcon />}
              />
              <Button
                iconLeft={<PlayIcon />}
                loading={starting}
                disabled={!runnable}
                title={runnable ? undefined : "Map the item number and description of an old ERP and a Business Central file first"}
                onClick={start}
              >
                Start matching
              </Button>
            </div>
          )
        }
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
