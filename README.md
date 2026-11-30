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
