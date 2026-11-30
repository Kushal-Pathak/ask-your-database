import { isNumber, isSafeNumber } from "lossless-json";

import type { SqlResult } from "@/services/sql-api";

import { parseIsoDate, resultValueText } from "./result-data.ts";

type Cell = SqlResult["rows"][number][number];
type Column = { index: number; name: string; header: string };

export type Dimension = Column & { labels: string[] } & (
  | { kind: "category" | "identifier" }
  | { kind: "time"; timestamps: number[] }
);

export type Measure = Column & { values: (number | null)[]; exact: string[] };

type SeriesChoice = { kind: "bar" | "line" | "donut"; dimension: Dimension; measures: Measure[] };
type ScatterChoice = { kind: "scatter"; x: Measure; y: Measure };
type MetricChoice = { kind: "metric"; label: string; value: string };

export type ChartChoice = MetricChoice | SeriesChoice | ScatterChoice;

export type SeriesPoint = { label: string; value: number | null; valueText: string; timestamp?: number };
export type ScatterPoint = { x: number; y: number; xText: string; yText: string; row: number };

type SeriesPlot = {
  kind: SeriesChoice["kind"];
  dimensionName: string;
  measureName: string;
  points: SeriesPoint[];
};

type ScatterPlot = { kind: "scatter"; xName: string; yName: string; points: ScatterPoint[] };

export type ChartPlot = SeriesPlot | ScatterPlot;

const identifierWords = /(?:^| )(?:id|identifier|code|sku|zip|postal|key|ref|reference|uuid)$/;
const numberedIdentifier = /(?:^| )(?:customer|employee|order|product|office|check|line|invoice|account|tracking|phone|serial|item|vendor|supplier|transaction) (?:number|no)$/;

function normalizedHeader(value: string) {
  return value.replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2").replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[^a-z0-9]+/gi, " ").trim().toLowerCase();
}

function numericText(value: Cell) {
  if (typeof value !== "number" && typeof value !== "string") return null;

  const text = String(value);
  return isNumber(text) ? text : null;
}

function toTimestamp(value: Cell, yearColumn: boolean) {
  const text = typeof value === "number" && yearColumn ? String(value) : value;
  if (typeof text !== "string") return null;

  let iso = text;
  if (yearColumn && /^\d{4}$/.test(text)) iso = `${text}-01-01`;
  if (/^\d{4}-\d{2}$/.test(text)) iso = `${text}-01`;

  const instant = parseIsoDate(iso);
  if (!instant) return null;

  const calendarDay = iso.slice(0, 10);
  const day = Date.parse(calendarDay);
  if (!Number.isFinite(day) || new Date(day).toISOString().slice(0, 10) !== calendarDay) return null;

  return instant.wholeSecondMs + (instant.fraction ? Number(`0.${instant.fraction}`) * 1000 : 0);
}

export function inferChartColumns(result: SqlResult) {
  const dimensions: Dimension[] = [];
  const measures: Measure[] = [];
  let hasUnsafeMeasure = false;
  let metric: MetricChoice | null = null;

  for (const [index, name] of result.columns.entries()) {
    const header = normalizedHeader(name);
    const label = name.trim() || `Column ${index + 1}`;
    const column = { index, header, name: name && result.columns.indexOf(name) !== result.columns.lastIndexOf(name)
      ? `${label} (column ${index + 1})` : label };
    const cells = result.rows.map((row) => row[index]);
    const exact = cells.map(resultValueText);
    const identifier = identifierWords.test(header) || numberedIdentifier.test(header) || header === "month";

    if (!identifier || header === "month") {
      const timestamps = cells.map((value) => toTimestamp(value, header === "year"));
      if (timestamps.some((timestamp) => timestamp !== null)) {
        if (timestamps.every((timestamp) => timestamp !== null) && new Set(timestamps).size === cells.length) {
          dimensions.push({ ...column, kind: "time", labels: exact, timestamps });
        }
        continue;
      }
    }

    const numbers = cells.map(numericText);
    const hasNumbers = numbers.some((number) => number !== null);
    if (!identifier && header !== "year" && hasNumbers && numbers.every((number, row) => number !== null || cells[row] === null)) {
      if (result.rows.length === 1 && result.columns.length === 1) {
        metric = { kind: "metric", label: column.name, value: exact[0] };
      }
      if (numbers.some((number) => number !== null && (!isSafeNumber(number) || !Number.isFinite(Number(number))))) {
        hasUnsafeMeasure = true;
        continue;
      }

      measures.push({ ...column, exact, values: numbers.map((number) => number === null ? null : Number(number)) });
      continue;
    }

    const hasLabels = cells.every((value) => (
      (typeof value === "string" && value.trim().length > 0) || typeof value === "boolean" ||
      (identifier && typeof value === "number" && Number.isFinite(value))
    ));
    if (hasLabels && new Set(exact).size === cells.length) {
      dimensions.push({ ...column, kind: identifier ? "identifier" : "category", labels: exact });
    }
  }

  return { dimensions, measures, hasUnsafeMeasure, metric };
}

export function projectChart(choice: Exclude<ChartChoice, MetricChoice>, measureIndex: number | null): ChartPlot {
  if (choice.kind === "scatter") {
    const { x, y } = choice;
    return {
      kind: "scatter",
      xName: x.name,
      yName: y.name,
      points: x.values.map((value, index) => ({
        x: value!,
        y: y.values[index]!,
        xText: x.exact[index],
        yText: y.exact[index],
        row: index + 1,
      })),
    };
  }

  const { dimension } = choice;
  const measure = choice.measures.find(({ index }) => index === measureIndex) ?? choice.measures[0];
  const points = dimension.labels.map((label, index) => ({
    label,
    value: measure.values[index],
    valueText: measure.exact[index],
    timestamp: dimension.kind === "time" ? dimension.timestamps[index] : undefined,
  }));
  if (dimension.kind === "time") points.sort((a, b) => a.timestamp! - b.timestamp!);

  return { kind: choice.kind, dimensionName: dimension.name, measureName: measure.name, points };
}
