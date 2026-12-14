BEGIN;

SET LOCAL ROLE tincol_owner;

CREATE TABLE tincol.log_acceso (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    usuario_id INTEGER NOT NULL
        REFERENCES tincol.usuario(id)
        ON DELETE RESTRICT,

    sesion_id UUID NOT NULL,

    evento VARCHAR(10) NOT NULL,

    ip INET NOT NULL,

    navegador VARCHAR(100) NOT NULL,

    user_agent VARCHAR(1024) NOT NULL,

    fecha_hora TIMESTAMPTZ NOT NULL
        DEFAULT clock_timestamp(),

    CONSTRAINT ck_log_acceso_evento
        CHECK (evento IN ('INGRESO', 'SALIDA')),

    CONSTRAINT ck_log_acceso_navegador
        CHECK (length(trim(navegador)) > 0),

    CONSTRAINT uq_log_acceso_sesion_evento
        UNIQUE (sesion_id, evento)
);

CREATE INDEX idx_log_acceso_usuario_fecha
    ON tincol.log_acceso (
        usuario_id,
        fecha_hora DESC
    );

CREATE INDEX idx_log_acceso_fecha
    ON tincol.log_acceso (
        fecha_hora DESC,
        id DESC
    );

COMMENT ON TABLE tincol.log_acceso IS
    'Historial persistente de ingresos y salidas voluntarias del sistema';

COMMENT ON COLUMN tincol.log_acceso.sesion_id IS
    'Identificador historico de la sesion autenticada';

COMMENT ON COLUMN tincol.log_acceso.ip IS
    'Direccion IPv4 o IPv6 obtenida por el backend';

CREATE FUNCTION tincol.auth_registrar_ingreso(
    p_usuario INTEGER,
    p_sesion UUID,
    p_ip INET,
    p_navegador TEXT,
    p_user_agent TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO pg_catalog, tincol, pg_temp
AS $function$
BEGIN
    PERFORM 1
    FROM tincol.sesion_usuario s
    WHERE s.id = p_sesion
      AND s.usuario_id = p_usuario
      AND s.fecha_revocacion IS NULL
      AND s.fecha_expiracion > clock_timestamp();

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Sesion invalida para auditoria';
    END IF;

    INSERT INTO tincol.log_acceso (
        usuario_id,
        sesion_id,
        evento,
        ip,
        navegador,
        user_agent
    )
    VALUES (
        p_usuario,
        p_sesion,
        'INGRESO',
        p_ip,
        LEFT(
            COALESCE(
                NULLIF(trim(p_navegador), ''),
                'Desconocido'
            ),
            100
        ),
        LEFT(COALESCE(p_user_agent, ''), 1024)
    )
    ON CONFLICT (sesion_id, evento)
    DO NOTHING;
END;
$function$;


CREATE FUNCTION tincol.auth_cerrar_sesion_auditada(
    p_actor INTEGER,
    p_sesion UUID,
    p_ip INET,
    p_navegador TEXT,
    p_user_agent TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO pg_catalog, tincol, pg_temp
AS $function$
DECLARE
    ahora TIMESTAMPTZ;
BEGIN
    PERFORM 1
    FROM tincol.usuario
    WHERE id = p_actor
    FOR UPDATE;

    ahora := clock_timestamp();

    UPDATE tincol.sesion_usuario
    SET
        fecha_revocacion = ahora,
        motivo_revocacion = 'LOGOUT'
    WHERE id = p_sesion
      AND usuario_id = p_actor
      AND fecha_revocacion IS NULL
      AND fecha_expiracion > ahora;

    IF NOT FOUND THEN
        RETURN FALSE;
    END IF;

    INSERT INTO tincol.log_acceso (
        usuario_id,
        sesion_id,
        evento,
        ip,
        navegador,
        user_agent,
        fecha_hora
    )
    VALUES (
        p_actor,
        p_sesion,
        'SALIDA',
        p_ip,
        LEFT(
            COALESCE(
                NULLIF(trim(p_navegador), ''),
                'Desconocido'
            ),
            100
        ),
        LEFT(COALESCE(p_user_agent, ''), 1024),
        ahora
    )
    ON CONFLICT (sesion_id, evento)
    DO NOTHING;

    RETURN TRUE;
END;
$function$;


REVOKE ALL ON TABLE tincol.log_acceso
FROM PUBLIC,
     tincol_auth,
     tincol_api,
     tincol_worker,
     tincol_reportes;

REVOKE ALL ON FUNCTION
    tincol.auth_registrar_ingreso(
        INTEGER, UUID, INET, TEXT, TEXT
    )
FROM PUBLIC;

REVOKE ALL ON FUNCTION
    tincol.auth_cerrar_sesion_auditada(
        INTEGER, UUID, INET, TEXT, TEXT
    )
FROM PUBLIC;

GRANT EXECUTE ON FUNCTION
    tincol.auth_registrar_ingreso(
        INTEGER, UUID, INET, TEXT, TEXT
    )
TO tincol_auth;

GRANT EXECUTE ON FUNCTION
    tincol.auth_cerrar_sesion_auditada(
        INTEGER, UUID, INET, TEXT, TEXT
    )
TO tincol_auth;

COMMIT;
