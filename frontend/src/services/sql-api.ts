import { isSafeNumber, parse } from "lossless-json";

type SqlRequest = { question: string };

type JsonValue =
  | null | boolean | number | string
  | JsonValue[] | { [key: string]: JsonValue };

export type SqlResult = { columns: string[]; rows: JsonValue[][] };

export type SqlResponse = {
  question: string;
  summary: string;
  summary_source: "llm" | "deterministic" | "fallback";
  attempts: number;
  latency_ms: number;
} & (
  | { status: "success"; sql: string; result: SqlResult }
  | {
      status: "unsupported" | "needs_clarification" | "failed";
      sql: null;
      result: null;
    }
);

export type SqlApiError =
  | { kind: "network" }
  | { kind: "http"; status: number }
  | { kind: "invalid_response" };

type SqlApiOutcome =
  | { ok: true; response: SqlResponse }
  | { ok: false; error: SqlApiError };

export const maxQuestionLength = 2000;

const questionWhitespace = /\p{White_Space}/u;

export function normalizeQuestion(draft: string) {
  // Pydantic trims Unicode whitespace and counts code points instead of UTF-16 units.
  const characters = Array.from(draft);
  const start = characters.findIndex((character) => !questionWhitespace.test(character));
  if (start === -1) return { question: "", length: 0 };

  const end = characters.findLastIndex((character) => !questionWhitespace.test(character)) + 1;
  return { question: characters.slice(start, end).join(""), length: end - start };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isSqlResult(value: unknown): value is SqlResult {
  if (!isObject(value) || !Array.isArray(value.columns) || !value.columns.every((column) => typeof column === "string")) {
    return false;
  }

  // JSON parsing already guarantees that cell values are JSON values.
  const columnCount = value.columns.length;
  return Array.isArray(value.rows) && value.rows.every((row) => Array.isArray(row) && row.length === columnCount);
}

export function isSqlResponse(value: unknown): value is SqlResponse {
  if (
    !isObject(value) ||
    typeof value.question !== "string" ||
    typeof value.summary !== "string" ||
    !Number.isInteger(value.attempts) ||
    !Number.isFinite(value.latency_ms) ||
    (value.summary_source !== "llm" && value.summary_source !== "deterministic" && value.summary_source !== "fallback")
  ) {
    return false;
  }

  if (value.status === "success") {
    return typeof value.sql === "string" && isSqlResult(value.result);
  }

  return (
    (value.status === "unsupported" || value.status === "needs_clarification" || value.status === "failed") &&
    value.sql === null &&
    value.result === null
  );
}

export async function requestSql(request: SqlRequest): Promise<SqlApiOutcome> {
  let response: Response;
  try {
    response = await fetch("/agent/sql", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
    });
  } catch {
    return { ok: false, error: { kind: "network" } };
  }

  if (!response.ok) {
    return { ok: false, error: { kind: "http", status: response.status } };
  }

  let body: string;
  try {
    body = await response.text();
  } catch {
    return { ok: false, error: { kind: "network" } };
  }

  let payload: unknown;
  try {
    payload = parse(body, null, { parseNumber: (literal) => isSafeNumber(literal) ? Number(literal) : literal });
  } catch {
    return { ok: false, error: { kind: "invalid_response" } };
  }

  if (!isSqlResponse(payload)) {
    return { ok: false, error: { kind: "invalid_response" } };
  }

  return { ok: true, response: payload };
}
