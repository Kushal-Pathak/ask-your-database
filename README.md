# Ask Your Database

An agentic Text-to-SQL system that allows users to query a
PostgreSQL database using natural language.

## Technology Stack

- Python
- FastAPI
- PostgreSQL
- Large Language Model (LLM)

## Local Development

Create a virtual environment:

```bash
python3 -m venv .venv
source .venv/bin/activate
```

Install dependencies:

```bash
python -m pip install -r requirements.txt
```

Start the development server:

```bash
python -m uvicorn app.main:app --reload
```

API documentation: http://127.0.0.1:8000/docs

## Database Setup

The application uses PostgreSQL 16 with Docker Compose.

1. Place the provided seed.sql inside the data directory.
2. Copy .env.example to .env.
3. Configure the database passwords.
4. Start PostgreSQL:

```bash
docker compose up -d
```

The database is initialized automatically on the first run.

The application connects using a restricted read-only database role.

## Health Checks

- GET /health — Application health
- GET /health/db — Database connectivity

## Benchmark Preparation

The system uses 50 natural language questions to evaluate
Text-to-SQL performance.

Place the private benchmark dataset inside benchmarks/private/
and the original seed inside data/seed.sql.

Run the benchmark verification:

```bash
python -m benchmarks.prepare
```

The script verifies reference SQL queries against PostgreSQL
and generates result exports and benchmark documentation.

The primary evaluation metric is execution accuracy.

Private benchmark datasets and results are excluded from
version control.
