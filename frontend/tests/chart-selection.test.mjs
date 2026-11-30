import assert from "node:assert/strict";
import { test } from "node:test";

import { projectChart } from "../src/features/chat/chart-data.ts";
import { recommendCharts } from "../src/features/chat/chart-selection.ts";

const chartKinds = (result) => recommendCharts(result).choices.map(({ kind }) => kind);

test("shows exact scalar measures and leaves numeric identifiers in the table", () => {
  const result = { columns: ["total_sales"], rows: [["123456789123456789.01"]] };
  assert.deepEqual(recommendCharts(result), {
    choices: [{ kind: "metric", label: "total_sales", value: "123456789123456789.01" }],
  });
  assert.deepEqual(chartKinds({ columns: ["customerNumber"], rows: [[122]] }), []);
  assert.deepEqual(chartKinds({ columns: ["month"], rows: [[1]] }), []);
  assert.deepEqual(chartKinds({ columns: ["total_sales"], rows: [[null]] }), []);
});

test("builds bars in backend order and distinguishes duplicate measures by position", () => {
  const result = { columns: ["country", "total", "total"], rows: [["Spain", "12.00", 3], ["Japan", "29.00", 4]] };
  const { choices } = recommendCharts(result);
  assert.deepEqual(choices.map(({ kind }) => kind), ["bar"]);
  assert.deepEqual(choices[0].measures.map(({ name }) => name), ["total (column 2)", "total (column 3)"]);
  const plot = projectChart(choices[0], 1);
  assert.deepEqual(plot.points.map(({ label, value, valueText }) => [label, value, valueText]), [
    ["Spain", 12, "12.00"], ["Japan", 29, "29.00"],
  ]);
  assert.equal(projectChart(choices[0], 2).points[0].value, 3);
});

test("recognizes a temporal series, sorts its projection and preserves raw labels and NULL gaps", () => {
  const result = {
    columns: ["paymentDate", "total"],
    rows: [["2026-11-30", "0.00"], ["2026-01-01", "1632.10"], ["2026-02-19", null]],
  };
  const original = structuredClone(result);
  const { choices } = recommendCharts(result);
  assert.deepEqual(choices.map(({ kind }) => kind), ["line", "bar"]);
  const { points } = projectChart(choices[0], null);
  assert.deepEqual(points.map(({ label, value, valueText }) => [label, value, valueText]), [
    ["2026-01-01", 1632.1, "1632.10"], ["2026-02-19", null, "NULL"], ["2026-11-30", 0, "0.00"],
  ]);
  assert.notEqual(points[1].timestamp - points[0].timestamp, points[2].timestamp - points[1].timestamp);
  assert.deepEqual(result, original);
  assert.deepEqual(projectChart(choices[1], null).points.map(({ label }) => label), points.map(({ label }) => label));
});

test("accepts recognized period and year labels, but rejects missing and repeated dimensions", () => {
  assert.deepEqual(chartKinds({ columns: ["month", "sales"], rows: [["2026-03", 4], ["2026-11", 9]] }), ["line", "bar"]);
  assert.deepEqual(chartKinds({ columns: ["year", "sales"], rows: [[2026, 4], [2025, 9]] }), ["line", "bar"]);
  assert.deepEqual(chartKinds({ columns: ["label", "total"], rows: [["same", 1], ["same", 2]] }), []);
  assert.deepEqual(chartKinds({ columns: ["label", "total"], rows: [["one", 1], [null, 2]] }), []);
  assert.deepEqual(chartKinds({ columns: ["date", "total"], rows: [["2026-01-01T09:00:00+09:00", 1], ["2026-01-01T00:00:00Z", 2]] }), []);
});

test("excludes unsafe measures from plots without coercing them", () => {
  const result = { columns: ["country", "total"], rows: [["A", "123456789123456789.01"], ["B", "0.10"]] };
  assert.deepEqual(recommendCharts(result), { choices: [], limit: "precision" });
});

test("requires a complete, positively valued and explicitly named share before offering a donut", () => {
  const qualifying = { columns: ["group", "share_of_total"], rows: [["A", "0.25"], ["B", "0.75"]] };
  assert.deepEqual(chartKinds(qualifying), ["bar", "donut"]);
  assert.deepEqual(chartKinds({ columns: ["group", "pct_of_total"], rows: [["A", 25], ["B", 75]] }), ["bar", "donut"]);
  assert.deepEqual(chartKinds({ ...qualifying, columns: ["group", "count"] }), ["bar"]);
  assert.deepEqual(chartKinds({ ...qualifying, rows: [["A", "0.25"], ["B", "0.50"]] }), ["bar"]);
  assert.deepEqual(chartKinds({ ...qualifying, rows: [["A", 1], ["B", 0]] }), ["bar"]);
  assert.deepEqual(chartKinds({ ...qualifying, rows: [["A", 1], ["B", null]] }), ["bar"]);
  assert.deepEqual(chartKinds({ ...qualifying, rows: [["A", 25], ["B", 25], ["C", 25], ["D", 5], ["E", 10], ["F", 10]] }), ["bar"]);
});

test("compares paired measures on scatter axes and excludes identifiers and incomplete pairs", () => {
  const result = { columns: ["productCode", "buyPrice", "MSRP"], rows: [[1001, "20.00", 45], [1002, "32.00", 57], [1003, "42.00", 70]] };
  const { choices } = recommendCharts(result);
  assert.deepEqual(choices.map(({ kind }) => kind), ["bar", "scatter"]);
  assert.deepEqual(projectChart(choices[1], null), {
    kind: "scatter", xName: "buyPrice", yName: "MSRP",
    points: [
      { x: 20, y: 45, xText: "20.00", yText: "45", row: 1 },
      { x: 32, y: 57, xText: "32.00", yText: "57", row: 2 },
      { x: 42, y: 70, xText: "42.00", yText: "70", row: 3 },
    ],
  });
  assert.deepEqual(chartKinds({ columns: ["buyPrice", "MSRP"], rows: result.rows.map((row) => row.slice(1)) }), ["scatter"]);
  assert.deepEqual(chartKinds({ ...result, rows: [[1001, 20, 1], [1002, 21, 1], [1003, 22, 1]] }), ["bar"]);
  assert.deepEqual(chartKinds({ ...result, rows: [[1001, 20, 1], [1002, 21, null], [1003, 22, 5]] }), ["bar"]);
});

test("keeps empty, text-only and oversized results in the table", () => {
  assert.deepEqual(recommendCharts({ columns: ["count"], rows: [] }), { choices: [] });
  assert.deepEqual(chartKinds({ columns: ["words"], rows: [["one"], ["two"]] }), []);
  const categorical = (count) => ({ columns: ["label", "count"], rows: Array.from({ length: count }, (_, index) => [`Label ${index}`, index]) });
  const temporal = (count) => ({ columns: ["year", "count"], rows: Array.from({ length: count }, (_, index) => [1900 + index, index]) });
  const scatter = (count) => ({ columns: ["units", "cost"], rows: Array.from({ length: count }, (_, index) => [index, index * 2]) });
  assert.deepEqual(chartKinds(categorical(30)), ["bar"]);
  assert.deepEqual(recommendCharts(categorical(31)), { choices: [], limit: "bar-size" });
  assert.deepEqual(chartKinds(temporal(120)), ["line"]);
  assert.deepEqual(recommendCharts(temporal(121)), { choices: [], limit: "line-size" });
  assert.deepEqual(chartKinds(scatter(200)), ["scatter"]);
  assert.deepEqual(recommendCharts(scatter(201)), { choices: [], limit: "result-size" });
});
