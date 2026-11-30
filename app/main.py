import logging

from decimal import Decimal

import psycopg

from fastapi import FastAPI, HTTPException
from fastapi.encoders import jsonable_encoder
from pydantic import BaseModel, Field, ConfigDict

from app.database import get_connection
from app.agent import run_agent


logger = logging.getLogger(__name__)


app = FastAPI(
    title="Ask Your Database",
    description="An Agentic Text-to-SQL System",
    version="0.1.0",
)


class SQLRequest(BaseModel):
    model_config = ConfigDict(
        str_strip_whitespace=True
    )

    question: str = Field(
        min_length=1,
        max_length=2000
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
            connection.execute("SELECT 1").fetchone()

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


@app.post("/agent/sql")
def ask_database(request: SQLRequest):

    response = run_agent(request.question)

    success = response["status"] == "success"

    return jsonable_encoder({
        "question": request.question,
        "sql": response["sql"] if success else None,
        "result": response["result"] if success else None,
        "summary": response["summary"],
        "summary_source": response["summary_source"],
        "status": response["status"],
        "attempts": response["attempts"],
        "latency_ms": response["latency_ms"]
    }, custom_encoder={Decimal: str})