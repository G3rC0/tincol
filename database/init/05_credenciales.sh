#!/usr/bin/env bash
set -euo pipefail

: "${DB_API_PASSWORD:?Falta DB_API_PASSWORD}"
: "${DB_AUTH_PASSWORD:?Falta DB_AUTH_PASSWORD}"
: "${DB_WORKER_PASSWORD:?Falta DB_WORKER_PASSWORD}"
: "${DB_WORKER_APP_PASSWORD:?Falta DB_WORKER_APP_PASSWORD}"

psql -X \
    -v ON_ERROR_STOP=1 \
    --username "$POSTGRES_USER" \
    --dbname "$POSTGRES_DB" <<'SQL'

\getenv api_password DB_API_PASSWORD
\getenv auth_password DB_AUTH_PASSWORD
\getenv worker_password DB_WORKER_PASSWORD
\getenv worker_app_password DB_WORKER_APP_PASSWORD

BEGIN;

SET LOCAL password_encryption = 'scram-sha-256';

ALTER ROLE tincol_api_user
PASSWORD :'api_password';

ALTER ROLE tincol_auth_user
PASSWORD :'auth_password';

ALTER ROLE tincol_worker_user
PASSWORD :'worker_password';

ALTER ROLE tincol_worker_app
PASSWORD :'worker_app_password';

COMMIT;

SQL

echo "OK: Credenciales tecnicas configuradas"
