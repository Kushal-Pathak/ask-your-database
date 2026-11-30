# Text-to-SQL Pipeline Evaluation

## 1. Objective
Build a schema-aware system that converts natural language into read-only PostgreSQL queries, executes them and handles errors.

## 2. Architecture and design decisions
Python, FastAPI, PostgreSQL 16, Psycopg, Anthropic Claude, Pydantic and SQLGlot are used. Schema metadata is retrieved dynamically. The first LLM call decomposes the question into intent, tables, columns, filters, joins and aggregations. The next call converts the decomposition into SQL. SQLGlot validates a single SELECT statement using an allowlist; PostgreSQL runs the approved SQL through a restricted read-only role. Validation or database errors are supplied to the generator for correction, within 2 total attempts. The system logs decomposition, generated SQL and execution outcome; recorded attempt history also includes generation and validation/execution timings.

## 3. Evaluation method
On 30 November 2026, all 50 benchmark questions were evaluated using `claude-sonnet-5-5` and the same verified benchmark. The model received the questions and schema, not the expected answers. The evaluator compared normalized results, preserving duplicates and ignoring row order where no order was requested. Different column counts are marked as mismatches. Exact SQL text equality is diagnostic, not the primary measure.

| Metric | Result |
|---|---:|
| Questions | 50 |
| SQL parser validity (first/final) | 100% / 100% |
| Successful execution | 50/50 (100%) |
| Strict result matches | 42/50 (84%) |
| Executed but mismatched | 8 |
| Failed execution | 0 |
| Exact SQL text match | 18% |
| Retry eligible questions | 0 |
| Retry recovery rate | N/A (no failures) |
| Mean end-to-end time | 4.402 s |
| Median end-to-end time | 4.207 s |
| p95 end-to-end time | 6.460 s |
| Mean SQL generation time | 2.119 s |
| Mean validation and execution time | 21.94 ms |

Execution timing includes validation, connection and retrieval, not only PostgreSQL server execution.

| Category | Correct | Total | Accuracy |
|---|---:|---:|---:|
| Retrieval | 17 | 20 | 85% |
| Join | 6 | 10 | 60% |
| Grouped Aggregation | 9 | 10 | 90% |
| Scalar Aggregation | 10 | 10 | 100% |

## 4. Successful query examples

**Q041: Total number of customers**

```sql
SELECT COUNT("customerNumber") AS total_customers FROM customers
```

Result: `[[122]]`. Status: success. Attempts: 1.

**Q043: Total revenue from payments**

```sql
SELECT SUM("amount") AS total_revenue FROM payments
```

Result: `[["8853839.23"]]`. Status: success. Attempts: 1.

**Q050: Number of employees**

```sql
SELECT COUNT("employeeNumber") AS "employee_count" FROM employees
```

Result: `[[23]]`. Status: success. Attempts: 1.

## 5. Mismatch analysis

| ID | Question | Observed difference | Rows (expected / actual) |
|---|---|---|---:|
| Q006 | Show all product lines | Returns product line and text description; omits HTML description and image. | 7 / 7 |
| Q018 | Get customer phone numbers | Adds customer number and name to phone numbers. | 122 / 122 |
| Q019 | Show product MSRP values | Adds product code and name to MSRP. | 110 / 110 |
| Q022 | Get employees with office city | Returns identifying employee fields and office city; omits extension, email and manager ID. Uses LEFT JOIN rather than INNER JOIN. | 23 / 23 |
| Q025 | Get products with product line description | Returns product identifiers and line description; omits other product attributes. Uses LEFT JOIN rather than INNER JOIN. | 110 / 110 |
| Q026 | Get customers with sales rep names | Returns customer identifiers and sales representative names; omits other customer attributes. | 122 / 122 |
| Q028 | Get employees and their manager | Returns employee and manager identification; omits some employee attributes and adds manager ID. | 23 / 23 |
| Q035 | Employees per office | Adds country to office code, city and employee count. | 7 / 7 |

All mismatches were flagged for different column counts, and all had the expected row count. The generated SQL shows extra or omitted columns; two join queries also use a different join type. Some outputs may satisfy an alternative interpretation of the question. Matching row counts and shared fields do not prove semantic equivalence, so the strict original scores are retained.

## 6. Error handling and retry evidence

All 50 benchmark questions executed on the first attempt. Natural retry recovery is therefore not measurable (N/A).

A separate controlled test run on 30 November 2026 passed all 12 checks:

| Check | Passed |
|---|---:|
| Blocking unsafe SQL | 6/6 |
| Pipeline recovery and exhaustion | 2/2 |
| Agent recovery and exhaustion | 2/2 |
| Preserving results when summary generation fails | 1/1 |
| Rejecting unsupported intent before SQL generation | 1/1 |
| **Total** | **12/12** |

Run the checks with `python -m benchmarks.check_behavior`. The tests use simulated LLM responses and a real PostgreSQL connection. They verify the control flow and safety rules covered by the tests, not the model's independent error-correction accuracy or complete system security. See the [behavior test evidence](../benchmarks/private/behavior_checks/20261130T144424264391Z.json).

## 7. Conclusion and limitations

The system executed 100% of queries and achieved 84% strict execution accuracy on this fixed 50-question dataset. The remaining mismatches concern output column selection. A single database snapshot, limited SQL grammar and model variability limit generalization. Successful SQL execution does not establish semantic correctness. Keep the baseline unchanged and document any future tuning separately.

## Evidence and reproducibility

- [Project architecture and setup](../README.md)
- [Evaluation methodology](evaluation_framework.md)
- [Verified benchmark](../benchmarks/private/results/20261130T103223036102Z/benchmark.json)
- [Full evaluation report (JSON)](../benchmarks/private/evaluations/20261130T140655172527Z/pipeline/report.json)
- [Per-question evaluation (CSV)](../benchmarks/private/evaluations/20261130T140655172527Z/pipeline/report.csv)
- [Controlled behavior test evidence](../benchmarks/private/behavior_checks/20261130T144424264391Z.json)

Recorded benchmark SHA-256: `8d062c4be39f6ce530b73644d45ede3629dfefde5148db9bd39031aba8f3c183`.
