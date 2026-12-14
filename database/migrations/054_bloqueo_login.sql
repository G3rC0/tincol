BEGIN;

SET LOCAL ROLE tincol_owner;

-- 1. Nuevas columnas de seguridad

ALTER TABLE tincol.usuario
    ADD COLUMN intentos_fallidos SMALLINT NOT NULL DEFAULT 0,
    ADD COLUMN bloqueado_hasta TIMESTAMPTZ;

-- 2. Restricciones de integridad

ALTER TABLE tincol.usuario
    ADD CONSTRAINT ck_usuario_intentos_login
        CHECK (intentos_fallidos BETWEEN 0 AND 3),

    ADD CONSTRAINT ck_usuario_bloqueo_login
        CHECK (
            (
                intentos_fallidos < 3
                AND bloqueado_hasta IS NULL
            )
            OR
            (
                intentos_fallidos = 3
                AND bloqueado_hasta IS NOT NULL
                AND isfinite(bloqueado_hasta)
            )
        );

-- 3. Documentación de columnas

COMMENT ON COLUMN tincol.usuario.intentos_fallidos IS
    'Cantidad de intentos consecutivos fallidos de autenticacion';

COMMENT ON COLUMN tincol.usuario.bloqueado_hasta IS
    'Fecha y hora de finalizacion del bloqueo temporal';

-- 4. Preparar inicio de sesion y bloquear fila
-- durante la transaccion de autenticacion

CREATE FUNCTION tincol.auth_preparar_login(
    p_email TEXT
)
RETURNS tincol.usuario
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO pg_catalog, tincol, pg_temp
AS $$
DECLARE
    v_usuario tincol.usuario;
BEGIN
    SELECT *
    INTO v_usuario
    FROM tincol.usuario
    WHERE email = p_email
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN NULL;
    END IF;

    IF v_usuario.bloqueado_hasta IS NOT NULL
       AND v_usuario.bloqueado_hasta <= clock_timestamp()
    THEN
        UPDATE tincol.usuario
        SET intentos_fallidos = 0,
            bloqueado_hasta = NULL
        WHERE id = v_usuario.id
        RETURNING * INTO v_usuario;
    END IF;

    RETURN v_usuario;
END;
$$;

-- 5. Registrar intento fallido

CREATE FUNCTION tincol.auth_registrar_fallo_login(
    p_usuario INTEGER
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO pg_catalog, tincol, pg_temp
AS $$
DECLARE
    v_usuario tincol.usuario;
    v_ahora TIMESTAMPTZ;
BEGIN
    SELECT *
    INTO STRICT v_usuario
    FROM tincol.usuario
    WHERE id = p_usuario
    FOR UPDATE;

    v_ahora := clock_timestamp();

    IF v_usuario.bloqueado_hasta IS NOT NULL
       AND v_usuario.bloqueado_hasta > v_ahora
    THEN
        RETURN jsonb_build_object(
            'intentos_fallidos', 3,
            'intentos_restantes', 0,
            'bloqueado', TRUE,
            'bloqueado_hasta', v_usuario.bloqueado_hasta
        );
    END IF;

    IF v_usuario.bloqueado_hasta IS NOT NULL THEN
        v_usuario.intentos_fallidos := 0;
    END IF;

    v_usuario.intentos_fallidos :=
        LEAST(v_usuario.intentos_fallidos + 1, 3);

    UPDATE tincol.usuario
    SET intentos_fallidos = v_usuario.intentos_fallidos,
        bloqueado_hasta = CASE
            WHEN v_usuario.intentos_fallidos = 3
            THEN v_ahora + INTERVAL '5 minutes'
            ELSE NULL
        END
    WHERE id = p_usuario
    RETURNING * INTO v_usuario;

    RETURN jsonb_build_object(
        'intentos_fallidos', v_usuario.intentos_fallidos,
        'intentos_restantes', 3 - v_usuario.intentos_fallidos,
        'bloqueado', v_usuario.bloqueado_hasta IS NOT NULL,
        'bloqueado_hasta', v_usuario.bloqueado_hasta
    );
END;
$$;

-- 6. Reiniciar contador tras autenticacion correcta

CREATE FUNCTION tincol.auth_reiniciar_intentos_login(
    p_usuario INTEGER
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO pg_catalog, tincol, pg_temp
AS $$
BEGIN
    UPDATE tincol.usuario
    SET intentos_fallidos = 0,
        bloqueado_hasta = NULL
    WHERE id = p_usuario
      AND (
          bloqueado_hasta IS NULL
          OR bloqueado_hasta <= clock_timestamp()
      );
END;
$$;

-- 7. Restringir permisos

REVOKE ALL ON FUNCTION
    tincol.auth_preparar_login(TEXT)
FROM PUBLIC;

REVOKE ALL ON FUNCTION
    tincol.auth_registrar_fallo_login(INTEGER)
FROM PUBLIC;

REVOKE ALL ON FUNCTION
    tincol.auth_reiniciar_intentos_login(INTEGER)
FROM PUBLIC;

GRANT EXECUTE ON FUNCTION
    tincol.auth_preparar_login(TEXT)
TO tincol_auth;

GRANT EXECUTE ON FUNCTION
    tincol.auth_registrar_fallo_login(INTEGER)
TO tincol_auth;

GRANT EXECUTE ON FUNCTION
    tincol.auth_reiniciar_intentos_login(INTEGER)
TO tincol_auth;

COMMIT;
