BEGIN;

CREATE ROLE tincol_owner NOLOGIN INHERIT;
CREATE ROLE tincol_api NOLOGIN INHERIT;
CREATE ROLE tincol_auth NOLOGIN INHERIT;
CREATE ROLE tincol_worker NOLOGIN INHERIT;
CREATE ROLE tincol_reportes NOLOGIN INHERIT;

CREATE ROLE tincol_api_user LOGIN INHERIT;
CREATE ROLE tincol_auth_user LOGIN INHERIT;
CREATE ROLE tincol_worker_user LOGIN INHERIT;
CREATE ROLE tincol_worker_app LOGIN INHERIT;
CREATE ROLE tincol_reportes_user NOLOGIN INHERIT;

GRANT tincol_api TO tincol_api_user;
GRANT tincol_auth TO tincol_auth_user;
GRANT tincol_worker TO tincol_worker_user;
GRANT tincol_worker TO tincol_worker_app;
GRANT tincol_reportes TO tincol_reportes_user;

COMMIT;
