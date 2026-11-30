from app.database import get_connection
from app.validator import validate_sql


MAX_ROWS = 10000


def execute_sql(sql, schema):
    safe_sql = validate_sql(sql, schema)

    with get_connection() as conn:
        conn.execute(
            "SET LOCAL search_path TO pg_catalog, public"
        )

        cursor = conn.execute(safe_sql)

        columns = [
            column.name
            for column in cursor.description
        ]

        rows = cursor.fetchmany(MAX_ROWS + 1)

        if len(rows) > MAX_ROWS:
            raise ValueError(
                "Query returned too many rows"
            )

    return {
        "columns": columns,
        "rows": rows
    }