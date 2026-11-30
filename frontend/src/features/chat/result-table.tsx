import { ArrowDown, ArrowUp, ArrowUpDown, Download } from "lucide-react";
import { useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { SqlResult } from "@/services/sql-api";

import { resultCsv, resultValueText, sortResultRows, type ResultSort } from "./result-data";

const pageSize = 10;
const countFormat = new Intl.NumberFormat();

export function ResultTable({ result }: { result: SqlResult }) {
  const { columns, rows } = result;
  const [sort, setSort] = useState<ResultSort | null>(null);
  const [page, setPage] = useState(0);
  const orderedRows = useMemo(() => sortResultRows(rows, sort), [rows, sort]);
  const pageCount = Math.ceil(rows.length / pageSize);
  const currentPage = Math.min(page, Math.max(0, pageCount - 1));
  const start = currentPage * pageSize;
  const end = Math.min(start + pageSize, rows.length);

  function changeSort(column: number) {
    setPage(0);
    if (sort?.column !== column) {
      setSort({ column, direction: "ascending" });
    } else if (sort.direction === "ascending") {
      setSort({ column, direction: "descending" });
    } else {
      setSort(null);
    }
  }

  function exportCsv() {
    const blob = new Blob([resultCsv(columns, orderedRows)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "query-results.csv";
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <section aria-label="Query results" className="mt-4 min-w-0 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-medium text-muted-foreground">
          {countFormat.format(rows.length)} {rows.length === 1 ? "row" : "rows"} returned
        </p>
        {columns.length > 0 && (
          <Button type="button" variant="outline" size="sm" className="min-h-9" onClick={exportCsv}>
            <Download aria-hidden="true" />
            Export CSV
          </Button>
        )}
      </div>

      {columns.length === 0 ? (
        <p className="rounded-lg border px-3 py-4 text-sm text-muted-foreground">No columns returned.</p>
      ) : (
        <div
          role="region"
          aria-label="Scrollable results table"
          tabIndex={0}
          className="max-w-full overflow-x-auto rounded-lg border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <Table aria-label="Returned data">
            <TableHeader>
              <TableRow>
                {columns.map((column, index) => {
                  const direction = sort?.column === index ? sort.direction : undefined;
                  const SortIcon = direction === "ascending" ? ArrowUp : direction === "descending" ? ArrowDown : ArrowUpDown;

                  return (
                    <TableHead key={index} scope="col" aria-sort={direction} className="min-w-24 max-w-64">
                      {rows.length < 2 ? <span className="block py-2 wrap-anywhere">{column}</span> : (
                        <Button
                          type="button"
                          variant="ghost"
                          className="-ml-1 h-auto min-h-9 max-w-60 justify-start gap-2 px-1.5 text-left whitespace-normal transition-none"
                          aria-label={`Sort by ${column || `column ${index + 1}`}`}
                          onClick={() => changeSort(index)}
                        >
                          <span className="min-w-0 wrap-anywhere">{column}</span>
                          <SortIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
                        </Button>
                      )}
                    </TableHead>
                  );
                })}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={columns.length} className="py-4 text-muted-foreground">
                    No rows to display.
                  </TableCell>
                </TableRow>
              ) : orderedRows.slice(start, end).map((row, rowIndex) => (
                <TableRow key={start + rowIndex}>
                  {row.map((value, index) => (
                    <TableCell key={index} className="tabular-nums">
                      {value === null ? (
                        <span className="font-mono text-xs text-muted-foreground">NULL</span>
                      ) : (
                        <div className="w-max max-w-64 whitespace-pre-wrap wrap-break-word">{resultValueText(value)}</div>
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {pageCount > 1 && (
        <nav aria-label="Result pages" className="flex flex-wrap items-center justify-between gap-2">
          <p role="status" className="text-xs text-muted-foreground">
            Rows {countFormat.format(start + 1)}–{countFormat.format(end)} of {countFormat.format(rows.length)}
          </p>
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" className="min-h-9" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>
              Previous
            </Button>
            <Button type="button" variant="outline" size="sm" className="min-h-9" disabled={currentPage === pageCount - 1} onClick={() => setPage(currentPage + 1)}>
              Next
            </Button>
          </div>
        </nav>
      )}
    </section>
  );
}
