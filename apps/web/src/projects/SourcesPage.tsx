import { ArchiveIcon, ArrowDownUpIcon, DatabaseIcon, PlusIcon, UploadIcon } from "lucide-react";
import { useState } from "react";
import { useParams } from "react-router";
import { Alert } from "@app/ui/components/alert/Alert";
import { Button } from "@app/ui/components/button/Button";
import { DialogTitle } from "@app/ui/components/dialog/Dialog";
import EmptyFallback from "@app/ui/components/empty-fallback/EmptyFallback";
import { FilterOptions } from "@app/ui/components/filter-options/FilterOptions";
import { Modal } from "@app/ui/components/modal/Modal";
import SearchBar from "@app/ui/components/search-bar/SearchBar";
import { Spinner } from "@app/ui/components/spinner/Spinner";
import { Tabs, TabsList, TabsTrigger } from "@app/ui/components/tabs/Tabs";
import { PageTitle } from "../components/layout/PageTitle";
import { SourceGroup } from "./SourceGroup";
import { SourceRow } from "./SourceRow";
import { SourceSelectionBar } from "./SourceSelectionBar";
import { SourceUploader } from "./SourceUploader";
import {
  filterSources,
  FILTER_LABEL,
  SIDE_LABEL,
  SIDES,
  SOURCE_FILTERS,
  SOURCE_SORTS,
  SORT_LABEL,
  useSources,
  type SourceFilter,
  type SourceSide,
  type SourceSort,
} from "./sources";

const SIDE_ICON = { old: ArchiveIcon, bc: DatabaseIcon } as const;
const SORT_OPTIONS = SOURCE_SORTS.map((value) => ({ value, label: SORT_LABEL[value] }));

export function SourcesPage() {
  const { id = "" } = useParams();
  const { data, error, isPending, reload } = useSources(id);
  const [filter, setFilter] = useState<SourceFilter>("all");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SourceSort>("newest");
  const [selected, setSelected] = useState<string[]>([]);
  const [closed, setClosed] = useState<SourceSide[]>([]);
  const [adding, setAdding] = useState(false);

  const all = data ?? [];
  const visible = filterSources(all, filter, search, sort);
  const ids = selected.filter((s) => all.some((source) => source.id === s));
  const filtering = filter !== "all" || search.trim() !== "";
  const groups = SIDES.map((side) => ({ side, sources: visible.filter((s) => s.side === side) })).filter(
    (g) => !filtering || g.sources.length > 0,
  );
  const toggleSelected = (sourceId: string) =>
    setSelected((list) => (list.includes(sourceId) ? list.filter((s) => s !== sourceId) : [...list, sourceId]));
  const toggleGroup = (side: SourceSide) =>
    setClosed((list) => (list.includes(side) ? list.filter((s) => s !== side) : [...list, side]));

  return (
    <main className="flex min-h-0 flex-1 flex-col gap-5.5 p-5 md:px-3 md:pt-2">
      <PageTitle
        title="Sources"
        tabs={
          <Tabs value={filter} onValueChange={(value) => setFilter(value as SourceFilter)}>
            <TabsList>
              {SOURCE_FILTERS.map((f) => (
                <TabsTrigger key={f} value={f}>
                  {FILTER_LABEL[f]}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        }
        actions={
          <>
            <SearchBar value={search} onChange={setSearch} label="Search sources" placeholder="Search files" />
            <FilterOptions label="Sort" value={sort} options={SORT_OPTIONS} onChange={setSort} icon={<ArrowDownUpIcon />} />
            <Button variant="primary" iconLeft={<PlusIcon />} onClick={() => setAdding(true)}>
              Add files
            </Button>
          </>
        }
      />

      {!!error && <Alert tone="danger">Could not load the sources.</Alert>}
      {isPending && (
        <div className="m-auto">
          <Spinner />
        </div>
      )}
      {data &&
        (all.length === 0 ? (
          <EmptyFallback
            size="lg"
            title="No files yet"
            action={
              <Button variant="secondary" iconLeft={<UploadIcon />} onClick={() => setAdding(true)}>
                Add files
              </Button>
            }
          />
        ) : groups.length === 0 ? (
          <div className="flex flex-1 items-center justify-center">
            <EmptyFallback size="sm" title="No files match" icon={<ArchiveIcon />} />
          </div>
        ) : (
          <div className="relative flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
            <ul className="flex flex-col p-0.5">
              {groups.map(({ side, sources }) => (
                <SourceGroup
                  key={side}
                  side={side}
                  icon={SIDE_ICON[side]}
                  sources={sources}
                  open={!closed.includes(side)}
                  onToggle={() => toggleGroup(side)}
                >
                  {sources.map((source) => (
                    <SourceRow
                      key={source.id}
                      source={source}
                      selected={ids.includes(source.id)}
                      onToggle={() => toggleSelected(source.id)}
                      onRemoved={reload}
                    />
                  ))}
                </SourceGroup>
              ))}
            </ul>
          </div>
        ))}

      <p className="text-[12px] text-muted">Your original files are never changed.</p>
      <SourceSelectionBar ids={ids} onClear={() => setSelected([])} onRemoved={reload} />

      <Modal open={adding} onOpenChange={setAdding} size="md">
        <div className="flex h-[min(34rem,90dvh)] flex-1 flex-col gap-4 px-6 pt-5.5 pb-6">
          <DialogTitle>Add files</DialogTitle>
          <p className="-mt-2 text-[12px] text-muted">
            {SIDES.map((side) => SIDE_LABEL[side]).join(" and ")} exports, as CSV, TXT or XLSX.
          </p>
          <SourceUploader
            projectId={id}
            onUploaded={(failed) => {
              reload();
              if (!failed) setAdding(false);
            }}
          />
        </div>
      </Modal>
    </main>
  );
}
