import assert from "node:assert/strict";
import { test } from "node:test";

import { maxQuestionLength, normalizeQuestion, requestSql } from "../src/services/sql-api.ts";

const request = { question: "What were total customer payments by month?" };
const success = {
  question: request.question,
  sql: "SELECT ...",
  result: {
    columns: ["month", "total", "note"],
    rows: [["2003-01-01", "123456789123456789.01", null]],
  },
  summary: "These are the monthly customer payments.",
  summary_source: "llm",
  status: "success",
  attempts: 1,
  latency_ms: 12.34,
};

test("normalizes whitespace and counts the backend's Unicode code points", () => {
  assert.deepEqual(normalizeQuestion("\t\n\u0085\u00a0"), { question: "", length: 0 });
  assert.deepEqual(normalizeQuestion(" \n customers\tper country \r"), {
    question: "customers\tper country",
    length: 21,
  });
  assert.deepEqual(normalizeQuestion("\uFEFF"), { question: "\uFEFF", length: 1 });

  const boundary = "🚀".repeat(maxQuestionLength);
  assert.deepEqual(normalizeQuestion(` ${boundary} `), { question: boundary, length: maxQuestionLength });
  assert.equal(normalizeQuestion(`${boundary}a`).length, maxQuestionLength + 1);
});

test("posts the question alone and preserves the complete response", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async () => Response.json(success));

  assert.deepEqual(await requestSql(request), { ok: true, response: success });
  assert.equal(fetch.mock.callCount(), 1);
  const [path, options] = fetch.mock.calls[0].arguments;
  assert.equal(path, "/agent/sql");
  assert.equal(options.method, "POST");
  assert.equal(options.headers["Content-Type"], "application/json");
  assert.deepEqual(JSON.parse(options.body), request);
});

test("retains exact digits for integers and numeric tokens outside JavaScript precision", async (t) => {
  const body = JSON.stringify({ ...success, result: { columns: ["data", "data", "price", "count"], rows: [] } })
    .replace('"rows":[]', '"rows":[[9223372036854775807,1.234567890123456789,"100.10",122]]');
  t.mock.method(globalThis, "fetch", async () => new Response(body));

  const outcome = await requestSql(request);
  assert.equal(outcome.ok, true);
  assert.deepEqual(outcome.response.result, {
    columns: ["data", "data", "price", "count"],
    rows: [["9223372036854775807", "1.234567890123456789", "100.10", 122]],
  });
  assert.equal(outcome.response.latency_ms, 12.34);
});

test("accepts an empty successful result and each application-level outcome", async (t) => {
  let payload = {
    ...success,
    result: { columns: ["month", "total", "note"], rows: [] },
    summary: "No matching records were found.",
    summary_source: "deterministic",
  };
  const fetch = t.mock.method(globalThis, "fetch", async () => Response.json(payload));

  assert.deepEqual(await requestSql(request), { ok: true, response: payload });
  for (const status of ["unsupported", "needs_clarification", "failed"]) {
    payload = {
      ...success,
      status,
      sql: null,
      result: null,
      summary: `Backend message for ${status}.`,
      summary_source: "fallback",
      attempts: 0,
    };
    assert.deepEqual(await requestSql(request), { ok: true, response: payload });
  }
  assert.equal(fetch.mock.callCount(), 4);
});

test("distinguishes HTTP failures from application responses without retrying", async (t) => {
  let status = 422;
  const fetch = t.mock.method(globalThis, "fetch", async () => new Response(null, { status }));

  for (status of [422, 500, 502]) {
    assert.deepEqual(await requestSql(request), { ok: false, error: { kind: "http", status } });
  }
  assert.equal(fetch.mock.callCount(), 3);
});

test("returns network errors when connecting or reading the response fails", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async () => {
    throw new TypeError("Connection failed");
  });
  assert.deepEqual(await requestSql(request), { ok: false, error: { kind: "network" } });

  fetch.mock.mockImplementation(async () => new Response(new ReadableStream({
    start(controller) {
      controller.error(new TypeError("Connection closed"));
    },
  })));
  assert.deepEqual(await requestSql(request), { ok: false, error: { kind: "network" } });
  assert.equal(fetch.mock.callCount(), 2);
});

test("rejects malformed JSON and payloads outside the API contract", async (t) => {
  let response = new Response("<html>Unexpected response</html>");
  const fetch = t.mock.method(globalThis, "fetch", async () => response);

  assert.deepEqual(await requestSql(request), { ok: false, error: { kind: "invalid_response" } });
  for (const payload of [
    {},
    { ...success, status: "unknown" },
    { ...success, result: null },
    { ...success, result: { ...success.result, rows: [["2003-01-01"]] } },
    { ...success, result: { ...success.result, columns: [17] } },
    { ...success, status: "failed" },
  ]) {
    response = Response.json(payload);
    assert.deepEqual(await requestSql(request), { ok: false, error: { kind: "invalid_response" } });
  }
  assert.equal(fetch.mock.callCount(), 7);
});
