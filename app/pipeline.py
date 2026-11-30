import json
import logging
import sys
import time

from pathlib import Path

import psycopg

from app.schema import get_database_schema
from app.decomposer import decompose_question
from app.sql_generator import generate_sql
from app.executor import execute_sql


logger = logging.getLogger(__name__)


def configure_logging():
    if logger.handlers:
        return

    log_dir = Path(__file__).resolve().parent.parent / "logs"
    log_dir.mkdir(exist_ok=True)

    handler = logging.FileHandler(
        log_dir / "pipeline.log",
        encoding="utf-8"
    )

    handler.setFormatter(logging.Formatter(
        "%(asctime)s | %(levelname)s | %(message)s"
    ))

    logger.addHandler(handler)
    logger.setLevel(logging.INFO)
    logger.propagate = False


def run_pipeline(question, *, max_attempts=2):
    configure_logging()

    if max_attempts not in (1, 2, 3):
        raise ValueError("Invalid attempt limit")

    started = time.perf_counter()

    response = {
        "question": question,
        "decomposition": None,
        "sql": None,
        "result": None,
        "status": "failed",
        "attempts": 0,
        "history": [],
        "error": None
    }

    try:
        schema = get_database_schema()

        decomposition = decompose_question(
            question,
            schema
        )

        response["decomposition"] = (
            decomposition.model_dump()
        )

        logger.info(
            "Decomposition: %s",
            decomposition.model_dump_json()
        )

        if decomposition.status != "ready":
            response["status"] = decomposition.status
            response["error"] = decomposition.reason
            return response

        previous_sql = None
        error = None

        for attempt in range(1, max_attempts + 1):

            response["attempts"] = attempt

            generation_started = time.perf_counter()
            
            sql = generate_sql(
                question,
                schema,
                decomposition,
                previous_sql=previous_sql,
                error=error
            )
            
            generation_ms = round((time.perf_counter() - generation_started) * 1000, 2)

            response["sql"] = sql

            logger.info(
                "Attempt %s | Generated SQL: %s",
                attempt,
                sql
            )

            execution_started = time.perf_counter()

            try:
                result = execute_sql(sql, schema)

                execution_ms = round(
                    (time.perf_counter() -
                     execution_started) * 1000,
                    2
                )

                logger.info(
                    "Attempt %s | Success | %.2f ms",
                    attempt,
                    execution_ms
                )

                response["history"].append({
                    "sql": sql,
                    "status": "success",
                    "execution_ms": execution_ms,
                    "generation_ms": generation_ms
                })

                response["result"] = result
                response["status"] = "success"
                response["error"] = None

                return response

            except (psycopg.Error, ValueError) as exc:

                execution_ms = round(
                    (time.perf_counter() -
                     execution_started) * 1000,
                    2
                )

                previous_sql = sql
                error = str(exc)[:500]

                response["error"] = error

                response["history"].append({
                    "sql": sql,
                    "status": "failed",
                    "error": error,
                    "execution_ms": execution_ms,
                    "generation_ms": generation_ms
                })

                logger.warning(
                    "Attempt %s | Failed | %.2f ms | %s",
                    attempt,
                    execution_ms,
                    error
                )

        return response

    except Exception:
        logger.exception("Pipeline failed")
        response["error"] = "Unable to process the question"
        return response

    finally:
        response["latency_ms"] = round(
            (time.perf_counter() - started) * 1000,
            2
        )


if __name__ == "__main__":
    if len(sys.argv) != 2:
        print('Usage: python -m app.pipeline "question"')
        sys.exit(1)

    result = run_pipeline(sys.argv[1])

    print(json.dumps(
        result,
        indent=2,
        default=str
    ))