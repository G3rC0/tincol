BEGIN;

REVOKE ALL PRIVILEGES
ON DATABASE tincol_db
FROM PUBLIC;

GRANT CONNECT ON DATABASE tincol_db TO
    tincol_api_user,
    tincol_auth_user,
    tincol_worker_user,
    tincol_reportes_user,
    tincol_worker_app;

COMMIT;
