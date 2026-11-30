from app.database import get_connection


def get_database_schema():
    schema = {}

    with get_connection() as conn:
        columns = conn.execute("""
            SELECT
                c.table_name,
                c.column_name,
                c.data_type
            FROM information_schema.columns c
            JOIN information_schema.tables t
                ON c.table_schema = t.table_schema
                AND c.table_name = t.table_name
            WHERE c.table_schema = 'public'
                AND t.table_type = 'BASE TABLE'
            ORDER BY c.table_name, c.ordinal_position
        """).fetchall()

        constraints = conn.execute("""
            SELECT
                t.relname,
                pg_get_constraintdef(c.oid)
            FROM pg_constraint c
            JOIN pg_class t ON c.conrelid = t.oid
            JOIN pg_namespace n
                ON t.relnamespace = n.oid
            WHERE n.nspname = 'public'
                AND c.contype IN ('p', 'f')
            ORDER BY t.relname, c.conname
        """).fetchall()

    for table, column, data_type in columns:
        if table not in schema:
            schema[table] = {
                "columns": {},
                "constraints": []
            }

        schema[table]["columns"][column] = data_type

    for table, definition in constraints:
        if table in schema:
            schema[table]["constraints"].append(definition)

    return schema