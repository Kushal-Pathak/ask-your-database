import assert from "node:assert/strict";
import { test } from "node:test";

import { resultCsv, resultValueText, sortResultRows } from "../src/features/chat/result-data.ts";

test("sorts numbers and exact decimal strings stably without changing the original rows", () => {
  const rows = [
    ["9223372036854775807", "large"],
    ["0.10000000000000000002", "high"],
    [null, "missing"],
    ["0.10000000000000000001", "low"],
    [10, "integer"],
    ["1e1", "equal integer"],
    ["-9.99", "negative"],
    ["9223372036854775806", "near large"],
  ];

  assert.deepEqual(sortResultRows(rows, { column: 0, direction: "ascending" }).map((row) => row[1]), [
    "negative", "low", "high", "integer", "equal integer", "near large", "large", "missing",
  ]);
  assert.deepEqual(sortResultRows(rows, { column: 0, direction: "descending" }).map((row) => row[1]), [
    "large", "near large", "integer", "equal integer", "high", "low", "negative", "missing",
  ]);
  assert.deepEqual(sortResultRows(rows, null).map((row) => row[1]), [
    "large", "high", "missing", "low", "integer", "equal integer", "negative", "near large",
  ]);
});

test("sorts ISO values by chronology and preserves sub-millisecond order", () => {
  const rows = [
    ["2026-11-30T05:45:00.000002+05:45"],
    ["2026-11-30T00:00:00.000001Z"],
    ["2026-11-30"],
    ["2026-11-29T19:01:00-05:00"],
  ];

  assert.deepEqual(sortResultRows(rows, { column: 0, direction: "ascending" }), [rows[2], rows[1], rows[0], rows[3]]);
});

test("keeps zero-padded codes as text and orders booleans", () => {
  const rows = [["01", true], ["9", false], ["10", true], [null, null]];
  assert.deepEqual(sortResultRows(rows, { column: 0, direction: "ascending" }), [rows[0], rows[2], rows[1], rows[3]]);
  assert.deepEqual(sortResultRows(rows, { column: 1, direction: "ascending" }), [rows[1], rows[0], rows[2], rows[3]]);
  assert.equal(resultValueText(null), "NULL");
  assert.equal(resultValueText({ items: ["3.000", true, null] }), '{"items":["3.000",true,null]}');
});

test("quotes headers and fields and leaves commas, embedded quotes, line breaks, and NULL usable", () => {
  assert.equal(
    resultCsv(["same", "same", 'header, "quoted"', "NULL test"], [['Paris, France', 'say "hello"', "first\nsecond", null]]),
    '"same","same","header, ""quoted""","NULL test"\r\n"Paris, France","say ""hello""","first\nsecond",""\r\n',
  );
  assert.equal(resultCsv(["empty"], []), '"empty"\r\n');
});

test("escapes formula-like data and headers while keeping exact numeric literals", () => {
  const rows = [[" \t=1+2", "＠text", "-word", "\rstart", "-9223372036854775808", "-123.4500"]];
  assert.equal(
    resultCsv(["=header", "safe", "safe", "safe", "safe", "safe"], rows),
    '\"\'=header\",\"safe\",\"safe\",\"safe\",\"safe\",\"safe\"\r\n\"\' \t=1+2\",\"\'＠text\",\"\'-word\",\"\'\rstart\",\"-9223372036854775808\",\"-123.4500\"\r\n',
  );
});

test("exports all rows passed in active sort order without a page boundary", () => {
  const rows = Array.from({ length: 21 }, (_, index) => [index + 1]);
  const sorted = sortResultRows(rows, { column: 0, direction: "descending" });
  const expected = ['"count"', ...Array.from({ length: 21 }, (_, index) => `"${21 - index}"`), ""].join("\r\n");
  assert.equal(resultCsv(["count"], sorted), expected);
});
