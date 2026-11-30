# Ask Your Database

Ask Your Database is a Text-to-SQL application that allows users to ask questions about a PostgreSQL database in natural language. It uses Claude to understand questions, generate SQL and explain the results. Failed SQL queries can be corrected and retried automatically.

## Tech stack

Python, FastAPI, Pydantic, PostgreSQL 16, Psycopg, Anthropic Claude, SQLGlot and Docker Compose.

## Architecture

```mermaid
flowchart TD
    A[User question] --> B[FastAPI endpoint]
    B --> C[SQL agent]
    C --> D[Discover database schema]
    D --> E[Decompose question]
    E --> F[Generate SQL]
    F --> G[Validate SQL]
    G -->|Allowed| H[Execute in PostgreSQL]
    G -->|Rejected| I{Attempts remaining?}
    H -->|Execution error| I
    I -->|Yes: send error feedback| F
    I -->|No| J[Fallback response]
    E -->|Unsupported or unclear| J
    H -->|Success| K[Summarize result]
    K --> L[Return JSON response]
    J --> L
```

The pipeline allows two total SQL attempts. The agent allows three. SQL is validated before execution and the database connection is read-only. The benchmark evaluator runs separately from the application.

## Project structure

```text
app/
  main.py            # REST API and request validation
  database.py        # Read-only PostgreSQL connection
  schema.py          # Discover tables, columns and relationships
  llm.py             # Claude API communication
  decomposer.py      # Understand the question
  sql_generator.py   # Generate SQL and correct failed SQL
  validator.py       # Restrict allowed SQL operations
  executor.py        # Execute validated SQL
  pipeline.py        # Coordinate SQL generation and execution
  agent.py           # Add summaries and fallback responses
benchmarks/          # Benchmark preparation and evaluation
  private/           # Benchmark inputs and generated results
data/               # Sample database and question dataset
docker/             # Database initialization scripts
docs/               # Technical documentation
```

## Installation

### 1. Install prerequisites

- Python 3.14 (the development version used for this project)
- Git
- Docker with Docker Compose, running locally
- An [Anthropic API key](https://console.anthropic.com/) with access to a supported model

### 2. Clone the repository and install dependencies

```bash
git clone https://github.com/Kushal-Pathak/ask-your-database.git
cd ask-your-database
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
```

### 3. Configure the environment

```bash
cp .env.example .env
```

Open `.env` and set `DB_ADMIN_PASSWORD`, `DB_PASSWORD` and `ANTHROPIC_API_KEY`. Set `ANTHROPIC_MODEL` to a model available to your API account. The recorded benchmark used `claude-sonnet-5-5`.

Keep the default database name `classicmodels` and reader role `agent_reader` for local setup. The database is exposed locally on port `5433`. Never commit `.env`.

### 4. Start PostgreSQL

Make sure `data/seed.sql` exists. If it is not included in your checkout, obtain the approved seed file before continuing.

```bash
docker compose up -d
docker compose ps
```

The first startup loads the sample data and creates the read-only database user. Wait until the database is healthy. Initialization scripts run only when the database volume is first created.

## Run the application

```bash
python -m uvicorn app.main:app --reload
```

Open [Swagger API documentation](http://127.0.0.1:8000/docs) to try the API.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/health` | Check application health |
| GET | `/health/db` | Check database connectivity |
| POST | `/agent/sql` | Ask a database question |

Example (run in another terminal):

```bash
curl -X POST http://127.0.0.1:8000/agent/sql \
  -H 'Content-Type: application/json' \
  -d '{"question":"Total number of customers"}'
```

The response includes the generated SQL, result columns and rows, a simple summary, status, number of attempts and response time. For the sample database, the answer is 122 customers.

## Testing

Run the following commands from the project root with the virtual environment active and PostgreSQL running.

### 1. Check the application

With the API server running:

```bash
curl http://127.0.0.1:8000/health
curl http://127.0.0.1:8000/health/db
```

### 2. Test the SQL pipeline directly

```bash
python -m app.pipeline "Total number of customers"
python -m app.pipeline "Count customers per country"
python -m app.pipeline "Delete all customers"
```

The first two questions should return results. The last request should be rejected. These commands use the Claude API.

### 3. Test safety, retries and fallback behavior

If `benchmarks/check_behavior.py` is included in your checkout:

```bash
python -m benchmarks.check_behavior
```

This uses simulated LLM responses and real PostgreSQL execution. No Claude API calls are needed.

### 4. Run the benchmark

A verified `benchmark.json` and its matching `verification.json` must be present in the same folder under `benchmarks/private/results/`. If they are missing, obtain the benchmark inputs and run `python -m benchmarks.prepare` first.

Start with a small test, then run the full evaluation:

```bash
python -m benchmarks.evaluate --mode both --limit 2
python -m benchmarks.evaluate --mode both
```

The evaluator selects the latest verified benchmark by default. Use `--benchmark PATH` to select a specific verified file. The full run tests 50 questions per system and uses paid API calls. The API server is not required.

New CSV and JSON reports are saved under `benchmarks/private/evaluations/`. Execution logs are stored in `logs/pipeline.log`.

## Benchmark results

Baseline: 50 questions per system, Classic Models sample database, Claude Sonnet (`claude-sonnet-5-5`), November 30, 2026.

| Metric | SQL pipeline | SQL agent |
| --- | ---: | ---: |
| Execution success | 100% | 100% |
| Strict result accuracy | 84% (42/50) | 86% (43/50) |
| Mean response time | 4.40 s | 6.52 s |

The evaluator compares result values and structure, not just SQL text. Column-selection differences can cause mismatches even when SQL runs successfully. No retries were needed in this benchmark, so retry recovery could not be measured from these results. Model outputs may vary between runs.

## Safety and limitations

This is a local prototype for sample data, not a production-ready database service. It supports a restricted set of SELECT queries, uses a read-only database role, a five-second statement timeout and a 10,000-row return limit. The agent sends up to five result rows to Claude for summarization. It does not have authentication, and SQL execution success does not guarantee a correct answer. Do not expose it publicly or connect confidential data without additional security controls.

## Stop the application

Press `Ctrl+C` in the API terminal, then run `docker compose down`. This keeps the database volume and its data.
