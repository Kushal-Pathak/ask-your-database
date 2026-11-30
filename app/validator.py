import sqlglot

from sqlglot import exp
from sqlglot.errors import ErrorLevel, SqlglotError


class SQLValidationError(ValueError):
    pass


ALLOWED_NODES = {
    "Select", "From", "Table", "TableAlias",
    "Column", "Identifier", "Star", "Alias",
    "Literal", "Null", "Boolean",
    "Join", "Where", "Group", "Having",
    "Order", "Ordered", "Limit", "Offset",
    "Distinct", "Count", "Sum", "Avg",
    "Min", "Max", "Round", "Coalesce",
    "Trim", "Lower", "Upper", "Length",
    "EQ", "NEQ", "GT", "GTE", "LT", "LTE",
    "And", "Or", "Not", "In", "Between",
    "Is", "Like", "ILike", "Paren",
    "Add", "Sub", "Mul", "Div", "Neg",
    "Mod", "Case", "If"
}


def validate_sql(sql, schema):
    if not sql.strip() or len(sql) > 12000:
        raise SQLValidationError("Invalid SQL length")

    try:
        statements = sqlglot.parse(
            sql,
            read="postgres",
            error_level=ErrorLevel.RAISE
        )

        if len(statements) != 1:
            raise SQLValidationError(
                "Only one SQL statement is allowed"
            )

        query = statements[0]

        if not isinstance(query, exp.Select):
            raise SQLValidationError(
                "Only SELECT queries are allowed"
            )

        for node in query.walk():
            node_type = type(node).__name__

            if node_type not in ALLOWED_NODES:
                raise SQLValidationError(
                    f"Unsupported SQL operation: {node_type}"
                )

        tables = list(query.find_all(exp.Table))

        if not tables:
            raise SQLValidationError(
                "A database table is required"
            )

        for table in tables:
            if (
                not isinstance(table.this, exp.Identifier)
                or table.name not in schema
                or table.db not in ("", "public")
                or table.catalog
            ):
                raise SQLValidationError(
                    f"Table not allowed: {table.name}"
                )

        return query.sql(
            dialect="postgres",
            comments=False,
            unsupported_level=ErrorLevel.RAISE
        )

    except SqlglotError as error:
        raise SQLValidationError(
            f"Invalid SQL: {error}"
        ) from error