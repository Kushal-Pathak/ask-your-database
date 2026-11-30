import { compareNumber, isNumber } from "lossless-json";

import type { SqlResult } from "@/services/sql-api";

type ResultRow = SqlResult["rows"][number];
type ResultValue = ResultRow[number];

export type ResultSort = { column: number; direction: "ascending" | "descending" };

const textCollator = new Intl.Collator();
const isoDateTime = /^(\d{4}-\d{2}-\d{2})(?:T(\d{2}:\d{2}:\d{2})(?:\.(\d{1,6}))?(Z|[+-]\d{2}:\d{2})?)?$/;
const formulaStart = /^[\p{White_Space}\p{Cc}\p{Cf}]*[=+\-@＝＋－＠]|^[\p{Zs}\p{Cf}]*[\t\r\n]/u;

export function resultValueText(value: ResultValue): string {
  if (value === null) return "NULL";
  return typeof value === "object" ? JSON.stringify(value) : String(value);
}

export function parseIsoDate(value: string) {
  const match = isoDateTime.exec(value);
  if (!match) return null;

  const [, date, clock, fraction = "", offset = "Z"] = match;
  const wholeSecondMs = Date.parse(clock ? `${date}T${clock}${offset}` : date);
  if (!Number.isFinite(wholeSecondMs)) return null;

  // Parse the offset separately from fractional seconds so sub-millisecond order is retained.
  return { wholeSecondMs, fraction: fraction.replace(/0+$/, "") };
}

function columnComparator(values: Array<string | null>) {
  if (values.every((value) => value === null || isNumber(value))) {
    return (left: number, right: number) => compareNumber(values[left]!, values[right]!);
  }

  const dates = values.map((value) => value === null ? null : parseIsoDate(value));
  if (dates.every((date, index) => date !== null || values[index] === null)) {
    return (left: number, right: number) => {
      const a = dates[left]!;
      const b = dates[right]!;
      if (a.wholeSecondMs !== b.wholeSecondMs) return a.wholeSecondMs - b.wholeSecondMs;
      if (a.fraction === b.fraction) return 0;
      return a.fraction < b.fraction ? -1 : 1;
    };
  }

  return (left: number, right: number) => textCollator.compare(values[left]!, values[right]!);
}

export function sortResultRows(rows: ResultRow[], sort: ResultSort | null): ResultRow[] {
  if (!sort) return rows;

  const values = rows.map((row) => row[sort.column] === null ? null : resultValueText(row[sort.column]));
  const compare = columnComparator(values);
  const direction = sort.direction === "ascending" ? 1 : -1;

  return rows.map((_, index) => index).sort((left, right) => {
    if (values[left] === null) return values[right] === null ? 0 : 1;
    if (values[right] === null) return -1;
    return direction * compare(left, right);
  }).map((index) => rows[index]);
}

function csvField(value: string) {
  // A signed numeric literal carries no formula. Guard other values before quoting the field.
  const safe = formulaStart.test(value) && !isNumber(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function resultCsv(columns: SqlResult["columns"], rows: ResultRow[]) {
  const headers = columns.map(csvField).join(",");
  const records = rows.map((row) => row.map((value) => csvField(value === null ? "" : resultValueText(value))).join(","));
  return [headers, ...records].join("\r\n") + "\r\n";
}
