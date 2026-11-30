import { lazy, Suspense, useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import type { SqlResult } from "@/services/sql-api";

import { projectChart, type ChartChoice } from "./chart-data";
import { recommendCharts } from "./chart-selection";
import { ResultTable } from "./result-table";

function ChartUnavailable() {
  return <p role="status" className="rounded-lg border p-3 text-sm text-muted-foreground">The chart could not load. Open Table to inspect the results.</p>;
}

const ResultChart = lazy(() => import("./result-chart").catch(() => ({ default: ChartUnavailable })));

const chartLabels: Record<ChartChoice["kind"], string> = {
  metric: "Metric",
  bar: "Bar chart",
  line: "Line chart",
  donut: "Donut chart",
  scatter: "Scatter chart",
};

const limitMessages = {
  "bar-size": "Bar charts support up to 30 labels. The table includes every returned row.",
  "line-size": "Line charts support up to 120 time points. The table includes every returned row.",
  "result-size": "This result exceeds the 200-row chart limit. The table includes every returned row.",
  precision: "These values need more precision than the chart can display. The table shows the exact values.",
};

const selectClass = "h-9 max-w-full rounded-lg border bg-background px-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

export function ResultView({ result }: { result: SqlResult }) {
  const { choices, limit } = useMemo(() => recommendCharts(result), [result]);
  const [view, setView] = useState<"chart" | "table">("chart");
  const [type, setType] = useState<ChartChoice["kind"] | null>(null);
  const [measureIndex, setMeasureIndex] = useState<number | null>(null);
  const choice = choices.find(({ kind }) => kind === type) ?? choices[0];

  if (!choice) {
    return (
      <>
        {limit && <p className="mt-4 text-xs text-muted-foreground">{limitMessages[limit]}</p>}
        <ResultTable result={result} />
      </>
    );
  }

  const isChart = view === "chart";
  const measures = "measures" in choice ? choice.measures : [];
  const measure = measures.find(({ index }) => index === measureIndex) ?? measures[0];

  return (
    <section aria-label="Result views" className="mt-4 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="group" aria-label="Result view" className="flex items-center gap-1 rounded-lg border p-0.5">
          <Button type="button" size="sm" variant={isChart ? "secondary" : "ghost"} aria-pressed={isChart}
            className="min-h-9" onClick={() => setView("chart")}>Chart</Button>
          <Button type="button" size="sm" variant={isChart ? "ghost" : "secondary"} aria-pressed={!isChart}
            className="min-h-9" onClick={() => setView("table")}>Table</Button>
        </div>
        {isChart && <p className="text-xs text-muted-foreground">
          {result.rows.length.toLocaleString()} {result.rows.length === 1 ? "row" : "rows"} returned
        </p>}
      </div>

      <div hidden={isChart}>
        <ResultTable result={result} />
      </div>

      {isChart && (
        <div className="mt-3 min-w-0 space-y-3">
          {(choices.length > 1 || measures.length > 1) && (
            <div className="flex flex-wrap gap-2">
              {choices.length > 1 && (
                <label className="flex min-w-0 max-w-full flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  Chart type
                  <select className={selectClass} value={choice.kind} onChange={(event) => {
                    const selected = choices.find(({ kind }) => kind === event.target.value);
                    if (selected) {
                      setType(selected.kind);
                      setMeasureIndex(null);
                    }
                  }}>
                    {choices.map(({ kind }) => <option key={kind} value={kind}>{chartLabels[kind]}</option>)}
                  </select>
                </label>
              )}
              {measures.length > 1 && (
                <label className="flex min-w-0 max-w-full flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  Measure
                  <select className={selectClass} value={measure.index} onChange={(event) => setMeasureIndex(Number(event.target.value))}>
                    {measures.map(({ index, name }) => <option key={index} value={index}>{name}</option>)}
                  </select>
                </label>
              )}
            </div>
          )}

          {choice.kind === "metric" ? (
            <dl className="rounded-lg border bg-muted/50 px-4 py-3 wrap-anywhere">
              <dt className="text-sm text-muted-foreground">{choice.label}</dt>
              <dd className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">{choice.value}</dd>
            </dl>
          ) : (
            <Suspense fallback={<p role="status" className="rounded-lg border p-3 text-sm text-muted-foreground">Loading chart…</p>}>
              <ResultChart plot={projectChart(choice, measureIndex)} />
            </Suspense>
          )}
        </div>
      )}
    </section>
  );
}
