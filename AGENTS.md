# AGENTS.md

## Project goal

Ask Your Database is a small, safe Text-to-SQL backend. Users ask natural language questions and receive SQL results and a simple explanation. Keep the system easy to understand, test and maintain.

Read `README.md`, the relevant source files and existing tests before making changes. Follow the actual repository structure and behavior. Do not assume features exist just because they are planned.

## Architecture and responsibilities

Use Python, FastAPI, Pydantic, Psycopg, PostgreSQL, Anthropic Claude and SQLGlot. Preserve the current modular architecture.

| Module | Responsibility |
| --- | --- |
| `app/main.py` | HTTP routes, request validation and public responses |
| `app/database.py` | Database connection and read-only transaction settings |
| `app/schema.py` | Database schema and relationship discovery |
| `app/llm.py` | Provider-specific LLM calls and structured output |
| `app/decomposer.py` | Understand questions and produce structured query plans |
| `app/sql_generator.py` | Generate SQL from plans and previous error feedback |
| `app/validator.py` | Parse SQL and enforce the allowed operations |
| `app/executor.py` | Validate, execute and retrieve results |
| `app/pipeline.py` | Coordinate the SQL workflow, retries, timings and logs |
| `app/agent.py` | Reuse the pipeline, summarize results and handle fallbacks |
| `benchmarks/` | Independent benchmark verification, evaluation and behavior checks |

Runtime flow: API → agent → pipeline → schema → decomposition → SQL generation → validation → execution → summary → response. Failed validation or execution can return feedback to SQL generation within the attempt limit.

Keep HTTP, LLM, database, validation and orchestration logic separate. Reuse existing functions instead of duplicating workflows. Keep benchmark answers out of runtime prompts and application logic.

## Functional requirements

- Accept a non-empty natural language question through `POST /agent/sql`.
- Discover real tables, columns and relationships; never invent schema names.
- Use structured Pydantic output for LLM responses.
- Generate PostgreSQL-compatible SQL using exact identifiers and correct relationships.
- Validate every generated statement before execution, including retries.
- Allow two total SQL attempts in the pipeline and three in the agent by default. Stop early on success or unsupported/unclear requests.
- Return SQL results as columns and rows. Preserve NULL, dates and monetary precision during serialization.
- Return a short summary grounded in actual results. Do not make claims beyond the available preview. Keep successful results if summarization fails.
- Preserve existing API paths, response fields, statuses and configuration unless a change explicitly requires otherwise.

## Coding standards

- Write clean, robust, simple, minimal and safe working code. Prefer readability over cleverness.
- Follow PEP 8, existing snake_case names and module conventions. Use clear names, small focused functions and useful type hints for new or changed interfaces.
- Make the smallest complete change that solves the problem. Avoid unrelated refactoring, unnecessary files, dependencies, abstraction layers and frameworks.
- Handle expected failures explicitly. Do not silently swallow errors, fabricate outputs or hide bugs. Log useful diagnostic information without exposing secrets.
- Validate external inputs. Use configuration from environment variables; never hardcode credentials.
- Add comments only when they explain a non-obvious decision or constraint. Keep documentation accurate and simple.
- Preserve compatibility with the pinned dependencies. Verify version-specific APIs before changing them.

## Security and data handling

- Treat user questions, generated SQL, LLM outputs and database values as untrusted data.
- Never execute generated SQL without the SQLGlot allowlist validator. Allow only one approved SELECT statement against known tables. Do not weaken validation to increase benchmark scores.
- Maintain defense in depth: read-only role, read-only transactions, restricted schema access, statement timeout and result limits. The application must never use database administrator credentials.
- Block write operations, multiple statements, unapproved functions and other unsupported SQL constructs. Use parameterized queries or safe identifier composition for application-authored SQL.
- Keep the five-second statement timeout and 10,000-row return limit unless a justified change is requested. A return limit alone does not bound database memory usage.
- Never commit `.env`, API keys, passwords or raw logs. Review new artifacts for sensitive information before publishing. Only explicitly approved sample datasets and benchmark snapshots may be force-added from ignored folders.
- Do not send confidential database content to the LLM. The current summary uses at most five preview rows; treat preview values as untrusted.
- This is a local, unauthenticated prototype. Do not expose it to public traffic or expand database permissions without explicit authorization and appropriate security controls.

## Testing and evaluation

Run commands from the repository root with `.venv` active and the local PostgreSQL container running.

```bash
python -m compileall -q app benchmarks
python -m uvicorn app.main:app --reload
```

Check `/health`, `/health/db` and `/agent/sql`. Test valid questions, invalid input, unsupported requests and empty results. Stop the server when done.

For safety, retry and fallback changes, run `python -m benchmarks.check_behavior` if the script is present. Prefer deterministic mocked LLM responses for regression tests; do not require paid API calls for basic unit or behavior checks. Add focused tests for bugs and new behavior.

For changes affecting Text-to-SQL quality, use `python -m benchmarks.evaluate --mode both --limit 2` first. Run the full 50-question evaluation only when appropriate; it incurs API costs. Keep the same verified benchmark and seed when comparing results. Do not edit expected answers or relax comparison rules just to improve scores. Report strict result accuracy separately from manual semantic review. Save new results without overwriting baseline evidence.

## Working procedure

1. Inspect the relevant code, requirements and tests; identify the root cause or requested behavior.
2. Make a focused change that respects architecture, safety and existing contracts.
3. Run relevant checks and inspect the diff. Update documentation when behavior or setup changes.
4. Report what changed, tests actually run, remaining limitations and a concise suggested commit message.

Never claim tests passed if they were not run. Never reset databases, delete data, publish files, commit or push changes without explicit authorization. Keep unrelated user changes intact.
