"""Evaluate the pipeline and agent against the verified benchmark.

Run from the project root: python -m benchmarks.evaluate --mode both
"""
import argparse
import csv
import hashlib
import json
import os
import re
from datetime import date, datetime, timezone
from decimal import Decimal
from pathlib import Path
from statistics import mean, median
from time import perf_counter

from benchmarks.prepare import comparable, load_json

ROOT = Path(__file__).resolve().parent.parent
PRIVATE = ROOT / "benchmarks" / "private"


def compare_results(expected, actual, ordered=False):
    """Compare full result rows, not the text of the SQL."""
    expected_cols = expected["columns"]
    actual_cols = actual["columns"]
    expected_rows = expected["rows"]
    actual_rows = actual["rows"]

    if len(expected_cols) != len(actual_cols):
        return False, "Different column count; review projection"
    if len(expected_rows) != len(actual_rows):
        return False, "Different row count"
    if any(len(row) != len(actual_cols) for row in actual_rows):
        return False, "Invalid result shape"

    # If the same unique column names occur in a different order, align them.
    if (len(set(expected_cols)) == len(expected_cols)
            and len(set(actual_cols)) == len(actual_cols)
            and set(expected_cols) == set(actual_cols)):
        positions = [actual_cols.index(name) for name in expected_cols]
        actual_rows = [[row[i] for i in positions] for row in actual_rows]
        same = comparable(expected_rows, ordered) == comparable(actual_rows, ordered)
        return same, "Match" if same else "Different row values"

    # Different aliases may still represent the same requested columns.
    # Compare by position, then flag for manual semantic review.
    same = comparable(expected_rows, ordered) == comparable(actual_rows, ordered)
    if same and expected_rows:
        return True, "Positional match; review column aliases/meaning"
    if same and expected_cols == actual_cols:
        return True, "Match"
    return False, "Different column labels or values; review manually"


def syntax_valid(sql):
    if not sql:
        return False
    import sqlglot
    from sqlglot.errors import ErrorLevel, SqlglotError
    try:
        statements = sqlglot.parse(sql, read="postgres", error_level=ErrorLevel.RAISE)
        return len(statements) == 1 and statements[0] is not None
    except SqlglotError:
        return False


def sql_text_matches(expected, actual):
    # Diagnostic only: ignore surrounding whitespace and one trailing semicolon.
    return bool(actual) and expected.strip().removesuffix(";") == actual.strip().removesuffix(";")


def json_default(value):
    if isinstance(value, Decimal):
        return str(value)
    if isinstance(value, (date, datetime)):
        return value.isoformat()
    if isinstance(value, (bytes, memoryview)):
        return bytes(value).hex()
    raise TypeError(f"Unsupported value: {type(value)}")


def evaluate_question(item, runner, mode):
    start = perf_counter()
    try:
        # Only the question goes into the application. Never pass ground truth.
        response = runner(item["question"])
    except Exception as exc:
        response = {"status": "failed", "error": str(exc)[:500],
                    "attempts": 0, "history": []}

    history = response.get("history", [])
    first = history[0] if history else {}
    actual = response.get("result")
    expected = item["expected_result"]
    executed = response.get("status") == "success" and actual is not None
    correct, note = compare_results(expected, actual, item["ordered"]) if executed else (False, "No successful result")
    sql = response.get("sql")
    retry_eligible = first.get("status") == "failed"
    join_required = bool(re.search(r"\bJOIN\b", item["expected_sql"], re.I))

    return {
        "id": item["id"], "question": item["question"],
        "category": item["category"], "expected_sql": item["expected_sql"],
        "generated_sql": sql, "sql_text_match": sql_text_matches(item["expected_sql"], sql),
        "first_sql_parses": syntax_valid(first.get("sql") or (sql if response.get("attempts") == 1 else None)),
        "final_sql_parses": syntax_valid(sql),
        "first_execution_success": first.get("status") == "success",
        "execution_success": executed, "result_correct": correct,
        "comparison_note": note, "expected_rows": len(expected["rows"]),
        "actual_rows": len(actual["rows"]) if actual is not None else None,
        "attempts": response.get("attempts", 0),
        "retries": max(0, response.get("attempts", 0) - 1),
        "retry_eligible": retry_eligible,
        "retry_recovered": retry_eligible and executed,
        "retry_recovered_correct": retry_eligible and correct,
        "status": response.get("status", "failed"), "error": response.get("error"),
        "latency_ms": response.get("latency_ms", round((perf_counter() - start) * 1000, 2)),
        "summary": response.get("summary"), "summary_source": response.get("summary_source"),
        "schema_review": "REVIEW" if sql else "NO_SQL",
        "join_review": "REVIEW" if join_required else "N/A",
        "summary_review": "REVIEW" if mode == "agent" else "N/A",
        "decomposition": response.get("decomposition"),
        "actual_result": actual, "history": history,
    }


def rate(numerator, denominator):
    return round(100 * numerator / denominator, 2) if denominator else None


def timing_stats(values):
    if not values:
        return None
    values = sorted(values)
    # Nearest-rank p95, no extra statistics library required.
    p95_index = (95 * len(values) + 99) // 100 - 1
    return {"samples": len(values), "mean_ms": round(mean(values), 2),
            "median_ms": round(median(values), 2), "p95_ms": round(values[p95_index], 2)}


def calculate_metrics(records):
    total = len(records)
    success = sum(r["execution_success"] for r in records)
    correct = sum(r["result_correct"] for r in records)
    eligible = sum(r["retry_eligible"] for r in records)
    recovered = sum(r["retry_recovered"] for r in records)
    recovered_correct = sum(r["retry_recovered_correct"] for r in records)
    categories = {}
    for row in records:
        bucket = categories.setdefault(row["category"], {"total": 0, "correct": 0})
        bucket["total"] += 1
        bucket["correct"] += int(row["result_correct"])
    for bucket in categories.values():
        bucket["execution_accuracy_pct"] = rate(bucket["correct"], bucket["total"])

    return {
        "questions": total, "successful": success, "correct": correct,
        "failed_execution": total - success, "executed_but_incorrect": success - correct,
        "first_sql_parse_rate_pct": rate(sum(r["first_sql_parses"] for r in records), total),
        "final_sql_parse_rate_pct": rate(sum(r["final_sql_parses"] for r in records), total),
        "first_execution_success_rate_pct": rate(sum(r["first_execution_success"] for r in records), total),
        "execution_success_rate_pct": rate(success, total),
        "execution_accuracy_pct": rate(correct, total),
        "exact_sql_text_match_rate_pct": rate(sum(r["sql_text_match"] for r in records), total),
        "retry_eligible": eligible, "retry_recovered": recovered,
        "retry_recovered_correct": recovered_correct,
        "retry_recovery_rate_pct": rate(recovered, eligible),
        "retry_correct_rate_pct": rate(recovered_correct, eligible),
        "end_to_end_latency": timing_stats([r["latency_ms"] for r in records]),
        "generation_latency": timing_stats([h["generation_ms"] for r in records for h in r["history"] if "generation_ms" in h]),
        "validation_execution_latency": timing_stats([h["execution_ms"] for r in records for h in r["history"] if "execution_ms" in h]),
        "by_category": categories,
        "manual_review_required": ["schema correctness", "join correctness", "summary quality (agent only)", "column semantics/alternative valid projections"],
    }


CSV_FIELDS = [
    "id", "question", "category", "expected_sql", "generated_sql", "sql_text_match",
    "first_sql_parses", "final_sql_parses", "first_execution_success", "execution_success",
    "result_correct", "comparison_note", "expected_rows", "actual_rows", "attempts", "retries",
    "retry_eligible", "retry_recovered", "retry_recovered_correct", "status", "error", "latency_ms",
    "summary", "summary_source", "schema_review", "join_review", "summary_review",
]


def save_report(output, metadata, records):
    # Save after each question so completed work survives an interrupted run.
    report = {**metadata, "complete": len(records) == metadata["planned_questions"],
              "metrics": calculate_metrics(records), "questions": records}
    temporary = output / "report.json.tmp"
    temporary.write_text(json.dumps(report, default=json_default, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    temporary.replace(output / "report.json")
    temporary = output / "report.csv.tmp"
    with temporary.open("w", encoding="utf-8", newline="") as file:
        writer = csv.DictWriter(file, fieldnames=CSV_FIELDS, extrasaction="ignore")
        writer.writeheader()
        writer.writerows(records)
    temporary.replace(output / "report.csv")


def run_evaluation(mode, items, benchmark_path, output):
    if mode == "pipeline":
        from app.pipeline import run_pipeline
        runner = run_pipeline  # Default: 2 total SQL attempts
    else:
        from app.agent import run_agent
        runner = run_agent  # 3 total SQL attempts, plus summary

    output.mkdir(parents=True, exist_ok=False)
    metadata = {
        "mode": mode, "model": os.getenv("ANTHROPIC_MODEL", "unknown"),
        "benchmark": str(benchmark_path.relative_to(ROOT)) if benchmark_path.is_relative_to(ROOT) else str(benchmark_path),
        "benchmark_sha256": hashlib.sha256(benchmark_path.read_bytes()).hexdigest(),
        "planned_questions": len(items), "max_sql_attempts": 2 if mode == "pipeline" else 3,
        "comparison_policy": "Exact normalized row values, duplicate-aware; ignore row order unless requested; align matching unique column names; otherwise compare positionally and flag aliases. Automatic score requires semantic review.",
        "timing_policy": "Execution timing includes validation, connection and retrieval. Generation timing is available only for recorded SQL attempts with instrumentation.",
    }
    records = []
    for item in items:
        row = evaluate_question(item, runner, mode)
        records.append(row)
        save_report(output, metadata, records)
        verdict = "PASS" if row["result_correct"] else "WRONG" if row["execution_success"] else "FAIL"
        print(f"[{mode}] {len(records)}/{len(items)} {item['id']}: {verdict} | attempts={row['attempts']} | {row['latency_ms']} ms", flush=True)

    metrics = calculate_metrics(records)
    print(f"\n{mode.upper()} RESULTS: {metrics['correct']}/{metrics['questions']} correct")
    print(f"Execution success: {metrics['execution_success_rate_pct']}%")
    print(f"Execution accuracy: {metrics['execution_accuracy_pct']}%")
    print(f"Retry recovery: {metrics['retry_recovery_rate_pct']}%" if metrics["retry_recovery_rate_pct"] is not None else "Retry recovery: N/A (no eligible failures)")
    print(f"Reports: {output}\n", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--mode", choices=["pipeline", "agent", "both"], default="both")
    parser.add_argument("--benchmark", type=Path, help="Path to a verified benchmark.json")
    parser.add_argument("--limit", type=int, default=50, choices=range(1, 51), metavar="1..50")
    args = parser.parse_args()

    candidates = sorted((PRIVATE / "results").glob("*/benchmark.json"))
    path = args.benchmark.resolve() if args.benchmark else (candidates[-1] if candidates else None)
    if path is None or not path.is_file():
        parser.error("Verified benchmark.json not found. Run benchmarks.prepare or use --benchmark PATH.")
    verification_path = path.with_name("verification.json")
    if not verification_path.is_file():
        parser.error("The benchmark needs its verification.json beside it.")
    verification = load_json(verification_path)
    if verification.get("passed") != 50 or verification.get("total") != 50:
        parser.error("Benchmark preparation did not verify all 50 questions.")
    if hashlib.sha256((ROOT / "data" / "seed.sql").read_bytes()).hexdigest() != verification.get("seed_sha256"):
        parser.error("The seed file differs from the verified benchmark.")
    items = load_json(path)
    if len(items) != 50 or len({i["id"] for i in items}) != 50:
        parser.error("Expected 50 unique benchmark questions.")
    print(f"Using benchmark: {path}\n", flush=True)
    run_id = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S%fZ")
    modes = ["pipeline", "agent"] if args.mode == "both" else [args.mode]
    for mode in modes:
        run_evaluation(mode, items[:args.limit], path, PRIVATE / "evaluations" / run_id / mode)


if __name__ == "__main__":
    main()
