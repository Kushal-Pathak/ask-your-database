#!/usr/bin/env bash

set -euo pipefail

psql \
    --username "$POSTGRES_USER" \
    --dbname "$POSTGRES_DB" \
    --set ON_ERROR_STOP=1 \
    --set reader_user="$DB_USER" \
    --set reader_password="$DB_PASSWORD" <<'SQL'

CREATE ROLE :"reader_user"
    WITH LOGIN PASSWORD :'reader_password';

REVOKE CREATE ON SCHEMA public FROM PUBLIC;

REVOKE TEMPORARY ON DATABASE classicmodels
    FROM PUBLIC;

GRANT CONNECT ON DATABASE classicmodels
    TO :"reader_user";

GRANT USAGE ON SCHEMA public
    TO :"reader_user";

GRANT SELECT ON ALL TABLES IN SCHEMA public
    TO :"reader_user";

ALTER ROLE :"reader_user"
    SET default_transaction_read_only = on;

ALTER ROLE :"reader_user"
    SET statement_timeout = '5s';

SQL

echo "Read-only database user created successfully."