BEGIN;

SET LOCAL ROLE tincol_owner;

CREATE FUNCTION tincol.auth_listar_accesos(
    p_actor INTEGER,
    p_sesion UUID,
    p_usuario INTEGER DEFAULT NULL,
    p_evento TEXT DEFAULT NULL,
    p_desde TIMESTAMPTZ DEFAULT NULL,
    p_hasta TIMESTAMPTZ DEFAULT NULL,
    p_pagina INTEGER DEFAULT 1,
    p_limite INTEGER DEFAULT 20
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO pg_catalog, tincol, pg_temp
AS $function$
DECLARE
    v_contexto JSONB;
    v_total BIGINT;
    v_registros JSONB;
BEGIN
    v_contexto := tincol.auth_contexto(
        p_actor,
        p_sesion
    );

    IF v_contexto IS NULL
        OR v_contexto->>'rol' IS DISTINCT FROM 'admin'
    THEN
        RAISE EXCEPTION 'Acceso no autorizado'
            USING ERRCODE = '42501';
    END IF;

    IF p_pagina IS NULL
        OR p_pagina < 1
        OR p_pagina > 100000
        OR p_limite IS NULL
        OR p_limite < 1
        OR p_limite > 100
    THEN
        RAISE EXCEPTION 'Paginacion invalida'
            USING ERRCODE = '22023';
    END IF;

    IF p_evento IS NOT NULL
        AND p_evento NOT IN ('INGRESO', 'SALIDA')
    THEN
        RAISE EXCEPTION 'Evento invalido'
            USING ERRCODE = '22023';
    END IF;

    IF p_desde IS NOT NULL
        AND p_hasta IS NOT NULL
        AND p_desde >= p_hasta
    THEN
        RAISE EXCEPTION 'Rango de fechas invalido'
            USING ERRCODE = '22023';
    END IF;

    WITH filtrados AS (
        SELECT
            l.id,
            l.usuario_id,
            u.nombre AS usuario,
            u.rol,
            l.evento,
            host(l.ip) AS ip,
            l.navegador,
            l.fecha_hora
        FROM tincol.log_acceso l
        JOIN tincol.usuario u
            ON u.id = l.usuario_id
        WHERE
            (p_usuario IS NULL OR l.usuario_id = p_usuario)
            AND (p_evento IS NULL OR l.evento = p_evento)
            AND (p_desde IS NULL OR l.fecha_hora >= p_desde)
            AND (p_hasta IS NULL OR l.fecha_hora < p_hasta)
    ),
    paginados AS (
        SELECT *
        FROM filtrados
        ORDER BY fecha_hora DESC, id DESC
        LIMIT p_limite
        OFFSET (p_pagina - 1)::BIGINT * p_limite
    )
    SELECT
        (SELECT COUNT(*) FROM filtrados),
        (
            SELECT COALESCE(
                jsonb_agg(
                    to_jsonb(p)
                    ORDER BY p.fecha_hora DESC, p.id DESC
                ),
                '[]'::JSONB
            )
            FROM paginados p
        )
    INTO v_total, v_registros;

    RETURN jsonb_build_object(
        'registros', v_registros,
        'total', v_total,
        'pagina', p_pagina,
        'limite', p_limite,
        'total_paginas',
            CEIL(v_total::NUMERIC / p_limite)::BIGINT
    );
END;
$function$;

REVOKE ALL ON FUNCTION tincol.auth_listar_accesos(
    INTEGER, UUID, INTEGER, TEXT,
    TIMESTAMPTZ, TIMESTAMPTZ, INTEGER, INTEGER
) FROM PUBLIC, tincol_api, tincol_worker, tincol_reportes;

GRANT EXECUTE ON FUNCTION tincol.auth_listar_accesos(
    INTEGER, UUID, INTEGER, TEXT,
    TIMESTAMPTZ, TIMESTAMPTZ, INTEGER, INTEGER
) TO tincol_auth;

COMMIT;
