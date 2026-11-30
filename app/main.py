import logging

import psycopg
from fastapi import FastAPI, HTTPException

from app.database import get_connection


logger = logging.getLogger(__name__)


app = FastAPI(
    title="Ask Your Database",
    description="An Agentic Text-to-SQL System",
    version="0.1.0",
)


@app.get("/health")
def health_check():
    return {
        "status": "ok"
    }


@app.get("/health/db")
def database_health_check():
    try:
        with get_connection() as connection:
            result = connection.execute(
                "SELECT 1"
            ).fetchone()

        return {
            "status": "ok",
            "database": "connected"
        }

    except psycopg.Error:
        logger.exception("Database connection failed")

        raise HTTPException(
            status_code=503,
            detail="Database unavailable"
        )