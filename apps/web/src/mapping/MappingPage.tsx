import { ArrowDownUpIcon, ChevronLeftIcon, ChevronRightIcon, FileUpIcon, PlayIcon, SparklesIcon, WorkflowIcon } from "lucide-react";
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
import { useSources } from "../projects/sources";
import { ColumnTable } from "./ColumnTable";
import { FileSelect } from "./FileSelect";
import { ROW_SORTS, SORT_LABEL, type Filter, type MatchMode, type RowSort } from "./labels";
import { MappingFilter } from "./MappingFilter";
import { MappingProgress } from "./MappingProgress";
import { MatchDialog, type MatchPhase } from "./MatchDialog";
import { matchPlan } from "./plan";
import { errorMessage } from "../matching/format";
import { autoMap, clearField, decideField, startProjectRun, useMappedUpload } from "./queries";
import { columnRows, currentFilter, filterRows, NO_FIELD, pickerOptions, rowCounts, sortRows, targetFields } from "./rows";

const SORT_OPTIONS = ROW_SORTS.map((value) => ({ value, label: SORT_LABEL[value] }));
const SURE = 0.8;

export function MappingPage() {
  const { id = "" } = useParams();
  const toast = useToast();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [matching, startMatching] = useTransition();
  const [filter, setFilter] = useState<Filter | null>(null);
  const [sort, setSort] = useState<RowSort>("file");
  const [mode, setMode] = useState<MatchMode>("current");
  const [matchOpen, setMatchOpen] = useState(false);
  const [phase, setPhase] = useState<MatchPhase>({ state: "idle" });
  const { data: sources, error, isPending, reload: reloadSources } = useSources(id);

  // old ERP files are mapped onto the fields of every Business Central file
  const all = sources ?? [];
  const files = all.filter((f) => f.side === "old");
  const bcFiles = all.filter((f) => f.side === "bc");
  const targets = bcFiles.length;
  const file = files.find((f) => f.id === params.get("file")) ?? files[0];
  const shown = useMappedUpload(file?.id ?? null);
  const info = shown.data;
  const reloadAll = () => {
    reloadSources();
    shown.reload();
  };

  const rows = info ? columnRows(info) : [];
  const fields = info ? targetFields(info) : [];
  const counts = rowCounts(rows);
  const current = currentFilter(filter, counts.todo);
  const visible = sortRows(filterRows(rows, current), sort);
  const plan = matchPlan(files, file, mode);
  const running = phase.state === "running";

  // progress over every file: what the others have decided (from the list) plus the file on screen (live)
  const position = file ? files.findIndex((f) => f.id === file.id) : -1;
  const otherDone = files.filter((f) => f.id !== file?.id).reduce((sum, f) => sum + f.decided, 0);
  const total = files.reduce((sum, f) => sum + f.fields_total, 0);
  const goTo = (delta: number) => {
    const next = files[position + delta];
    if (!next) return;
    setFilter(null);
    setParams({ file: next.id }, { replace: true });
  };

  const save = (action: Promise<unknown>) =>
    action.then(reloadAll, () => toast.error("Could not save the mapping. Try again."));

  async function start() {
    let [suggested, sure, failed] = [0, 0, 0];
    for (const [index, target] of plan.entries()) {
      setPhase({ state: "running", done: index, total: plan.length });
      try {
        const result = await autoMap(target.id);
        const scores = Object.values(result.suggested).map((s) => s.score);
        suggested += scores.length;
        sure += scores.filter((score) => score >= SURE).length;
      } catch {
        failed += 1;
      }
      reloadAll();
    }
    setPhase({ state: "done", files: plan.length - failed, suggested, sure, failed });
  }

  const matchArticles = () =>
    startMatching(async () => {
      try {
        const ids = (list: typeof all) => list.map((f) => f.id);
        const { run_id } = await startProjectRun(id, ids(files), ids(bcFiles));
        navigate(`/projects/${id}/matching/${run_id}`);
      } catch (e) {
        toast.error(errorMessage(e));
      }
    });

  const openMatch = () => {
    setPhase({ state: "idle" });
    setMatchOpen(true);
  };

  return (
    <main className="flex min-h-0 flex-1 flex-col gap-5.5 p-5 md:px-3 md:pt-2">
      <PageTitle
        title="Mapping"
        tabs={info && rows.length > 0 && <MappingFilter value={current} counts={counts} onChange={setFilter} />}
        actions={
          info && (
            <div className="flex flex-row items-center gap-3">
              {total > 0 && <MappingProgress other={otherDone} current={counts.done} total={total} files={files.length} />}
              <FilterOptions label="Sort" value={sort} options={SORT_OPTIONS} onChange={setSort} icon={<ArrowDownUpIcon />} />
              <Button
                iconLeft={<PlayIcon />}
                loading={running}
                disabled={targets === 0}
                title={targets === 0 ? "Upload Business Central config files first" : undefined}
                onClick={openMatch}
              >
                Start matching
              </Button>
              <Button
                variant="secondary"
                iconLeft={<WorkflowIcon />}
                loading={matching}
                disabled={targets === 0 || running}
                onClick={matchArticles}
              >
                Match articles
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
        files={plan}
        targets={targets}
        phase={phase}
        onStart={() => void start()}
        onReview={() => {
          setMatchOpen(false);
          setFilter("todo");
          setSort("attention");
        }}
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
            title="No old ERP files to map yet"
            description="Upload an export from your old ERP first."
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

      {info && targets === 0 && (
        <EmptyFallback
          icon={<FileUpIcon />}
          title="No Business Central files yet"
          description="The fields to map onto come from the Business Central config files."
          action={
            <BaseButton asChild variant="secondary">
              <Link to={`/projects/${id}/sources`}>Go to sources</Link>
            </BaseButton>
          }
        />
      )}

      {info && rows.length > 0 && Object.keys(info.suggested).length === 0 && counts.done === 0 && (
        <Alert tone="info" icon={<SparklesIcon />}>
          No suggestions yet. Start matching suggests a Business Central field for every column.
        </Alert>
      )}

      {phase.state === "running" && (
        <Alert tone="info" icon={<Spinner label="Matching" />}>
          Matching file {phase.done + 1} of {phase.total}. The mapping is locked until it is done.
        </Alert>
      )}

      {file && info && rows.length > 0 && (
        <div className="relative -mx-5 flex min-h-0 min-w-0 flex-1 flex-col gap-5 overflow-y-auto border-y border-line md:-mx-3">
          <ColumnTable
            current={current}
            rows={visible}
            locked={running}
            optionsOf={(column) => pickerOptions(info, fields, rows, column)}
            samplesOf={(field) => fields.find((f) => f.key === field)?.samples.slice(0, 3) ?? []}
            onChoose={(column, choice) => save(decideField(file.id, column, choice === NO_FIELD ? null : choice))}
            onApprove={(row) => save(decideField(file.id, row.name, row.field))}
            onClear={(column) => save(clearField(file.id, column))}
          />
        </div>
      )}

      {info && files.length > 1 && (
        <footer className="flex items-center justify-between gap-3">
          <Button variant="secondary" iconLeft={<ChevronLeftIcon />} disabled={position <= 0} onClick={() => goTo(-1)}>
            Previous file
          </Button>
          <span className="text-[12px] text-subtle tabular-nums">
            File {position + 1} of {files.length}
          </span>
          <Button
            variant={counts.todo === 0 ? "primary" : "secondary"}
            disabled={position >= files.length - 1}
            onClick={() => goTo(1)}
          >
            Next file
            <ChevronRightIcon />
          </Button>
        </footer>
      )}
    </main>
  );
}
