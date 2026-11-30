import type { SqlResult } from "@/services/sql-api";

import { inferChartColumns, type ChartChoice, type Measure } from "./chart-data.ts";

const maxBarRows = 30;
const maxLineRows = 120;
const maxScatterRows = 200;
const maxDonutRows = 5;

type ChartLimit = "bar-size" | "line-size" | "result-size" | "precision";

function isPartOfWhole(measure: Measure) {
  if (!/(?:^| )(?:share|proportion|percent|percentage|pct) of total$/.test(measure.header)) return false;

  let total = 0;
  for (const value of measure.values) {
    if (value === null || value <= 0) return false;
    total += value;
  }
  return Math.abs(total - 1) <= 1e-8 || Math.abs(total - 100) <= 1e-6;
}

export function recommendCharts(result: SqlResult): { choices: ChartChoice[]; limit?: ChartLimit } {
  const count = result.rows.length;
  if (count === 0) return { choices: [] };
  if (count > maxScatterRows) return { choices: [], limit: "result-size" };

  const { dimensions, measures, hasUnsafeMeasure, metric } = inferChartColumns(result);
  if (metric) return { choices: [metric] };

  const timeline = dimensions.find(({ kind }) => kind === "time");
  const category = dimensions.find(({ kind }) => kind === "category") ?? dimensions.find(({ kind }) => kind === "identifier");
  const barDimension = category ?? timeline;
  const choices: ChartChoice[] = [];

  if (timeline && count >= 2 && count <= maxLineRows) {
    const eligible = measures.filter(({ values }) => values.filter((value) => value !== null).length >= 2);
    if (eligible.length > 0) choices.push({ kind: "line", dimension: timeline, measures: eligible });
  }
  if (barDimension && count <= maxBarRows && measures.length > 0) {
    choices.push({ kind: "bar", dimension: barDimension, measures });
  }
  if (category && count >= 2 && count <= maxDonutRows) {
    const shares = measures.filter(isPartOfWhole);
    if (shares.length > 0) choices.push({ kind: "donut", dimension: category, measures: shares });
  }
  if (count >= 3 && measures.length === 2 && measures.every(({ values }) => !values.includes(null) && new Set(values).size > 1)) {
    choices.push({ kind: "scatter", x: measures[0], y: measures[1] });
  }

  if (choices.length > 0) return { choices };
  if (timeline && count > maxLineRows && measures.length > 0) return { choices, limit: "line-size" };
  if (category && count > maxBarRows && measures.length > 0) return { choices, limit: "bar-size" };
  if (hasUnsafeMeasure) return { choices, limit: "precision" };
  return { choices };
}
