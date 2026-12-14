BEGIN;

DO $migration$
DECLARE
    definicion TEXT;
    anterior TEXT;
    nuevo TEXT;
BEGIN
    SELECT pg_get_functiondef(
        'tincol.auth_consumir_token(uuid,text,text,text)'
        ::regprocedure
    )
    INTO STRICT definicion;

    anterior :=
        'UPDATE usuario SET password_hash=p_nuevo_password_hash,fecha_actualizacion=ahora WHERE id=u.id;';

    nuevo :=
        'UPDATE usuario SET password_hash=p_nuevo_password_hash,intentos_fallidos=0,bloqueado_hasta=NULL,fecha_actualizacion=ahora WHERE id=u.id;';

    IF strpos(definicion, nuevo) > 0 THEN
        RAISE NOTICE 'La migracion ya fue aplicada';
        RETURN;
    END IF;

    IF (
        length(definicion) -
        length(replace(definicion, anterior, ''))
    ) / length(anterior) <> 1 THEN
        RAISE EXCEPTION
            'La definicion de la funcion no coincide con la esperada';
    END IF;

    definicion := replace(
        definicion,
        anterior,
        nuevo
    );

    EXECUTE definicion;

    RAISE NOTICE
        'OK: Reinicio de intentos integrado en la recuperacion';

END;
$migration$;

COMMIT;
