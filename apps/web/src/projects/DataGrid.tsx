import { AllCommunityModule, type ColDef, type IDatasource, ModuleRegistry, themeQuartz } from "ag-grid-community";
import { AgGridReact } from "ag-grid-react";
import { useMemo } from "react";
import ColumnHeader from "./ColumnHeader";
import { sourceRows, type SourceColumn } from "./sources";

ModuleRegistry.registerModules([AllCommunityModule]);

const HEADER_HEIGHT = 36;
const ROW_HEIGHT = 38;
const BORDER = 3;

const BLOCK = 100;

const theme = themeQuartz.withParams({
  fontFamily: "var(--font-sans)",
  fontSize: 13,
  foregroundColor: "var(--color-ink)",
  backgroundColor: "var(--color-surface)",
  accentColor: "var(--color-accent)",
  borderColor: "var(--color-line)",
  rowBorder: { color: "var(--color-line-soft)" },
  columnBorder: false,
  wrapperBorder: { color: "var(--color-line)" },
  wrapperBorderRadius: 12,
  headerBackgroundColor: "var(--color-backdrop)",
  headerTextColor: "var(--color-subtle)",
  headerFontSize: 12,
  headerFontWeight: 500,
  headerHeight: HEADER_HEIGHT,
  rowHeight: ROW_HEIGHT,
  rowHoverColor: "var(--color-backdrop)",
  cellHorizontalPadding: 10,
});

/** Wide enough for most values of the column, judged by its average length. */
function widthFor(header: string, column: SourceColumn): number {
  const chars = Math.max(header.length, Math.ceil((column.profile.avg_length ?? 8) * 1.3));
  return Math.min(360, Math.max(96, Math.round(28 + chars * 7.5)));
}

type Row = { n: number; values: string[] };

export function DataGrid({
  sourceId,
  columns,
  total,
  onColumn,
}: {
  sourceId: string;
  columns: SourceColumn[];
  total: number;
  onColumn: (column: SourceColumn) => void;
}) {
  const columnDefs = useMemo<ColDef<Row>[]>(
    () => [
      {
        colId: "#",
        headerName: "#",
        valueGetter: (params) => params.data?.n,
        width: 76,
        pinned: "left",
        cellClass: "font-mono text-[12px] text-subtle",
      },
      ...columns.map((column) => ({
        colId: String(column.index),
        headerName: column.name,
        headerComponent: ColumnHeader,
        headerComponentParams: { column, onColumn },
        valueGetter: (params: { data?: Row }) => params.data?.values[column.index],
        width: widthFor(column.name, column),
      })),
    ],
    [columns, onColumn],
  );

  const datasource = useMemo<IDatasource>(
    () => ({
      getRows(params) {
        sourceRows(sourceId, params.startRow, params.endRow - params.startRow)
          .then((page) =>
            params.successCallback(
              page.rows.map((values, i) => ({ n: params.startRow + i + 1, values })),
              page.total,
            ),
          )
          .catch(() => params.failCallback());
      },
    }),
    [sourceId],
  );

  return (
    // Fills the page; a table taller than that scrolls inside itself
    <div
      className="data-grid min-h-0 shrink"
      // The infinite row model cannot size itself to its rows, so the height is worked out here
      style={{ height: HEADER_HEIGHT + Math.max(total, 1) * ROW_HEIGHT + BORDER }}
    >
      <AgGridReact<Row>
        containerStyle={{ height: "100%" }}
        theme={theme}
        columnDefs={columnDefs}
        defaultColDef={{ sortable: false, filter: false, editable: false, resizable: true, suppressMovable: true }}
        rowModelType="infinite"
        datasource={datasource}
        cacheBlockSize={BLOCK}
        maxBlocksInCache={20}
        suppressCellFocus
        // The scrollbars are hidden in index.css; without this the grid keeps their space as a white strip
        scrollbarWidth={0}
      />
    </div>
  );
}
