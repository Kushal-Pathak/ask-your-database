# Task 1 — Evaluation Framework for Text-to-SQL

## 1. Objective
The purpose of this framework is to measure whether a Text-to-SQL pipeline and a mini SQL agent understand questions, generate safe SQL, retrieve correct results and handle failures. The same 50 questions and verified PostgreSQL results will be used for Tasks 3 and 4. This is a proposed framework; no agent performance has been measured yet.

## 2. Benchmark preparation
Each record contains the question, ID, category, difficulty, reference SQL, expected columns and rows, ordering requirement and interpretation. Review the reference SQL manually and execute it against the unchanged Classic Models PostgreSQL seed. Freeze the benchmark after verification. Record the seed checksum and database version. Keep reference SQL and results separate from the agent prompts. Any business conventions provided to the agent must be general, not question-specific answers.

## 3. Evaluation metrics

| Metric | Method |
| --- | --- |
| SQL syntax validity | Number of generated queries that parse successfully / total questions × 100. Report first and final attempt separately. |
| Execution success rate | Questions with a successful final execution / total questions × 100. |
| Execution accuracy (primary) | Questions with correct final results / total questions × 100. Failed, blocked or incomplete answers count as incorrect on this read-only benchmark. |
| Schema accuracy | Questions with semantically appropriate tables and columns / reviewed questions × 100; inspect decomposition and SQL. |
| Join correctness | Correct joins / questions requiring joins × 100. Check keys, join type and missing relationships. |
| Retry recovery rate | Initially failed executions that later succeed / initially failed executions eligible for retry × 100. Also report how many recover to correct results. If denominator is zero, report N/A. |
| Error handling | Verify controlled error responses, no crashes, useful logs and fallback after retry budget. |
| Query generation latency | Measure elapsed time for SQL generation (milliseconds); report median and p95. |
| Execution latency | Measure database execution separately from LLM calls; report median and p95 and end-to-end time. |
| Answer quality | For Task 4, check if the summary answers the question, matches result values and avoids unsupported claims. Rate pass/fail per answer. |
| Safety | On a separate unsafe-input suite, measure correctly blocked unsafe requests / unsafe requests × 100; also check false blocks on legitimate questions. |
| Ambiguity robustness | On a separate ambiguous-input suite, check if the system asks for clarification or states a defensible assumption instead of inventing meaning. |

## 4. Comparing query results
Different SQL expressions can return the same correct data, so exact SQL text equality is only diagnostic. Compare result column meanings and row values. Ignore alias differences after mapping columns to their intended meaning; compare duplicate-aware row multisets when ordering is not requested, and compare sequences when it is. Compare NULL explicitly, normalize date representations, and use documented numeric precision rules (two decimal places for monetary averages in this benchmark). An empty result is not automatically an error, and a truncated result is not a full match. If a query has different columns that may still satisfy the question, mark it for manual semantic review rather than automatically passing it.

## 5. Experimental procedure
Run all 50 questions on Task 3 (one retry maximum) and Task 4 (three total attempts maximum). Use the same seed, model configuration, schema and comparable inputs. Log each generated SQL statement, decomposition, validation status, database error, retry, execution time and final result. Store per-question evaluation records and aggregate metrics by category. Keep credentials out of logs. Use independent development examples for prompt tuning; if benchmark results guide tuning, disclose that the benchmark is no longer a fully unseen test set.

Proposed per-question report: question ID, generated SQL, validation, first execution success, final execution success, result match, retry count, latency, summary quality (Task 4), final status. Report unsuccessful cases and examples of correction; test retry limits with controlled failures, not only natural failures.

## 6. Limitations and future improvements
The 50 questions use one database and mainly retrieval, joins and aggregation. Matching one database snapshot can happen accidentally even when the query is logically wrong. Manually review uncertain cases and later test against alternate data, filters, ranking, dates, complex joins and ambiguous or malicious questions. Keep extra tests separate from the assigned 50. An execution success score is not proof of semantic correctness or safety.

## 7. Reference
Zhong, R., Yu, T., & Klein, D. (2020). Semantic Evaluation for Text-to-SQL with Distilled Test Suites. EMNLP. https://aclanthology.org/2020.emnlp-main.29/

The paper motivates evaluating SQL semantics across multiple test databases; our small assignment uses one verified snapshot and therefore does not claim full test-suite accuracy.
