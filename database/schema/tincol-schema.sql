--
-- PostgreSQL database dump
--

\restrict 0ojl0ZXa91FqT5oY3bRBIBN9WxgVsSWfsUCMIZpTe9W68PbsaDznTqo5BCVW5mu

-- Dumped from database version 18.6 (Debian 18.6-1.pgdg13+2)
-- Dumped by pg_dump version 18.6 (Debian 18.6-1.pgdg13+2)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: tincol; Type: SCHEMA; Schema: -; Owner: tincol_owner
--

CREATE SCHEMA tincol;


ALTER SCHEMA tincol OWNER TO tincol_owner;

--
-- Name: nombre_es; Type: COLLATION; Schema: tincol; Owner: tincol_owner
--

CREATE COLLATION tincol.nombre_es (provider = icu, locale = 'es');


ALTER COLLATION tincol.nombre_es OWNER TO tincol_owner;

--
-- Name: api_activar_metodo(integer, uuid, integer, boolean); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.api_activar_metodo(p_actor integer, p_sesion uuid, p_id integer, p_activo boolean) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
DECLARE t text;
BEGIN
 SELECT tipo INTO STRICT t FROM metodo_pago WHERE id=p_id; PERFORM pg_advisory_xact_lock(hashtextextended('tincol:metodo:'||t,0)); PERFORM validar_actor(p_actor,p_sesion,ARRAY['admin']);
 IF p_activo THEN UPDATE metodo_pago SET activo=false,fecha_actualizacion=clock_timestamp() WHERE tipo=t AND activo AND id<>p_id; END IF;
 UPDATE metodo_pago SET activo=p_activo,fecha_actualizacion=clock_timestamp() WHERE id=p_id;
END; $$;


ALTER FUNCTION tincol.api_activar_metodo(p_actor integer, p_sesion uuid, p_id integer, p_activo boolean) OWNER TO tincol_owner;

--
-- Name: api_administrar_usuario(integer, uuid, integer, text, boolean); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.api_administrar_usuario(p_actor integer, p_sesion uuid, p_usuario integer, p_rol text, p_activo boolean) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
DECLARE u usuario;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended('tincol:admin',0));
 PERFORM 1 FROM usuario WHERE id IN (p_actor,p_usuario) ORDER BY id FOR UPDATE;
 PERFORM validar_actor(p_actor,p_sesion,ARRAY['admin']); SELECT * INTO STRICT u FROM usuario WHERE id=p_usuario;
 PERFORM exigir(p_actor<>p_usuario AND p_rol IN ('admin','vendedor','cliente') AND p_activo IS NOT NULL,'No modificar privilegios propios');
 IF u.rol='admin' AND u.activo AND (p_rol<>'admin' OR NOT p_activo) THEN PERFORM exigir(EXISTS(SELECT 1 FROM usuario WHERE id<>u.id AND activo AND rol='admin'),'Ultimo administrador activo'); END IF;
 IF u.rol IS DISTINCT FROM p_rol OR u.activo IS DISTINCT FROM p_activo THEN
  UPDATE usuario SET rol=p_rol,activo=p_activo,fecha_actualizacion=clock_timestamp() WHERE id=u.id;
  PERFORM revocar_accesos(u.id,'CAMBIO_CUENTA');
 END IF;
END; $$;


ALTER FUNCTION tincol.api_administrar_usuario(p_actor integer, p_sesion uuid, p_usuario integer, p_rol text, p_activo boolean) OWNER TO tincol_owner;

--
-- Name: api_ajuste_stock(integer, uuid, integer, text, integer, text); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.api_ajuste_stock(p_actor integer, p_sesion uuid, p_variante integer, p_tipo text, p_cantidad integer, p_motivo text) RETURNS bigint
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
BEGIN
 PERFORM validar_actor(p_actor,p_sesion,ARRAY['admin']);
 PERFORM exigir(p_tipo IN ('ENTRADA','SALIDA','AJUSTE_POSITIVO','AJUSTE_NEGATIVO'),'Tipo manual invalido');
 RETURN mover(p_variante,p_actor,NULL,p_tipo,p_cantidad,p_motivo);
END; $$;


ALTER FUNCTION tincol.api_ajuste_stock(p_actor integer, p_sesion uuid, p_variante integer, p_tipo text, p_cantidad integer, p_motivo text) OWNER TO tincol_owner;

--
-- Name: api_autorizar_incidencia(integer, uuid, integer, numeric, text); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.api_autorizar_incidencia(p_actor integer, p_sesion uuid, p_id integer, p_monto numeric, p_motivo text) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
DECLARE i incidencia_pago; a pago; rid integer; clave text;
BEGIN
 PERFORM validar_actor(p_actor,p_sesion,ARRAY['admin']); PERFORM 1 FROM pedido WHERE id=(SELECT pedido_id FROM incidencia_pago WHERE id=p_id) FOR UPDATE;
 SELECT * INTO STRICT i FROM incidencia_pago WHERE id=p_id;
 IF i.pago_id IS NOT NULL THEN SELECT * INTO STRICT a FROM pago WHERE id=i.pago_id; clave:=a.clave_transferencia; ELSE clave:=i.clave_transferencia; END IF;
 PERFORM exigir(dinero_valido(p_monto) AND p_monto<=i.monto_recibido,'Monto invalido');
 IF i.pago_id IS NULL THEN PERFORM exigir(i.fecha_verificacion IS NOT NULL AND p_monto=i.monto_recibido,'Ingreso independiente requiere devolucion integra tras verificar'); END IF;
 IF p_monto>0 THEN PERFORM bloquear_banco(clave); END IF;
 SELECT * INTO STRICT i FROM incidencia_pago WHERE id=p_id FOR UPDATE;
 IF i.monto_a_devolver IS NOT NULL THEN PERFORM exigir(i.monto_a_devolver=p_monto,'Obligacion ya autorizada'); SELECT id INTO rid FROM reembolso WHERE incidencia_pago_id=i.id; RETURN rid; END IF;
 PERFORM exigir(i.estado<>'resuelta','Incidencia cerrada');
 IF p_monto=0 THEN
  PERFORM exigir(p_motivo IS NOT NULL,'Resolucion obligatoria');
  IF i.estado='pendiente' THEN UPDATE incidencia_pago SET estado='en_resolucion' WHERE id=i.id; END IF;
  UPDATE incidencia_pago SET estado='resuelta',monto_a_devolver=0,usuario_resolutor_id=p_actor,resolucion=p_motivo,fecha_resolucion=clock_timestamp() WHERE id=i.id;
  RETURN NULL;
 END IF;
 PERFORM exigir(i.fecha_verificacion IS NOT NULL OR a.fecha_verificacion IS NOT NULL,'Ingreso no verificado');
 UPDATE incidencia_pago SET estado='en_resolucion',monto_a_devolver=p_monto WHERE id=i.id;
 RETURN crear_obligacion(NULL,i.id,p_monto,p_actor,p_motivo);
END; $$;


ALTER FUNCTION tincol.api_autorizar_incidencia(p_actor integer, p_sesion uuid, p_id integer, p_monto numeric, p_motivo text) OWNER TO tincol_owner;

--
-- Name: api_cancelar_pedido(integer, uuid, integer, text, text, jsonb, timestamp with time zone, text, text); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.api_cancelar_pedido(p_actor integer, p_sesion uuid, p_pedido integer, p_motivo text, p_resultado_logistico text DEFAULT NULL::text, p_inspeccion jsonb DEFAULT NULL::jsonb, p_fecha_retorno timestamp with time zone DEFAULT NULL::timestamp with time zone, p_evidencia_retorno text DEFAULT NULL::text, p_evidencia_perdida text DEFAULT NULL::text) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
DECLARE o pedido; a pago; e envio; d record; l record; retornadas bigint; ahora timestamptz;
BEGIN
 PERFORM validar_actor(p_actor,p_sesion,ARRAY['admin']); SELECT * INTO STRICT o FROM pedido WHERE id=p_pedido FOR UPDATE;
 IF o.estado='cancelado' THEN RETURN o.id; END IF;
 PERFORM exigir(o.estado IN ('pendiente','pagado','enviado') AND p_motivo IS NOT NULL,'Cancelacion no permitida');
 PERFORM exigir(NOT EXISTS(SELECT 1 FROM intento_entrega WHERE pedido_id=o.id AND estado IN ('en_ejecucion','incierto')),'Entrega abierta: conciliar primero');
 PERFORM 1 FROM variante WHERE id IN (SELECT variante_id FROM detalle_pedido WHERE pedido_id=o.id) ORDER BY id FOR UPDATE;
 -- Identidades bancarias de todas las filas relevantes, en orden del lock real.
 PERFORM 1 FROM metodo_pago WHERE id IN (SELECT metodo_pago_id FROM pago WHERE pedido_id=o.id) ORDER BY id FOR SHARE;
 FOR d IN SELECT DISTINCT hashtextextended('tincol:ingreso:'||q.clave_transferencia,0) AS lock_id FROM (SELECT clave_transferencia FROM pago WHERE pedido_id=o.id AND clave_transferencia IS NOT NULL UNION ALL SELECT clave_transferencia FROM incidencia_pago WHERE pedido_id=o.id AND clave_transferencia IS NOT NULL) q ORDER BY lock_id LOOP PERFORM pg_advisory_xact_lock(d.lock_id); END LOOP;
 PERFORM 1 FROM pago WHERE pedido_id=o.id ORDER BY id FOR UPDATE;
 PERFORM 1 FROM solicitud_cancelacion WHERE pedido_id=o.id ORDER BY id FOR UPDATE;
 PERFORM 1 FROM incidencia_pago WHERE pedido_id=o.id ORDER BY id FOR UPDATE;
 ahora:=clock_timestamp();
 IF o.estado='enviado' THEN
  SELECT * INTO STRICT e FROM envio WHERE pedido_id=o.id FOR UPDATE;
  PERFORM exigir(e.estado IN ('en_transito','retorno_pendiente') AND p_resultado_logistico IN ('retornado','perdida_confirmada'),'Resultado logistico requerido');
  PERFORM validar_manifiesto(o.id,p_inspeccion,p_resultado_logistico);
  SELECT sum((x->>'cantidad_retornada')::bigint) INTO retornadas FROM jsonb_array_elements(p_inspeccion->'detalles') x;
  PERFORM exigir((retornadas>0 AND p_fecha_retorno IS NOT NULL AND p_evidencia_retorno IS NOT NULL AND p_fecha_retorno<=ahora) OR (retornadas=0 AND p_fecha_retorno IS NULL AND p_evidencia_retorno IS NULL),'Datos de retorno incompatibles');
  IF p_resultado_logistico='retornado' AND e.estado='en_transito' THEN UPDATE envio SET estado='retorno_pendiente',fecha_actualizacion=ahora WHERE id=e.id; END IF;
  IF p_resultado_logistico='perdida_confirmada' THEN PERFORM exigir(p_evidencia_perdida IS NOT NULL,'Falta evidencia de perdida'); END IF;
  -- Incidencia histórica de autorización/resolución; evidencia física opcional solo sin retorno.
  INSERT INTO incidencia_envio(envio_id,usuario_registro_id,usuario_resolutor_id,tipo,estado,descripcion,resolucion,evidencia_url,fecha_incidente,fecha_registro,fecha_resolucion)
   VALUES(e.id,p_actor,p_actor,CASE WHEN p_resultado_logistico='perdida_confirmada' THEN 'EXTRAVIO_MERCADERIA' ELSE 'OTRO' END,'resuelta',p_motivo,p_motivo,coalesce(p_evidencia_perdida,p_evidencia_retorno),coalesce(p_fecha_retorno,ahora),ahora,ahora);
  UPDATE envio SET estado=p_resultado_logistico,inspeccion_retorno=p_inspeccion,fecha_retorno=p_fecha_retorno,evidencia_retorno_url=p_evidencia_retorno,usuario_retorno_id=CASE WHEN retornadas>0 THEN p_actor END,observaciones_retorno=CASE WHEN retornadas>0 THEN p_motivo END,fecha_actualizacion=ahora WHERE id=e.id;
  FOR l IN SELECT dp.variante_id,(x->>'cantidad_retornada')::integer AS ret,(x->>'cantidad_danada')::integer AS dan FROM jsonb_array_elements(p_inspeccion->'detalles') x JOIN detalle_pedido dp ON dp.id=(x->>'detalle_pedido_id')::integer ORDER BY dp.variante_id LOOP
   IF l.ret>0 THEN PERFORM mover(l.variante_id,p_actor,o.id,'CANCELACION',l.ret,p_motivo); END IF;
   IF l.dan>0 THEN PERFORM mover(l.variante_id,p_actor,o.id,'SALIDA',-l.dan,p_motivo); END IF;
  END LOOP;
 ELSE
  PERFORM exigir(p_resultado_logistico IS NULL AND p_inspeccion IS NULL AND p_fecha_retorno IS NULL AND p_evidencia_retorno IS NULL AND p_evidencia_perdida IS NULL,'No corresponde inspeccion');
  FOR d IN SELECT * FROM detalle_pedido WHERE pedido_id=o.id ORDER BY variante_id LOOP PERFORM mover(d.variante_id,p_actor,o.id,'CANCELACION',d.cantidad,p_motivo); END LOOP;
 END IF;
 FOR a IN SELECT * FROM pago WHERE pedido_id=o.id AND estado IN ('pendiente','en_revision') LOOP
  UPDATE pago SET estado='rechazado',motivo_rechazo=p_motivo,fecha_revision=ahora WHERE id=a.id;
  IF a.monto_verificado>0 THEN
   -- Los ingresos previamente reconocidos se conservan; si faltaba obligación, crearla bajo lock.
   IF NOT EXISTS(SELECT 1 FROM incidencia_pago WHERE pago_id=a.id AND monto_a_devolver>0) THEN
    INSERT INTO incidencia_pago(pedido_id,pago_id,metodo_pago_id,usuario_registro_id,tipo,estado,monto_recibido,monto_a_devolver,descripcion,fecha_verificacion)
    VALUES(o.id,a.id,a.metodo_pago_id,p_actor,'OTRO','en_resolucion',a.monto_verificado,a.monto_verificado,p_motivo,a.fecha_verificacion) RETURNING id INTO retornadas;
    PERFORM crear_obligacion(NULL,retornadas::integer,a.monto_verificado,p_actor,p_motivo);
   END IF;
  END IF;
 END LOOP;
 PERFORM cambio_pedido(o.id,p_actor,'cancelado',p_motivo);
 SELECT * INTO a FROM pago WHERE pedido_id=o.id AND estado='aprobado';
 IF FOUND THEN PERFORM crear_obligacion(a.id,NULL,a.monto_aplicado,p_actor,p_motivo); END IF;
 UPDATE solicitud_cancelacion SET estado='aprobada',usuario_resolutor_id=p_actor,motivo_resolucion=p_motivo,fecha_resolucion=ahora WHERE pedido_id=o.id AND estado='pendiente';
 PERFORM registrar_evento(o.id,'PEDIDO_CANCELADO','pedido:'||o.id||':cancelado','{}'); RETURN o.id;
END; $$;


ALTER FUNCTION tincol.api_cancelar_pedido(p_actor integer, p_sesion uuid, p_pedido integer, p_motivo text, p_resultado_logistico text, p_inspeccion jsonb, p_fecha_retorno timestamp with time zone, p_evidencia_retorno text, p_evidencia_perdida text) OWNER TO tincol_owner;

--
-- Name: api_carrito_cantidad(integer, uuid, integer, integer); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.api_carrito_cantidad(p_actor integer, p_sesion uuid, p_variante integer, p_cantidad integer) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
DECLARE cid integer; anterior integer; v variante; p producto; t talla; k categoria; cat integer;
BEGIN
 PERFORM validar_actor(p_actor,p_sesion,ARRAY['cliente']); PERFORM exigir(p_cantidad>=0,'Cantidad invalida');
 SELECT id INTO cid FROM carrito WHERE usuario_id=p_actor FOR UPDATE;
 IF cid IS NULL AND p_cantidad=0 THEN RETURN NULL; END IF;
 IF cid IS NULL THEN INSERT INTO carrito(usuario_id) VALUES(p_actor) RETURNING id INTO cid; END IF;
 SELECT cantidad INTO anterior FROM item_carrito WHERE carrito_id=cid AND variante_id=p_variante FOR UPDATE;
 IF p_cantidad>coalesce(anterior,0) THEN
  SELECT * INTO STRICT v FROM variante WHERE id=p_variante;
  SELECT categoria_id INTO STRICT cat FROM producto WHERE id=v.producto_id;
  SELECT * INTO STRICT k FROM categoria WHERE id=cat FOR SHARE;
  SELECT * INTO STRICT p FROM producto WHERE id=v.producto_id FOR SHARE;
  SELECT * INTO STRICT t FROM talla WHERE id=v.talla_id FOR SHARE;
  SELECT * INTO STRICT v FROM variante WHERE id=p_variante FOR SHARE;
  PERFORM exigir(p.categoria_id=cat AND k.activo AND p.activo AND t.activo AND v.activo AND v.stock>=p_cantidad,'Variante no disponible o catalogo cambio');
 END IF;
 IF p_cantidad=0 THEN DELETE FROM item_carrito WHERE carrito_id=cid AND variante_id=p_variante;
 ELSE INSERT INTO item_carrito(carrito_id,variante_id,cantidad) VALUES(cid,p_variante,p_cantidad) ON CONFLICT(carrito_id,variante_id) DO UPDATE SET cantidad=excluded.cantidad; END IF;
 UPDATE carrito SET fecha_actualizacion=clock_timestamp() WHERE id=cid; RETURN cid;
END; $$;


ALTER FUNCTION tincol.api_carrito_cantidad(p_actor integer, p_sesion uuid, p_variante integer, p_cantidad integer) OWNER TO tincol_owner;

--
-- Name: api_categoria(integer, uuid, integer, text, text, boolean); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.api_categoria(p_actor integer, p_sesion uuid, p_id integer, p_nombre text, p_descripcion text, p_activo boolean) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
DECLARE nid integer;
BEGIN
 PERFORM validar_actor(p_actor,p_sesion,ARRAY['admin']);
 IF p_id IS NULL THEN INSERT INTO categoria(nombre,descripcion,activo) VALUES(normalize(btrim(p_nombre),NFC),p_descripcion,p_activo) RETURNING id INTO nid;
 ELSE PERFORM 1 FROM categoria WHERE id=p_id FOR UPDATE; PERFORM exigir(FOUND,'Categoria inexistente');
  PERFORM exigir(p_activo OR NOT EXISTS(SELECT 1 FROM producto WHERE categoria_id=p_id AND activo),'Categoria con productos activos');
  UPDATE categoria SET nombre=normalize(btrim(p_nombre),NFC),descripcion=p_descripcion,activo=p_activo,fecha_actualizacion=clock_timestamp() WHERE id=p_id; nid:=p_id;
 END IF; RETURN nid;
END; $$;


ALTER FUNCTION tincol.api_categoria(p_actor integer, p_sesion uuid, p_id integer, p_nombre text, p_descripcion text, p_activo boolean) OWNER TO tincol_owner;

--
-- Name: api_checkout(integer, uuid, uuid, text, text, integer, jsonb, jsonb, text); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.api_checkout(p_actor integer, p_sesion uuid, p_clave uuid, p_hash text, p_modalidad text, p_direccion integer, p_lineas jsonb, p_direccion_aceptada jsonb, p_observaciones text) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $_$
DECLARE u usuario; o pedido; c carrito; d direccion_envio; r record; sub numeric:=0; costo numeric; oid integer; ahora timestamptz; n int; categorias_bloqueadas integer[];
BEGIN
 u:=validar_actor(p_actor,p_sesion,ARRAY['cliente']);
 SELECT * INTO o FROM pedido WHERE usuario_id=p_actor AND clave_idempotencia=p_clave;
 IF FOUND THEN PERFORM exigir(o.hash_solicitud=p_hash,'Idempotencia incompatible'); RETURN o.id; END IF;
 PERFORM exigir(u.fecha_verificacion_email IS NOT NULL,'Correo no verificado');
 PERFORM exigir(p_modalidad IN ('DOMICILIO','RECOJO_TIENDA') AND p_hash ~ '^[0-9a-f]{64}$' AND p_clave IS NOT NULL,'Solicitud invalida');
 SELECT * INTO STRICT c FROM carrito WHERE usuario_id=p_actor FOR UPDATE;
 PERFORM 1 FROM item_carrito WHERE carrito_id=c.id ORDER BY id FOR UPDATE;
 IF p_modalidad='DOMICILIO' THEN
  SELECT * INTO STRICT d FROM direccion_envio WHERE id=p_direccion AND usuario_id=p_actor FOR SHARE;
  PERFORM exigir(d.activo AND p_direccion_aceptada=jsonb_build_object('id',d.id,'destinatario',d.destinatario,'telefono',d.telefono,'departamento',d.departamento,'ciudad',d.ciudad,'zona',d.zona,'direccion',d.direccion,'referencia',d.referencia),'Direccion modificada');
 ELSE PERFORM exigir(p_direccion IS NULL AND p_direccion_aceptada IS NULL,'Recojo no admite direccion'); END IF;
 PERFORM exigir(jsonb_typeof(p_lineas)='array' AND jsonb_array_length(p_lineas)>0,'Cotizacion vacia');
 SELECT count(*) INTO n FROM item_carrito WHERE carrito_id=c.id;
 PERFORM exigir(n=jsonb_array_length(p_lineas),'Carrito modificado');
 -- padres antes de variantes. Todos los editores de catálogo deben usar este mismo protocolo.
 SELECT array_agg(DISTINCT p.categoria_id ORDER BY p.categoria_id) INTO categorias_bloqueadas FROM item_carrito i JOIN variante v ON v.id=i.variante_id JOIN producto p ON p.id=v.producto_id WHERE i.carrito_id=c.id;
 PERFORM 1 FROM categoria k WHERE id=ANY(categorias_bloqueadas) ORDER BY id FOR SHARE;
 PERFORM 1 FROM producto p WHERE id IN (SELECT v.producto_id FROM item_carrito i JOIN variante v ON v.id=i.variante_id WHERE i.carrito_id=c.id) ORDER BY id FOR SHARE;
 PERFORM exigir(NOT EXISTS(SELECT 1 FROM item_carrito i JOIN variante v ON v.id=i.variante_id JOIN producto p ON p.id=v.producto_id WHERE i.carrito_id=c.id AND NOT (p.categoria_id=ANY(categorias_bloqueadas))),'Categoria cambio; repetir cotizacion');
 PERFORM 1 FROM talla t WHERE id IN (SELECT v.talla_id FROM item_carrito i JOIN variante v ON v.id=i.variante_id WHERE i.carrito_id=c.id) ORDER BY id FOR SHARE;
 PERFORM 1 FROM variante WHERE id IN (SELECT variante_id FROM item_carrito WHERE carrito_id=c.id) ORDER BY id FOR UPDATE;
 FOR r IN SELECT i.variante_id,i.cantidad,v.stock,v.activo AS va,p.activo AS pa,t.activo AS ta,k.activo AS ka,v.sku,p.nombre AS nombre_producto,t.nombre AS talla,p.categoria_id,k.nombre AS nombre_categoria,p.precio AS normal,coalesce(p.precio_oferta,p.precio) AS efectivo
 FROM item_carrito i JOIN variante v ON v.id=i.variante_id JOIN producto p ON p.id=v.producto_id JOIN talla t ON t.id=v.talla_id JOIN categoria k ON k.id=p.categoria_id WHERE i.carrito_id=c.id ORDER BY i.variante_id LOOP
  PERFORM exigir(r.va AND r.pa AND r.ta AND r.ka AND r.stock>=r.cantidad,'Variante no disponible');
  PERFORM exigir((SELECT count(*) FROM jsonb_to_recordset(p_lineas) AS l(variante_id integer,cantidad integer,precio_unitario numeric,precio_normal_unitario numeric,categoria_id integer,sku text,nombre_producto text,talla text,nombre_categoria text) WHERE l.variante_id=r.variante_id AND l.cantidad=r.cantidad AND l.precio_unitario=r.efectivo AND l.precio_normal_unitario=r.normal AND l.categoria_id=r.categoria_id AND l.sku=r.sku AND l.nombre_producto=r.nombre_producto AND l.talla=r.talla AND l.nombre_categoria=r.nombre_categoria)=1,'Cotizacion modificada');
  sub:=sub+r.efectivo*r.cantidad;
 END LOOP;
 costo:=CASE WHEN p_modalidad='DOMICILIO' AND sub<150 THEN 15 ELSE 0 END;
 PERFORM exigir(dinero_valido(sub+costo) AND sub>0,'Importe fuera de rango'); ahora:=clock_timestamp();
 INSERT INTO pedido(codigo,usuario_id,clave_idempotencia,hash_solicitud,subtotal,costo_envio,total,tipo_entrega,direccion_id,destinatario_envio,telefono_envio,departamento_envio,ciudad_envio,zona_envio,direccion_entrega,referencia_envio,observaciones,fecha_pedido,fecha_actualizacion)
 VALUES(generar_codigo(ahora),p_actor,p_clave,p_hash,sub,costo,sub+costo,p_modalidad,d.id,d.destinatario,d.telefono,d.departamento,d.ciudad,d.zona,d.direccion,d.referencia,p_observaciones,ahora,ahora) RETURNING id INTO oid;
 FOR r IN SELECT i.variante_id,i.cantidad,v.sku,p.nombre AS nombre_producto,t.nombre AS talla,p.categoria_id,k.nombre AS nombre_categoria,p.precio AS normal,coalesce(p.precio_oferta,p.precio) AS efectivo FROM item_carrito i JOIN variante v ON v.id=i.variante_id JOIN producto p ON p.id=v.producto_id JOIN talla t ON t.id=v.talla_id JOIN categoria k ON k.id=p.categoria_id WHERE i.carrito_id=c.id ORDER BY i.variante_id LOOP
  INSERT INTO detalle_pedido(pedido_id,variante_id,sku,nombre_producto,talla,cantidad,precio_unitario,precio_normal_unitario,categoria_id,nombre_categoria) VALUES(oid,r.variante_id,r.sku,r.nombre_producto,r.talla,r.cantidad,r.efectivo,r.normal,r.categoria_id,r.nombre_categoria);
  PERFORM mover(r.variante_id,p_actor,oid,'PEDIDO',-r.cantidad,NULL);
 END LOOP;
 INSERT INTO historial_pedido(pedido_id,usuario_id,estado_nuevo,fecha) VALUES(oid,p_actor,'pendiente',ahora);
 DELETE FROM item_carrito WHERE carrito_id=c.id;
 UPDATE carrito SET fecha_actualizacion=clock_timestamp() WHERE id=c.id;
 PERFORM registrar_evento(oid,'PEDIDO_CREADO','pedido:'||oid||':creado','{}');
 RETURN oid;
END; $_$;


ALTER FUNCTION tincol.api_checkout(p_actor integer, p_sesion uuid, p_clave uuid, p_hash text, p_modalidad text, p_direccion integer, p_lineas jsonb, p_direccion_aceptada jsonb, p_observaciones text) OWNER TO tincol_owner;

--
-- Name: api_confirmar_entrega_final(integer, uuid, integer, timestamp with time zone, text, text); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.api_confirmar_entrega_final(p_actor integer, p_sesion uuid, p_pedido integer, p_fecha timestamp with time zone, p_evidencia text DEFAULT NULL::text, p_correccion text DEFAULT NULL::text) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
DECLARE u usuario; o pedido; e envio; ahora timestamptz;
BEGIN
 u:=validar_actor(p_actor,p_sesion,ARRAY['admin','vendedor']); SELECT * INTO STRICT o FROM pedido WHERE id=p_pedido FOR UPDATE;
 SELECT * INTO STRICT e FROM envio WHERE pedido_id=o.id FOR UPDATE;
 IF o.estado='entregado' AND e.estado='entregado' THEN RETURN o.id; END IF;
 ahora:=clock_timestamp(); PERFORM exigir(o.estado='enviado' AND e.estado IN ('en_transito','retorno_pendiente') AND p_fecha BETWEEN e.fecha_despacho AND ahora,'Entrega no elegible');
 IF e.estado='retorno_pendiente' THEN
  PERFORM exigir(u.rol='admin' AND p_correccion IS NOT NULL,'Correccion requiere admin');
  INSERT INTO incidencia_envio(envio_id,usuario_registro_id,usuario_resolutor_id,tipo,estado,descripcion,resolucion,evidencia_url,fecha_incidente,fecha_registro,fecha_resolucion) VALUES(e.id,p_actor,p_actor,'OTRO','resuelta',p_correccion,p_correccion,p_evidencia,p_fecha,ahora,ahora);
  UPDATE envio SET estado='en_transito',fecha_actualizacion=ahora WHERE id=e.id;
 END IF;
 UPDATE envio SET estado='entregado',fecha_entrega=p_fecha,usuario_entrega_id=p_actor,evidencia_entrega_url=p_evidencia,fecha_actualizacion=ahora WHERE id=e.id;
 PERFORM cambio_pedido(o.id,p_actor,'entregado'); PERFORM registrar_evento(o.id,'PEDIDO_ENTREGADO','pedido:'||o.id||':entregado','{}'); RETURN o.id;
END; $$;


ALTER FUNCTION tincol.api_confirmar_entrega_final(p_actor integer, p_sesion uuid, p_pedido integer, p_fecha timestamp with time zone, p_evidencia text, p_correccion text) OWNER TO tincol_owner;

--
-- Name: api_crear_personal(integer, uuid, text, text, text, text); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.api_crear_personal(p_actor integer, p_sesion uuid, p_nombre text, p_email text, p_hash text, p_rol text) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
DECLARE uid integer;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended('tincol:admin',0)); PERFORM validar_actor(p_actor,p_sesion,ARRAY['admin']);
 PERFORM exigir(p_rol IN ('admin','vendedor'),'Rol de personal invalido');
 INSERT INTO usuario(nombre,email,password_hash,rol) VALUES(p_nombre,p_email,p_hash,p_rol) RETURNING id INTO uid; RETURN uid;
END; $$;


ALTER FUNCTION tincol.api_crear_personal(p_actor integer, p_sesion uuid, p_nombre text, p_email text, p_hash text, p_rol text) OWNER TO tincol_owner;

--
-- Name: api_direccion(integer, uuid, integer, jsonb, boolean); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.api_direccion(p_actor integer, p_sesion uuid, p_id integer, p_datos jsonb, p_activo boolean) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
DECLARE nid integer; primera boolean;
BEGIN
 PERFORM validar_actor(p_actor,p_sesion,ARRAY['cliente']);
 IF p_id IS NULL THEN
  PERFORM exigir(p_activo,'Nueva direccion debe estar activa'); primera:=NOT EXISTS(SELECT 1 FROM direccion_envio WHERE usuario_id=p_actor);
  INSERT INTO direccion_envio(usuario_id,alias,destinatario,telefono,departamento,ciudad,zona,direccion,referencia,predeterminada,activo)
  VALUES(p_actor,p_datos->>'alias',p_datos->>'destinatario',p_datos->>'telefono','LA_PAZ',p_datos->>'ciudad',p_datos->>'zona',p_datos->>'direccion',p_datos->>'referencia',primera,true) RETURNING id INTO nid;
 ELSE
  UPDATE direccion_envio SET alias=p_datos->>'alias',destinatario=p_datos->>'destinatario',telefono=p_datos->>'telefono',ciudad=p_datos->>'ciudad',zona=p_datos->>'zona',direccion=p_datos->>'direccion',referencia=p_datos->>'referencia',predeterminada=predeterminada AND p_activo,activo=p_activo,fecha_actualizacion=clock_timestamp() WHERE id=p_id AND usuario_id=p_actor;
  PERFORM exigir(FOUND,'Direccion ajena o inexistente'); nid:=p_id;
 END IF; RETURN nid;
END; $$;


ALTER FUNCTION tincol.api_direccion(p_actor integer, p_sesion uuid, p_id integer, p_datos jsonb, p_activo boolean) OWNER TO tincol_owner;

--
-- Name: api_direccion_predeterminada(integer, uuid, integer); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.api_direccion_predeterminada(p_actor integer, p_sesion uuid, p_id integer) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
BEGIN
 PERFORM validar_actor(p_actor,p_sesion,ARRAY['cliente']);
 PERFORM exigir(EXISTS(SELECT 1 FROM direccion_envio WHERE id=p_id AND usuario_id=p_actor AND activo),'Direccion no elegible');
 UPDATE direccion_envio SET predeterminada=false,fecha_actualizacion=clock_timestamp() WHERE usuario_id=p_actor AND predeterminada AND id<>p_id;
 UPDATE direccion_envio SET predeterminada=true,fecha_actualizacion=clock_timestamp() WHERE id=p_id;
END; $$;


ALTER FUNCTION tincol.api_direccion_predeterminada(p_actor integer, p_sesion uuid, p_id integer) OWNER TO tincol_owner;

--
-- Name: api_editar_nombre(integer, uuid, text); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.api_editar_nombre(p_actor integer, p_sesion uuid, p_nombre text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
BEGIN PERFORM validar_actor(p_actor,p_sesion,ARRAY['admin','vendedor','cliente']); UPDATE usuario SET nombre=p_nombre,fecha_actualizacion=clock_timestamp() WHERE id=p_actor; END; $$;


ALTER FUNCTION tincol.api_editar_nombre(p_actor integer, p_sesion uuid, p_nombre text) OWNER TO tincol_owner;

--
-- Name: api_gestionar_envio(integer, uuid, integer, text, text, text, text, text); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.api_gestionar_envio(p_actor integer, p_sesion uuid, p_pedido integer, p_estado text, p_transportista text, p_seguimiento text, p_motivo text, p_evidencia text DEFAULT NULL::text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
DECLARE e envio; o pedido; ahora timestamptz; descripcion text;
BEGIN
 PERFORM validar_actor(p_actor,p_sesion,ARRAY['admin']); SELECT * INTO STRICT o FROM pedido WHERE id=p_pedido FOR UPDATE; SELECT * INTO STRICT e FROM envio WHERE pedido_id=o.id FOR UPDATE;
 PERFORM exigir(o.estado='enviado' AND e.estado IN ('en_transito','retorno_pendiente') AND p_estado IN ('en_transito','retorno_pendiente') AND p_motivo IS NOT NULL,'Gestion no elegible'); ahora:=clock_timestamp();
 descripcion:=jsonb_build_object('motivo',p_motivo,'estado_anterior',e.estado,'estado_nuevo',p_estado,'transportista_anterior',e.transportista,'transportista_nuevo',coalesce(p_transportista,e.transportista),'seguimiento_anterior',e.numero_seguimiento,'seguimiento_nuevo',p_seguimiento)::text;
 INSERT INTO incidencia_envio(envio_id,usuario_registro_id,usuario_resolutor_id,tipo,estado,descripcion,resolucion,evidencia_url,fecha_incidente,fecha_registro,fecha_resolucion) VALUES(e.id,p_actor,p_actor,'OTRO','resuelta',descripcion,p_motivo,p_evidencia,ahora,ahora,ahora);
 UPDATE envio SET estado=p_estado,transportista=coalesce(p_transportista,transportista),numero_seguimiento=p_seguimiento,fecha_actualizacion=ahora WHERE id=e.id;
END; $$;


ALTER FUNCTION tincol.api_gestionar_envio(p_actor integer, p_sesion uuid, p_pedido integer, p_estado text, p_transportista text, p_seguimiento text, p_motivo text, p_evidencia text) OWNER TO tincol_owner;

--
-- Name: api_incidencia_envio(integer, uuid, integer, bigint, text, text, timestamp with time zone, timestamp with time zone, text, text, text); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.api_incidencia_envio(p_actor integer, p_sesion uuid, p_pedido integer, p_id bigint, p_tipo text, p_descripcion text, p_fecha timestamp with time zone, p_reintento timestamp with time zone, p_evidencia text, p_estado text, p_resolucion text) RETURNS bigint
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
DECLARE e envio; nid bigint; ahora timestamptz;
BEGIN
 PERFORM validar_actor(p_actor,p_sesion,ARRAY['admin','vendedor']); PERFORM 1 FROM pedido WHERE id=p_pedido FOR UPDATE;
 SELECT * INTO STRICT e FROM envio WHERE pedido_id=p_pedido FOR UPDATE; ahora:=clock_timestamp();
 -- La declaración de pérdida definitiva solo se realiza con api_cancelar_pedido.
 PERFORM exigir(p_estado IN ('pendiente','en_gestion','resuelta') AND (p_tipo<>'EXTRAVIO_MERCADERIA' OR p_estado<>'resuelta'),'Resolucion excepcional requiere cancelacion atomica');
 IF p_id IS NULL THEN
  INSERT INTO incidencia_envio(envio_id,usuario_registro_id,usuario_resolutor_id,tipo,estado,descripcion,resolucion,evidencia_url,fecha_incidente,fecha_registro,fecha_reintento,fecha_resolucion)
  VALUES(e.id,p_actor,CASE WHEN p_estado='resuelta' THEN p_actor END,p_tipo,p_estado,p_descripcion,CASE WHEN p_estado='resuelta' THEN p_resolucion END,p_evidencia,p_fecha,ahora,p_reintento,CASE WHEN p_estado='resuelta' THEN ahora END) RETURNING id INTO nid;
 ELSE
  UPDATE incidencia_envio SET estado=p_estado,fecha_reintento=p_reintento,evidencia_url=coalesce(p_evidencia,evidencia_url),usuario_resolutor_id=CASE WHEN p_estado='resuelta' THEN p_actor END,resolucion=CASE WHEN p_estado='resuelta' THEN p_resolucion END,fecha_resolucion=CASE WHEN p_estado='resuelta' THEN ahora END WHERE id=p_id AND envio_id=e.id AND tipo=p_tipo AND estado<>'resuelta'; PERFORM exigir(FOUND,'Incidencia no elegible'); nid:=p_id;
 END IF; RETURN nid;
END; $$;


ALTER FUNCTION tincol.api_incidencia_envio(p_actor integer, p_sesion uuid, p_pedido integer, p_id bigint, p_tipo text, p_descripcion text, p_fecha timestamp with time zone, p_reintento timestamp with time zone, p_evidencia text, p_estado text, p_resolucion text) OWNER TO tincol_owner;

--
-- Name: api_iniciar_entrega(integer, uuid, uuid, integer, jsonb); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.api_iniciar_entrega(p_actor integer, p_sesion uuid, p_id uuid, p_pedido integer, p_datos jsonb) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
DECLARE o pedido; a intento_entrega;
BEGIN
 PERFORM validar_actor(p_actor,p_sesion,ARRAY['admin','vendedor']); SELECT * INTO STRICT o FROM pedido WHERE id=p_pedido FOR UPDATE;
 SELECT * INTO a FROM intento_entrega WHERE id=p_id;
 IF FOUND THEN PERFORM exigir(a.pedido_id=o.id AND a.usuario_inicio_id=p_actor AND a.datos_entrega=p_datos,'Identidad incompatible'); RETURN jsonb_build_object('id',a.id,'nueva_autorizacion',false,'estado',a.estado); END IF;
 PERFORM exigir(o.estado='pagado' AND NOT EXISTS(SELECT 1 FROM envio WHERE pedido_id=o.id) AND NOT EXISTS(SELECT 1 FROM intento_entrega WHERE pedido_id=o.id AND estado IN ('en_ejecucion','incierto','confirmado')),'Entrega no elegible');
 PERFORM exigir(p_datos->>'version'='1' AND p_datos->>'tipo_entrega'=o.tipo_entrega AND (o.tipo_entrega='RECOJO_TIENDA' OR p_datos->>'transportista' IS NOT NULL),'Datos de entrega invalidos');
 INSERT INTO intento_entrega(id,pedido_id,usuario_inicio_id,datos_entrega,fecha_inicio) VALUES(p_id,o.id,p_actor,p_datos,clock_timestamp()); RETURN jsonb_build_object('id',p_id,'nueva_autorizacion',true,'estado','en_ejecucion');
END; $$;


ALTER FUNCTION tincol.api_iniciar_entrega(p_actor integer, p_sesion uuid, p_id uuid, p_pedido integer, p_datos jsonb) OWNER TO tincol_owner;

--
-- Name: api_iniciar_pago(integer, uuid, integer, integer, integer); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.api_iniciar_pago(p_actor integer, p_sesion uuid, p_pedido integer, p_metodo integer, p_ultimo_intento integer) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
DECLARE o pedido; m metodo_pago; a pago; ultimo integer; pid integer;
BEGIN
 PERFORM validar_actor(p_actor,p_sesion,ARRAY['cliente']); SELECT * INTO STRICT o FROM pedido WHERE id=p_pedido FOR UPDATE;
 PERFORM exigir(o.usuario_id=p_actor AND o.estado='pendiente','Pedido no elegible');
 SELECT * INTO STRICT m FROM metodo_pago WHERE id=p_metodo FOR SHARE;
 SELECT * INTO a FROM pago WHERE pedido_id=o.id AND estado IN ('pendiente','en_revision') FOR UPDATE;
 IF FOUND AND a.metodo_pago_id=p_metodo THEN RETURN a.id; END IF;
 PERFORM exigir(m.activo,'Metodo inactivo');
 SELECT max(id) INTO ultimo FROM pago WHERE pedido_id=o.id;
 PERFORM exigir(ultimo IS NOT DISTINCT FROM p_ultimo_intento,'Ultimo intento cambio; consultar antes de repetir');
 IF a.id IS NOT NULL THEN
  PERFORM exigir(a.estado='pendiente','Pago en revision');
  UPDATE pago SET estado='rechazado',motivo_rechazo='Cambio de metodo',fecha_revision=clock_timestamp() WHERE id=a.id;
 END IF;
 INSERT INTO pago(pedido_id,metodo_pago_id,monto_esperado) VALUES(o.id,m.id,o.total) RETURNING id INTO pid; RETURN pid;
END; $$;


ALTER FUNCTION tincol.api_iniciar_pago(p_actor integer, p_sesion uuid, p_pedido integer, p_metodo integer, p_ultimo_intento integer) OWNER TO tincol_owner;

--
-- Name: api_iniciar_reembolso(integer, uuid, uuid, integer, jsonb); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.api_iniciar_reembolso(p_actor integer, p_sesion uuid, p_id uuid, p_reembolso integer, p_datos jsonb) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
DECLARE r reembolso; a intento_reembolso;
BEGIN
 PERFORM validar_actor(p_actor,p_sesion,ARRAY['admin']); PERFORM 1 FROM pedido WHERE id=pedido_de_reembolso(p_reembolso) FOR UPDATE;
 PERFORM bloquear_banco(clave_de_reembolso(p_reembolso));
 SELECT * INTO STRICT r FROM reembolso WHERE id=p_reembolso FOR UPDATE;
 SELECT * INTO a FROM intento_reembolso WHERE id=p_id;
 IF FOUND THEN PERFORM exigir(a.reembolso_id=r.id AND a.datos_operacion=p_datos AND a.usuario_inicio_id=p_actor,'Identidad de intento incompatible'); RETURN jsonb_build_object('id',a.id,'nueva_autorizacion',false,'estado',a.estado); END IF;
 PERFORM exigir(r.estado='pendiente' AND NOT EXISTS(SELECT 1 FROM intento_reembolso WHERE reembolso_id=r.id AND estado IN ('en_ejecucion','incierto','confirmado')),'Reembolso no elegible');
 PERFORM exigir(p_datos->>'version'='1' AND p_datos->>'moneda'='BOB' AND jsonb_typeof(p_datos->'monto')='string' AND (p_datos->>'monto')::numeric=r.monto AND p_datos->>'cuenta_origen_ref' IS NOT NULL AND p_datos->>'cuenta_destino_ref' IS NOT NULL,'Snapshot bancario invalido');
 INSERT INTO intento_reembolso(id,reembolso_id,usuario_inicio_id,datos_operacion,fecha_inicio) VALUES(p_id,r.id,p_actor,p_datos,clock_timestamp()); RETURN jsonb_build_object('id',p_id,'nueva_autorizacion',true,'estado','en_ejecucion');
END; $$;


ALTER FUNCTION tincol.api_iniciar_reembolso(p_actor integer, p_sesion uuid, p_id uuid, p_reembolso integer, p_datos jsonb) OWNER TO tincol_owner;

--
-- Name: api_metodo_pago(integer, uuid, text, text, text, text, text, text, text, boolean); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.api_metodo_pago(p_actor integer, p_sesion uuid, p_tipo text, p_nombre text, p_banco text, p_titular text, p_cuenta text, p_qr text, p_instrucciones text, p_activar boolean) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
DECLARE nid integer;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended('tincol:metodo:'||p_tipo,0)); PERFORM validar_actor(p_actor,p_sesion,ARRAY['admin']);
 IF p_activar THEN UPDATE metodo_pago SET activo=false,fecha_actualizacion=clock_timestamp() WHERE tipo=p_tipo AND activo; END IF;
 INSERT INTO metodo_pago(tipo,nombre,banco,titular,numero_cuenta,imagen_qr,instrucciones,activo) VALUES(p_tipo,p_nombre,p_banco,p_titular,p_cuenta,p_qr,p_instrucciones,p_activar) RETURNING id INTO nid; RETURN nid;
END; $$;


ALTER FUNCTION tincol.api_metodo_pago(p_actor integer, p_sesion uuid, p_tipo text, p_nombre text, p_banco text, p_titular text, p_cuenta text, p_qr text, p_instrucciones text, p_activar boolean) OWNER TO tincol_owner;

--
-- Name: api_presentar_pago(integer, uuid, integer, numeric, text, text); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.api_presentar_pago(p_actor integer, p_sesion uuid, p_pago integer, p_monto numeric, p_comprobante text, p_referencia text) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
DECLARE o pedido; a pago;
BEGIN
 PERFORM validar_actor(p_actor,p_sesion,ARRAY['cliente']); SELECT * INTO STRICT o FROM pedido WHERE id=(SELECT pedido_id FROM pago WHERE id=p_pago) FOR UPDATE;
 PERFORM exigir(o.usuario_id=p_actor,'Pedido ajeno'); SELECT * INTO STRICT a FROM pago WHERE id=p_pago FOR UPDATE;
 IF a.fecha_presentacion IS NOT NULL THEN PERFORM exigir(a.monto_declarado=p_monto AND a.comprobante_url=p_comprobante AND a.referencia_transaccion IS NOT DISTINCT FROM p_referencia,'Comprobante distinto'); RETURN a.id; END IF;
 PERFORM exigir(o.estado='pendiente' AND a.estado='pendiente' AND dinero_valido(p_monto) AND p_monto>0 AND p_comprobante IS NOT NULL,'Presentacion invalida');
 UPDATE pago SET estado='en_revision',monto_declarado=p_monto,comprobante_url=p_comprobante,referencia_transaccion=p_referencia,fecha_presentacion=clock_timestamp() WHERE id=a.id; RETURN a.id;
END; $$;


ALTER FUNCTION tincol.api_presentar_pago(p_actor integer, p_sesion uuid, p_pago integer, p_monto numeric, p_comprobante text, p_referencia text) OWNER TO tincol_owner;

--
-- Name: api_producto(integer, uuid, integer, integer, text, text, numeric, numeric, boolean, boolean, boolean, jsonb, jsonb); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.api_producto(p_actor integer, p_sesion uuid, p_id integer, p_categoria integer, p_nombre text, p_descripcion text, p_precio numeric, p_oferta numeric, p_nuevo boolean, p_destacado boolean, p_activo boolean, p_imagenes jsonb DEFAULT NULL::jsonb, p_variantes jsonb DEFAULT NULL::jsonb) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
DECLARE nid integer; anterior integer; p producto; a record; vid integer;
BEGIN
 PERFORM validar_actor(p_actor,p_sesion,ARRAY['admin']);
 PERFORM exigir(dinero_valido(p_precio) AND p_precio BETWEEN 0.01 AND 99999999.99 AND (p_oferta IS NULL OR dinero_valido(p_oferta) AND p_oferta>0 AND p_oferta<p_precio),'Precio invalido');
 IF p_id IS NOT NULL THEN SELECT categoria_id INTO STRICT anterior FROM producto WHERE id=p_id; END IF;
 PERFORM 1 FROM categoria WHERE id IN (p_categoria,anterior) ORDER BY id FOR SHARE;
 PERFORM exigir(EXISTS(SELECT 1 FROM categoria WHERE id=p_categoria AND (activo OR NOT p_activo)),'Categoria no elegible');
 IF p_id IS NULL THEN
  PERFORM exigir(jsonb_typeof(p_imagenes)='array' AND jsonb_array_length(p_imagenes) BETWEEN 1 AND 5 AND jsonb_typeof(p_variantes)='array' AND jsonb_array_length(p_variantes)>0,'Producto requiere imagenes y variantes');
  PERFORM 1 FROM talla WHERE id IN (SELECT talla_id FROM jsonb_to_recordset(p_variantes) AS x(talla_id integer,stock integer,activo boolean)) ORDER BY id FOR SHARE;
  INSERT INTO producto(categoria_id,nombre,descripcion,precio,precio_oferta,es_nuevo,destacado,activo) VALUES(p_categoria,normalize(btrim(p_nombre),NFC),p_descripcion,p_precio,p_oferta,p_nuevo,p_destacado,p_activo) RETURNING id INTO nid;
  FOR a IN SELECT * FROM jsonb_to_recordset(p_variantes) AS x(talla_id integer,stock integer,activo boolean) ORDER BY talla_id LOOP
   PERFORM exigir(a.stock>=0 AND EXISTS(SELECT 1 FROM talla WHERE id=a.talla_id AND (activo OR NOT coalesce(a.activo,true))),'Variante invalida');
   INSERT INTO variante(producto_id,talla_id,sku,activo) VALUES(nid,a.talla_id,generar_sku(),coalesce(a.activo,true)) RETURNING id INTO vid;
   IF a.stock>0 THEN PERFORM mover(vid,p_actor,NULL,'INICIAL',a.stock,'Alta de variante'); END IF;
  END LOOP;
 ELSE
  SELECT * INTO STRICT p FROM producto WHERE id=p_id FOR UPDATE;
  PERFORM exigir(p.categoria_id=anterior,'Categoria cambio; repetir transaccion'); PERFORM exigir(p_variantes IS NULL,'Utilizar operacion de variantes');
  UPDATE producto SET categoria_id=p_categoria,nombre=normalize(btrim(p_nombre),NFC),descripcion=p_descripcion,precio=p_precio,precio_oferta=p_oferta,es_nuevo=p_nuevo,destacado=p_destacado,activo=p_activo,fecha_actualizacion=clock_timestamp() WHERE id=p_id; nid:=p_id;
 END IF;
 IF p_imagenes IS NOT NULL THEN
  PERFORM exigir(jsonb_typeof(p_imagenes)='array' AND jsonb_array_length(p_imagenes) BETWEEN 1 AND 5,'Cantidad de imagenes invalida');
  DELETE FROM producto_imagen WHERE producto_id=nid;
  INSERT INTO producto_imagen(producto_id,url_imagen,orden) SELECT nid,value,ordinality::smallint FROM jsonb_array_elements_text(p_imagenes) WITH ORDINALITY;
 END IF; RETURN nid;
END; $$;


ALTER FUNCTION tincol.api_producto(p_actor integer, p_sesion uuid, p_id integer, p_categoria integer, p_nombre text, p_descripcion text, p_precio numeric, p_oferta numeric, p_nuevo boolean, p_destacado boolean, p_activo boolean, p_imagenes jsonb, p_variantes jsonb) OWNER TO tincol_owner;

--
-- Name: api_reactivar_notificacion(integer, uuid, uuid, text, boolean); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.api_reactivar_notificacion(p_actor integer, p_sesion uuid, p_id uuid, p_motivo text, p_prueba_no_aceptacion boolean DEFAULT false) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
BEGIN
 PERFORM validar_actor(p_actor,p_sesion,ARRAY['admin']);
 UPDATE notificacion SET estado='pendiente',intentos_ciclo=0,reactivaciones=reactivaciones+1,usuario_reactivador_id=p_actor,fecha_reactivacion=clock_timestamp(),motivo_reactivacion=p_motivo,fecha_disponible=clock_timestamp(),fecha_actualizacion=clock_timestamp()
 WHERE id=p_id AND pedido_id IS NOT NULL AND estado='fallida' AND (ultimo_error IS DISTINCT FROM 'RESULTADO_ENVIO_INCIERTO' OR p_prueba_no_aceptacion) AND (fecha_expiracion IS NULL OR fecha_expiracion>clock_timestamp());
 PERFORM exigir(FOUND,'Reactivacion no elegible');
END; $$;


ALTER FUNCTION tincol.api_reactivar_notificacion(p_actor integer, p_sesion uuid, p_id uuid, p_motivo text, p_prueba_no_aceptacion boolean) OWNER TO tincol_owner;

--
-- Name: api_rechazar_cancelacion(integer, uuid, integer, text); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.api_rechazar_cancelacion(p_actor integer, p_sesion uuid, p_solicitud integer, p_motivo text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
BEGIN PERFORM validar_actor(p_actor,p_sesion,ARRAY['admin']); PERFORM 1 FROM pedido WHERE id=(SELECT pedido_id FROM solicitud_cancelacion WHERE id=p_solicitud) FOR UPDATE;
 UPDATE solicitud_cancelacion SET estado='rechazada',usuario_resolutor_id=p_actor,motivo_resolucion=p_motivo,fecha_resolucion=clock_timestamp() WHERE id=p_solicitud AND estado='pendiente'; PERFORM exigir(FOUND,'Solicitud no pendiente'); END; $$;


ALTER FUNCTION tincol.api_rechazar_cancelacion(p_actor integer, p_sesion uuid, p_solicitud integer, p_motivo text) OWNER TO tincol_owner;

--
-- Name: api_rechazar_pago(integer, uuid, integer, text); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.api_rechazar_pago(p_actor integer, p_sesion uuid, p_pago integer, p_motivo text) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
DECLARE o pedido; a pago;
BEGIN
 PERFORM validar_actor(p_actor,p_sesion,ARRAY['admin','vendedor']); SELECT * INTO STRICT o FROM pedido WHERE id=(SELECT pedido_id FROM pago WHERE id=p_pago) FOR UPDATE; SELECT * INTO STRICT a FROM pago WHERE id=p_pago FOR UPDATE;
 IF a.estado='rechazado' THEN PERFORM exigir(a.motivo_rechazo=p_motivo,'Rechazo distinto'); RETURN a.id; END IF;
 PERFORM exigir(o.estado='pendiente' AND a.estado='en_revision' AND a.monto_verificado IS NULL AND p_motivo IS NOT NULL,'Rechazo sin verificacion no elegible');
 UPDATE pago SET estado='rechazado',motivo_rechazo=p_motivo,fecha_revision=clock_timestamp() WHERE id=a.id;
 PERFORM registrar_evento(o.id,'PAGO_RECHAZADO','pago:'||a.id||':rechazado',jsonb_build_object('pago_id',a.id)); RETURN a.id;
END; $$;


ALTER FUNCTION tincol.api_rechazar_pago(p_actor integer, p_sesion uuid, p_pago integer, p_motivo text) OWNER TO tincol_owner;

--
-- Name: api_recuperar_mercancia(integer, uuid, uuid, integer, text, text, integer, integer, text, text, timestamp with time zone); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.api_recuperar_mercancia(p_actor integer, p_sesion uuid, p_id uuid, p_detalle integer, p_clave text, p_hash text, p_recuperada integer, p_danada integer, p_evidencia text, p_motivo text, p_fecha timestamp with time zone) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
DECLARE o pedido; d detalle_pedido; e envio; r recuperacion_mercancia; perdidas bigint; previas bigint; ahora timestamptz;
BEGIN
 PERFORM validar_actor(p_actor,p_sesion,ARRAY['admin']); SELECT * INTO STRICT d FROM detalle_pedido WHERE id=p_detalle; SELECT * INTO STRICT o FROM pedido WHERE id=d.pedido_id FOR UPDATE;
 PERFORM 1 FROM variante WHERE id=d.variante_id FOR UPDATE;
 SELECT * INTO r FROM recuperacion_mercancia WHERE id=p_id;
 IF NOT FOUND THEN SELECT * INTO r FROM recuperacion_mercancia WHERE detalle_pedido_id=d.id AND clave_evidencia=p_clave; END IF;
 IF r.id IS NOT NULL THEN PERFORM exigir(r.detalle_pedido_id=d.id AND r.clave_evidencia=p_clave AND r.hash_solicitud=p_hash AND r.cantidad_recuperada=p_recuperada AND r.cantidad_danada=p_danada AND r.evidencia_url=p_evidencia AND r.fecha_recuperacion=p_fecha,'Recuperacion incompatible'); RETURN r.id; END IF;
 SELECT * INTO STRICT e FROM envio WHERE pedido_id=o.id FOR UPDATE; ahora:=clock_timestamp();
 PERFORM exigir(o.estado='cancelado' AND e.estado='perdida_confirmada' AND p_fecha>=(SELECT fecha FROM historial_pedido WHERE pedido_id=o.id AND estado_nuevo='cancelado') AND p_recuperada>0 AND p_danada BETWEEN 0 AND p_recuperada AND p_fecha<=ahora,'Recuperacion no elegible');
 SELECT (x->>'cantidad_perdida')::bigint INTO STRICT perdidas FROM jsonb_array_elements(e.inspeccion_retorno->'detalles') x WHERE (x->>'detalle_pedido_id')::integer=d.id;
 SELECT coalesce(sum(cantidad_recuperada),0) INTO previas FROM recuperacion_mercancia WHERE detalle_pedido_id=d.id;
 PERFORM exigir(previas+p_recuperada<=perdidas,'Supera unidades perdidas');
 INSERT INTO recuperacion_mercancia(id,detalle_pedido_id,usuario_id,clave_evidencia,cantidad_recuperada,cantidad_danada,evidencia_url,motivo,fecha_recuperacion,fecha_registro,hash_solicitud) VALUES(p_id,d.id,p_actor,p_clave,p_recuperada,p_danada,p_evidencia,p_motivo,p_fecha,ahora,p_hash);
 PERFORM mover(d.variante_id,p_actor,o.id,'ENTRADA',p_recuperada,p_motivo,p_id);
 IF p_danada>0 THEN PERFORM mover(d.variante_id,p_actor,o.id,'SALIDA',-p_danada,p_motivo,p_id); END IF; RETURN p_id;
END; $$;


ALTER FUNCTION tincol.api_recuperar_mercancia(p_actor integer, p_sesion uuid, p_id uuid, p_detalle integer, p_clave text, p_hash text, p_recuperada integer, p_danada integer, p_evidencia text, p_motivo text, p_fecha timestamp with time zone) OWNER TO tincol_owner;

--
-- Name: api_registrar_incidencia_pago(integer, uuid, integer, integer, text, numeric, text, timestamp with time zone, text, text); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.api_registrar_incidencia_pago(p_actor integer, p_sesion uuid, p_pedido integer, p_metodo integer, p_tipo text, p_monto numeric, p_clave text, p_fecha_banco timestamp with time zone, p_evidencia text, p_descripcion text) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
DECLARE o pedido; iid integer; i incidencia_pago;
BEGIN
 PERFORM validar_actor(p_actor,p_sesion,ARRAY['admin','vendedor']); SELECT * INTO STRICT o FROM pedido WHERE id=p_pedido FOR UPDATE;
 PERFORM 1 FROM metodo_pago WHERE id=p_metodo FOR SHARE; PERFORM exigir(FOUND AND dinero_valido(p_monto),'Metodo o importe invalido');
 IF p_clave IS NOT NULL THEN
  PERFORM exigir(p_monto>0 AND p_evidencia IS NOT NULL,'Ingreso positivo requiere evidencia'); PERFORM bloquear_banco(p_clave);
  SELECT * INTO i FROM incidencia_pago WHERE clave_transferencia=p_clave;
  IF FOUND THEN PERFORM exigir(i.pedido_id=o.id AND i.metodo_pago_id=p_metodo AND i.monto_recibido=p_monto,'Ingreso ya registrado con otro origen'); RETURN i.id; END IF;
 END IF;
 INSERT INTO incidencia_pago(pedido_id,metodo_pago_id,usuario_registro_id,tipo,monto_recibido,clave_transferencia,fecha_transaccion,fecha_verificacion,evidencia_url,descripcion)
 VALUES(o.id,p_metodo,p_actor,p_tipo,p_monto,p_clave,p_fecha_banco,CASE WHEN p_clave IS NOT NULL THEN clock_timestamp() END,p_evidencia,p_descripcion) RETURNING id INTO iid; RETURN iid;
END; $$;


ALTER FUNCTION tincol.api_registrar_incidencia_pago(p_actor integer, p_sesion uuid, p_pedido integer, p_metodo integer, p_tipo text, p_monto numeric, p_clave text, p_fecha_banco timestamp with time zone, p_evidencia text, p_descripcion text) OWNER TO tincol_owner;

--
-- Name: api_registrar_incidencia_vinculada(integer, uuid, integer, text, text, text); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.api_registrar_incidencia_vinculada(p_actor integer, p_sesion uuid, p_pago integer, p_tipo text, p_descripcion text, p_evidencia text DEFAULT NULL::text) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
DECLARE a pago; iid integer;
BEGIN
 PERFORM validar_actor(p_actor,p_sesion,ARRAY['admin','vendedor']); PERFORM 1 FROM pedido WHERE id=(SELECT pedido_id FROM pago WHERE id=p_pago) FOR UPDATE;
 SELECT * INTO STRICT a FROM pago WHERE id=p_pago;
 PERFORM exigir(a.monto_verificado IS NOT NULL AND p_tipo<>'PAGO_DUPLICADO','Vincular solo al mismo ingreso comprobado; duplicado real es independiente');
 IF a.clave_transferencia IS NOT NULL THEN PERFORM bloquear_banco(a.clave_transferencia); END IF;
 INSERT INTO incidencia_pago(pedido_id,pago_id,metodo_pago_id,usuario_registro_id,tipo,monto_recibido,descripcion,evidencia_url,fecha_transaccion,fecha_verificacion) VALUES(a.pedido_id,a.id,a.metodo_pago_id,p_actor,p_tipo,a.monto_verificado,p_descripcion,p_evidencia,a.fecha_transaccion,a.fecha_verificacion) RETURNING id INTO iid; RETURN iid;
END; $$;


ALTER FUNCTION tincol.api_registrar_incidencia_vinculada(p_actor integer, p_sesion uuid, p_pago integer, p_tipo text, p_descripcion text, p_evidencia text) OWNER TO tincol_owner;

--
-- Name: api_reordenar_imagenes(integer, uuid, integer, integer[]); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.api_reordenar_imagenes(p_actor integer, p_sesion uuid, p_producto integer, p_ids integer[]) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
BEGIN
 PERFORM validar_actor(p_actor,p_sesion,ARRAY['admin']); PERFORM 1 FROM producto WHERE id=p_producto FOR UPDATE; PERFORM exigir(FOUND,'Producto inexistente');
 PERFORM exigir(cardinality(p_ids) BETWEEN 1 AND 5 AND cardinality(p_ids)=(SELECT count(*) FROM producto_imagen WHERE producto_id=p_producto) AND cardinality(p_ids)=(SELECT count(DISTINCT x) FROM unnest(p_ids) x) AND cardinality(p_ids)=(SELECT count(*) FROM producto_imagen WHERE producto_id=p_producto AND id=ANY(p_ids)),'Lista de imagenes incompatible');
 SET CONSTRAINTS uk_producto_imagen_06 DEFERRED;
 UPDATE producto_imagen i SET orden=x.orden::smallint FROM unnest(p_ids) WITH ORDINALITY x(id,orden) WHERE i.id=x.id AND i.producto_id=p_producto;
 SET CONSTRAINTS uk_producto_imagen_06 IMMEDIATE;
END; $$;


ALTER FUNCTION tincol.api_reordenar_imagenes(p_actor integer, p_sesion uuid, p_producto integer, p_ids integer[]) OWNER TO tincol_owner;

--
-- Name: api_resolver_entrega(integer, uuid, uuid, text, text, timestamp with time zone, text, boolean); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.api_resolver_entrega(p_actor integer, p_sesion uuid, p_id uuid, p_resultado text, p_motivo text, p_fecha_fisica timestamp with time zone DEFAULT NULL::timestamp with time zone, p_evidencia text DEFAULT NULL::text, p_custodia_y_retiro boolean DEFAULT false) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
DECLARE u usuario; o pedido; a intento_entrega; ahora timestamptz;
BEGIN
 u:=validar_actor(p_actor,p_sesion,ARRAY['admin','vendedor']); SELECT * INTO STRICT o FROM pedido WHERE id=(SELECT pedido_id FROM intento_entrega WHERE id=p_id) FOR UPDATE;
 SELECT * INTO STRICT a FROM intento_entrega WHERE id=p_id FOR UPDATE;
 IF a.estado IN ('confirmado','no_ejecutado') THEN PERFORM exigir(a.estado=p_resultado,'Intento terminal'); RETURN a.id; END IF;
 PERFORM exigir(o.estado='pagado' AND p_resultado IN ('incierto','confirmado','no_ejecutado') AND p_motivo IS NOT NULL,'Resolucion invalida'); ahora:=clock_timestamp();
 IF p_resultado='incierto' THEN IF a.estado<>'incierto' THEN UPDATE intento_entrega SET estado='incierto',fecha_incertidumbre=ahora,motivo_incertidumbre=p_motivo WHERE id=a.id; END IF; RETURN a.id; END IF;
 IF a.estado='incierto' OR p_resultado='no_ejecutado' THEN PERFORM exigir(u.rol='admin' AND p_evidencia IS NOT NULL,'Conciliacion requiere admin y evidencia'); END IF;
 IF p_resultado='no_ejecutado' THEN PERFORM exigir(p_custodia_y_retiro AND p_fecha_fisica IS NULL,'Confirmar custodia y retiro de autorizacion');
 ELSE PERFORM exigir(p_fecha_fisica>=a.fecha_inicio AND p_fecha_fisica<=ahora,'Fecha fisica invalida'); END IF;
 UPDATE intento_entrega SET estado=p_resultado,usuario_resolutor_id=p_actor,fecha_resolucion=ahora,evidencia_url=p_evidencia,motivo_resolucion=p_motivo||CASE WHEN p_resultado='confirmado' THEN ' | Fecha fisica: '||p_fecha_fisica::text ELSE '' END WHERE id=a.id;
 IF p_resultado='confirmado' THEN
  IF o.tipo_entrega='DOMICILIO' THEN
   INSERT INTO envio(pedido_id,transportista,numero_seguimiento,observaciones,usuario_despacho_id,fecha_despacho,fecha_actualizacion) VALUES(o.id,a.datos_entrega->>'transportista',a.datos_entrega->>'numero_seguimiento',a.datos_entrega->>'observaciones',a.usuario_inicio_id,p_fecha_fisica,ahora);
   PERFORM cambio_pedido(o.id,p_actor,'enviado'); PERFORM registrar_evento(o.id,'PEDIDO_ENVIADO','pedido:'||o.id||':enviado','{}');
  ELSE PERFORM cambio_pedido(o.id,p_actor,'entregado'); PERFORM registrar_evento(o.id,'PEDIDO_ENTREGADO','pedido:'||o.id||':entregado','{}'); END IF;
 END IF; RETURN a.id;
END; $$;


ALTER FUNCTION tincol.api_resolver_entrega(p_actor integer, p_sesion uuid, p_id uuid, p_resultado text, p_motivo text, p_fecha_fisica timestamp with time zone, p_evidencia text, p_custodia_y_retiro boolean) OWNER TO tincol_owner;

--
-- Name: api_resolver_reembolso(integer, uuid, uuid, text, text, text, text, text, numeric, text, boolean); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.api_resolver_reembolso(p_actor integer, p_sesion uuid, p_id uuid, p_resultado text, p_motivo text, p_evidencia text DEFAULT NULL::text, p_referencia text DEFAULT NULL::text, p_clave_salida text DEFAULT NULL::text, p_monto_comprobado numeric DEFAULT NULL::numeric, p_destino_ref text DEFAULT NULL::text, p_autorizacion_retirada boolean DEFAULT false) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
DECLARE a intento_reembolso; r reembolso; oid integer; ahora timestamptz; k bigint;
BEGIN
 PERFORM validar_actor(p_actor,p_sesion,ARRAY['admin']); SELECT * INTO STRICT a FROM intento_reembolso WHERE id=p_id; oid:=pedido_de_reembolso(a.reembolso_id);
 PERFORM 1 FROM pedido WHERE id=oid FOR UPDATE;
 -- Los locks de entrada y salida se ordenan por su entero efectivo.
 FOR k IN SELECT DISTINCT v FROM unnest(ARRAY[hashtextextended('tincol:ingreso:'||clave_de_reembolso(a.reembolso_id),0),CASE WHEN p_clave_salida IS NOT NULL THEN hashtextextended('tincol:salida:'||p_clave_salida,0) END]) v WHERE v IS NOT NULL ORDER BY v LOOP PERFORM pg_advisory_xact_lock(k); END LOOP;
 SELECT * INTO STRICT r FROM reembolso WHERE id=a.reembolso_id FOR UPDATE;
 SELECT * INTO STRICT a FROM intento_reembolso WHERE id=p_id FOR UPDATE;
 IF a.estado IN ('confirmado','no_ejecutado') THEN PERFORM exigir(a.estado=p_resultado AND a.clave_transferencia IS NOT DISTINCT FROM p_clave_salida,'Intento terminal'); RETURN jsonb_build_object('id',a.id,'estado',a.estado); END IF;
 PERFORM exigir(r.estado='pendiente' AND p_resultado IN ('incierto','confirmado','no_ejecutado') AND p_motivo IS NOT NULL,'Resolucion invalida'); ahora:=clock_timestamp();
 IF p_resultado='incierto' THEN
  IF a.estado<>'incierto' THEN UPDATE intento_reembolso SET estado='incierto',fecha_incertidumbre=ahora,motivo_incertidumbre=p_motivo WHERE id=a.id; END IF; RETURN jsonb_build_object('id',a.id,'estado','incierto');
 END IF;
 PERFORM exigir(p_evidencia IS NOT NULL,'Evidencia obligatoria');
 IF p_resultado='no_ejecutado' THEN
  PERFORM exigir(p_autorizacion_retirada AND p_clave_salida IS NULL,'Conciliar no ejecucion y retirar autorizacion');
 ELSE
  IF NOT coalesce(clave_bancaria_valida(p_clave_salida) AND dinero_valido(p_monto_comprobado) AND p_monto_comprobado=r.monto AND p_destino_ref=a.datos_operacion->>'cuenta_destino_ref',false) THEN
   IF a.estado<>'incierto' THEN UPDATE intento_reembolso SET estado='incierto',fecha_incertidumbre=ahora,motivo_incertidumbre='Importe, destino o identidad no comprobados: '||p_motivo,evidencia_url=p_evidencia,referencia_transaccion=p_referencia WHERE id=a.id; END IF;
   RETURN jsonb_build_object('id',a.id,'estado','incierto');
  END IF;
 END IF;
 UPDATE intento_reembolso SET estado=p_resultado,usuario_resolutor_id=p_actor,fecha_resolucion=ahora,evidencia_url=p_evidencia,motivo_resolucion=p_motivo,referencia_transaccion=p_referencia,clave_transferencia=p_clave_salida WHERE id=a.id;
 IF p_resultado='confirmado' THEN
  UPDATE reembolso SET estado='completado',usuario_confirmador_id=p_actor,fecha_confirmacion=ahora,comprobante_url=p_evidencia,referencia_transaccion=p_referencia,clave_transferencia=p_clave_salida WHERE id=r.id;
  IF r.incidencia_pago_id IS NOT NULL THEN UPDATE incidencia_pago SET estado='resuelta',usuario_resolutor_id=p_actor,resolucion=p_motivo,fecha_resolucion=ahora WHERE id=r.incidencia_pago_id; END IF;
  PERFORM registrar_evento(oid,'REEMBOLSO_COMPLETADO','reembolso:'||r.id||':completado',jsonb_build_object('reembolso_id',r.id,'monto',r.monto::text));
 END IF; RETURN jsonb_build_object('id',a.id,'estado',p_resultado);
END; $$;


ALTER FUNCTION tincol.api_resolver_reembolso(p_actor integer, p_sesion uuid, p_id uuid, p_resultado text, p_motivo text, p_evidencia text, p_referencia text, p_clave_salida text, p_monto_comprobado numeric, p_destino_ref text, p_autorizacion_retirada boolean) OWNER TO tincol_owner;

--
-- Name: api_solicitar_cancelacion(integer, uuid, integer, text); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.api_solicitar_cancelacion(p_actor integer, p_sesion uuid, p_pedido integer, p_motivo text) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
DECLARE o pedido; sid integer;
BEGIN PERFORM validar_actor(p_actor,p_sesion,ARRAY['cliente']); SELECT * INTO STRICT o FROM pedido WHERE id=p_pedido FOR UPDATE;
 PERFORM exigir(o.usuario_id=p_actor AND o.estado IN ('pendiente','pagado','enviado'),'Solicitud no elegible');
 SELECT id INTO sid FROM solicitud_cancelacion WHERE pedido_id=o.id AND estado='pendiente'; IF FOUND THEN PERFORM exigir(EXISTS(SELECT 1 FROM solicitud_cancelacion WHERE id=sid AND motivo=p_motivo),'Ya existe solicitud pendiente con otro motivo'); RETURN sid; END IF;
 INSERT INTO solicitud_cancelacion(pedido_id,usuario_id,motivo) VALUES(o.id,p_actor,p_motivo) RETURNING id INTO sid; RETURN sid;
END; $$;


ALTER FUNCTION tincol.api_solicitar_cancelacion(p_actor integer, p_sesion uuid, p_pedido integer, p_motivo text) OWNER TO tincol_owner;

--
-- Name: api_talla(integer, uuid, integer, text, integer, boolean); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.api_talla(p_actor integer, p_sesion uuid, p_id integer, p_nombre text, p_orden integer, p_activo boolean) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
DECLARE nid integer;
BEGIN
 PERFORM validar_actor(p_actor,p_sesion,ARRAY['admin']);
 IF p_id IS NULL THEN INSERT INTO talla(nombre,orden,activo) VALUES(normalize(btrim(p_nombre),NFC),p_orden,p_activo) RETURNING id INTO nid;
 ELSE PERFORM 1 FROM talla WHERE id=p_id FOR UPDATE; PERFORM exigir(FOUND,'Talla inexistente');
  PERFORM exigir(p_activo OR NOT EXISTS(SELECT 1 FROM variante WHERE talla_id=p_id AND activo),'Talla con variantes activas');
  UPDATE talla SET nombre=normalize(btrim(p_nombre),NFC),orden=p_orden,activo=p_activo,fecha_actualizacion=clock_timestamp() WHERE id=p_id; nid:=p_id;
 END IF; RETURN nid;
END; $$;


ALTER FUNCTION tincol.api_talla(p_actor integer, p_sesion uuid, p_id integer, p_nombre text, p_orden integer, p_activo boolean) OWNER TO tincol_owner;

--
-- Name: api_variante(integer, uuid, integer, integer, integer, boolean, integer); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.api_variante(p_actor integer, p_sesion uuid, p_id integer, p_producto integer, p_talla integer, p_activo boolean, p_stock_inicial integer DEFAULT 0) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
DECLARE nid integer; v variante;
BEGIN
 PERFORM validar_actor(p_actor,p_sesion,ARRAY['admin']);
 PERFORM 1 FROM producto WHERE id=p_producto FOR UPDATE; PERFORM exigir(FOUND,'Producto inexistente');
 PERFORM 1 FROM talla WHERE id=p_talla AND (activo OR NOT p_activo) FOR SHARE; PERFORM exigir(FOUND,'Talla no elegible');
 IF p_id IS NULL THEN
  PERFORM exigir(p_stock_inicial>=0,'Stock inicial invalido'); INSERT INTO variante(producto_id,talla_id,sku,activo) VALUES(p_producto,p_talla,generar_sku(),p_activo) RETURNING id INTO nid;
  IF p_stock_inicial>0 THEN PERFORM mover(nid,p_actor,NULL,'INICIAL',p_stock_inicial,'Alta de variante'); END IF;
 ELSE
  SELECT * INTO STRICT v FROM variante WHERE id=p_id FOR UPDATE; PERFORM exigir(v.producto_id=p_producto AND v.talla_id=p_talla AND p_stock_inicial=0,'Identidad o stock inmutable');
  UPDATE variante SET activo=p_activo,fecha_actualizacion=clock_timestamp() WHERE id=p_id; nid:=p_id;
 END IF; RETURN nid;
END; $$;


ALTER FUNCTION tincol.api_variante(p_actor integer, p_sesion uuid, p_id integer, p_producto integer, p_talla integer, p_activo boolean, p_stock_inicial integer) OWNER TO tincol_owner;

--
-- Name: api_verificar_incidencia(integer, uuid, integer, numeric, text, timestamp with time zone, text); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.api_verificar_incidencia(p_actor integer, p_sesion uuid, p_id integer, p_monto numeric, p_clave text, p_fecha_banco timestamp with time zone, p_evidencia text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
DECLARE i incidencia_pago;
BEGIN
 PERFORM validar_actor(p_actor,p_sesion,ARRAY['admin']); PERFORM 1 FROM pedido WHERE id=(SELECT pedido_id FROM incidencia_pago WHERE id=p_id) FOR UPDATE;
 PERFORM exigir(dinero_valido(p_monto) AND p_evidencia IS NOT NULL,'Verificacion invalida');
 IF p_monto>0 THEN PERFORM bloquear_banco(p_clave); ELSE PERFORM exigir(p_clave IS NULL,'Clave sin ingreso'); END IF;
 SELECT * INTO STRICT i FROM incidencia_pago WHERE id=p_id FOR UPDATE;
 PERFORM exigir(i.pago_id IS NULL AND i.estado<>'resuelta' AND i.fecha_verificacion IS NULL AND i.monto_a_devolver IS NULL,'Incidencia no elegible');
 UPDATE incidencia_pago SET monto_recibido=p_monto,clave_transferencia=p_clave,fecha_transaccion=p_fecha_banco,fecha_verificacion=clock_timestamp(),evidencia_url=p_evidencia WHERE id=i.id;
END; $$;


ALTER FUNCTION tincol.api_verificar_incidencia(p_actor integer, p_sesion uuid, p_id integer, p_monto numeric, p_clave text, p_fecha_banco timestamp with time zone, p_evidencia text) OWNER TO tincol_owner;

--
-- Name: api_verificar_pago(integer, uuid, integer, numeric, text, timestamp with time zone, text); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.api_verificar_pago(p_actor integer, p_sesion uuid, p_pago integer, p_recibido numeric, p_clave text, p_fecha_banco timestamp with time zone, p_motivo text DEFAULT NULL::text) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
DECLARE u usuario; o pedido; a pago; iid integer; exceso numeric; ahora timestamptz;
BEGIN
 u:=validar_actor(p_actor,p_sesion,ARRAY['admin','vendedor']); SELECT * INTO STRICT o FROM pedido WHERE id=(SELECT pedido_id FROM pago WHERE id=p_pago) FOR UPDATE;
 SELECT * INTO STRICT a FROM pago WHERE id=p_pago;
 PERFORM 1 FROM metodo_pago WHERE id=a.metodo_pago_id FOR SHARE;
 PERFORM exigir(dinero_valido(p_recibido),'Importe invalido');
 IF p_recibido>0 THEN PERFORM bloquear_banco(p_clave); ELSE PERFORM exigir(p_clave IS NULL,'Clave sin ingreso'); END IF;
 SELECT * INTO STRICT a FROM pago WHERE id=p_pago FOR UPDATE;
 IF a.estado IN ('aprobado','rechazado') THEN PERFORM exigir(a.monto_verificado IS NOT DISTINCT FROM p_recibido AND a.clave_transferencia IS NOT DISTINCT FROM p_clave,'Intento cerrado'); RETURN a.id; END IF;
 PERFORM exigir(a.estado='en_revision' AND o.estado='pendiente','Pago no elegible'); ahora:=clock_timestamp();
 IF p_recibido<a.monto_esperado THEN
  PERFORM exigir(p_motivo IS NOT NULL,'Motivo obligatorio');
  UPDATE pago SET estado='rechazado',monto_verificado=p_recibido,clave_transferencia=p_clave,fecha_transaccion=p_fecha_banco,fecha_verificacion=ahora,fecha_revision=ahora,usuario_verificador_id=p_actor,motivo_rechazo=p_motivo WHERE id=a.id;
  IF p_recibido>0 THEN
   INSERT INTO incidencia_pago(pedido_id,pago_id,metodo_pago_id,usuario_registro_id,tipo,estado,monto_recibido,descripcion,fecha_transaccion,fecha_verificacion) VALUES(o.id,a.id,a.metodo_pago_id,p_actor,'PAGO_INSUFICIENTE','pendiente',p_recibido,p_motivo,p_fecha_banco,ahora) RETURNING id INTO iid;
   -- Obligación automática íntegra por regla comercial; solo admin ejecuta y resuelve.
   UPDATE incidencia_pago SET monto_a_devolver=p_recibido,estado='en_resolucion' WHERE id=iid; PERFORM crear_obligacion(NULL,iid,p_recibido,p_actor,p_motivo);
  END IF;
  PERFORM registrar_evento(o.id,'PAGO_RECHAZADO','pago:'||a.id||':rechazado',jsonb_build_object('pago_id',a.id));
 ELSE
  exceso:=p_recibido-a.monto_esperado;
  PERFORM exigir(exceso=0 OR u.rol='admin','Excedente requiere administrador');
  UPDATE pago SET estado='aprobado',monto_verificado=p_recibido,monto_aplicado=monto_esperado,clave_transferencia=p_clave,fecha_transaccion=p_fecha_banco,fecha_verificacion=ahora,fecha_revision=ahora,usuario_verificador_id=p_actor WHERE id=a.id;
  IF exceso>0 THEN
   INSERT INTO incidencia_pago(pedido_id,pago_id,metodo_pago_id,usuario_registro_id,tipo,estado,monto_recibido,monto_a_devolver,descripcion,fecha_transaccion,fecha_verificacion) VALUES(o.id,a.id,a.metodo_pago_id,p_actor,'PAGO_EXCEDENTE','en_resolucion',p_recibido,exceso,'Excedente verificado',p_fecha_banco,ahora) RETURNING id INTO iid;
   PERFORM crear_obligacion(NULL,iid,exceso,p_actor,'Excedente verificado');
  END IF;
  PERFORM cambio_pedido(o.id,p_actor,'pagado'); PERFORM registrar_evento(o.id,'PAGO_APROBADO','pago:'||a.id||':aprobado',jsonb_build_object('pago_id',a.id));
 END IF; RETURN a.id;
END; $$;


ALTER FUNCTION tincol.api_verificar_pago(p_actor integer, p_sesion uuid, p_pago integer, p_recibido numeric, p_clave text, p_fecha_banco timestamp with time zone, p_motivo text) OWNER TO tincol_owner;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: usuario; Type: TABLE; Schema: tincol; Owner: tincol_owner
--

CREATE TABLE tincol.usuario (
    id integer NOT NULL,
    nombre character varying(100) NOT NULL,
    email character varying(254) NOT NULL,
    password_hash character varying(255) NOT NULL,
    rol character varying(20) DEFAULT 'cliente'::character varying NOT NULL,
    activo boolean DEFAULT true NOT NULL,
    fecha_registro timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    fecha_actualizacion timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    fecha_verificacion_email timestamp with time zone,
    intentos_fallidos smallint DEFAULT 0 NOT NULL,
    bloqueado_hasta timestamp with time zone,
    CONSTRAINT ck_usuario_01 CHECK ((id > 0)),
    CONSTRAINT ck_usuario_02 CHECK (((nombre IS NULL) OR ((nombre)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_usuario_03 CHECK (((email IS NULL) OR ((email)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_usuario_04 CHECK (((password_hash IS NULL) OR ((password_hash)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_usuario_05 CHECK (((rol IS NULL) OR ((rol)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_usuario_06 CHECK (isfinite(fecha_registro)),
    CONSTRAINT ck_usuario_07 CHECK (isfinite(fecha_actualizacion)),
    CONSTRAINT ck_usuario_08 CHECK (isfinite(fecha_verificacion_email)),
    CONSTRAINT ck_usuario_09 CHECK ((fecha_actualizacion >= fecha_registro)),
    CONSTRAINT ck_usuario_10 CHECK (((rol)::text = ANY (ARRAY[('admin'::character varying)::text, ('vendedor'::character varying)::text, ('cliente'::character varying)::text]))),
    CONSTRAINT ck_usuario_11 CHECK (((email IS NULL) OR (((email)::text = lower((btrim((email)::text) COLLATE "C"))) AND (octet_length((email)::text) <= 254) AND ((email)::text ~ '^[^@[:space:]]+@[^@[:space:]]+$'::text) AND ((email)::text !~ '[[:space:]]'::text)))),
    CONSTRAINT ck_usuario_12 CHECK ((((password_hash)::text ~~ '$argon2id$%'::text) AND (fecha_verificacion_email >= fecha_registro))),
    CONSTRAINT ck_usuario_bloqueo_login CHECK ((((intentos_fallidos < 3) AND (bloqueado_hasta IS NULL)) OR ((intentos_fallidos = 3) AND (bloqueado_hasta IS NOT NULL) AND isfinite(bloqueado_hasta)))),
    CONSTRAINT ck_usuario_email_ascii CHECK ((((email)::text COLLATE "C") ~ '^[!-~]+$'::text)),
    CONSTRAINT ck_usuario_intentos_login CHECK (((intentos_fallidos >= 0) AND (intentos_fallidos <= 3)))
);


ALTER TABLE tincol.usuario OWNER TO tincol_owner;

--
-- Name: COLUMN usuario.intentos_fallidos; Type: COMMENT; Schema: tincol; Owner: tincol_owner
--

COMMENT ON COLUMN tincol.usuario.intentos_fallidos IS 'Cantidad de intentos consecutivos fallidos de autenticacion';


--
-- Name: COLUMN usuario.bloqueado_hasta; Type: COMMENT; Schema: tincol; Owner: tincol_owner
--

COMMENT ON COLUMN tincol.usuario.bloqueado_hasta IS 'Fecha y hora de finalizacion del bloqueo temporal';


--
-- Name: auth_buscar_cuenta(text); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.auth_buscar_cuenta(p_email text) RETURNS tincol.usuario
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
 SELECT u.* FROM usuario u WHERE email=p_email
$$;


ALTER FUNCTION tincol.auth_buscar_cuenta(p_email text) OWNER TO tincol_owner;

--
-- Name: auth_cambiar_password(integer, uuid, text, text); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.auth_cambiar_password(p_actor integer, p_sesion uuid, p_hash_previo text, p_hash_nuevo text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
DECLARE u usuario;
BEGIN
 u:=validar_actor(p_actor,p_sesion,ARRAY['admin','vendedor','cliente']); PERFORM exigir(u.password_hash=p_hash_previo,'Reautenticacion invalida');
 UPDATE usuario SET password_hash=p_hash_nuevo,fecha_actualizacion=clock_timestamp() WHERE id=u.id; PERFORM revocar_accesos(u.id,'CAMBIO_PASSWORD');
END; $$;


ALTER FUNCTION tincol.auth_cambiar_password(p_actor integer, p_sesion uuid, p_hash_previo text, p_hash_nuevo text) OWNER TO tincol_owner;

--
-- Name: auth_cerrar_sesion(integer, uuid); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.auth_cerrar_sesion(p_actor integer, p_sesion uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
BEGIN
 PERFORM 1 FROM usuario WHERE id=p_actor FOR UPDATE; UPDATE sesion_usuario SET fecha_revocacion=clock_timestamp(),motivo_revocacion='LOGOUT' WHERE id=p_sesion AND usuario_id=p_actor AND fecha_revocacion IS NULL;
END; $$;


ALTER FUNCTION tincol.auth_cerrar_sesion(p_actor integer, p_sesion uuid) OWNER TO tincol_owner;

--
-- Name: auth_cerrar_sesion_auditada(integer, uuid, inet, text, text); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.auth_cerrar_sesion_auditada(p_actor integer, p_sesion uuid, p_ip inet, p_navegador text, p_user_agent text) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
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
$$;


ALTER FUNCTION tincol.auth_cerrar_sesion_auditada(p_actor integer, p_sesion uuid, p_ip inet, p_navegador text, p_user_agent text) OWNER TO tincol_owner;

--
-- Name: auth_consumir_token(uuid, text, text, text); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.auth_consumir_token(p_token uuid, p_hash text, p_tipo text, p_nuevo_password_hash text DEFAULT NULL::text) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
DECLARE t token_usuario; u usuario; ahora timestamptz; anterior text;
BEGIN
 SELECT * INTO STRICT u FROM usuario WHERE id=(SELECT usuario_id FROM token_usuario WHERE id=p_token) FOR UPDATE;
 SELECT * INTO STRICT t FROM token_usuario WHERE id=p_token FOR UPDATE; ahora:=clock_timestamp();
 PERFORM exigir(u.activo AND t.tipo=p_tipo AND t.token_hash=p_hash AND t.fecha_utilizacion IS NULL AND t.fecha_revocacion IS NULL AND t.fecha_expiracion>ahora,'Token invalido');
 PERFORM exigir(EXISTS(SELECT 1 FROM notificacion n WHERE n.token_usuario_id=t.id AND n.tipo=t.tipo AND n.destinatario=CASE WHEN t.tipo='CAMBIO_EMAIL' THEN t.nuevo_email ELSE u.email END),'Origen del token incompatible');
 UPDATE token_usuario SET fecha_utilizacion=ahora WHERE id=t.id;
 IF t.tipo='VERIFICACION_EMAIL' THEN
  PERFORM exigir(u.fecha_verificacion_email IS NULL AND p_nuevo_password_hash IS NOT NULL AND p_nuevo_password_hash<>u.password_hash,'Establecer nueva credencial del titular');
  UPDATE usuario SET password_hash=p_nuevo_password_hash,fecha_verificacion_email=ahora,fecha_actualizacion=ahora WHERE id=u.id;
 ELSIF t.tipo='RECUPERACION_PASSWORD' THEN
  PERFORM exigir(u.fecha_verificacion_email IS NOT NULL AND p_nuevo_password_hash IS NOT NULL,'Recuperacion invalida');
  UPDATE usuario SET password_hash=p_nuevo_password_hash,intentos_fallidos=0,bloqueado_hasta=NULL,fecha_actualizacion=ahora WHERE id=u.id;
 ELSE
  PERFORM exigir(p_nuevo_password_hash IS NULL AND t.nuevo_email<>u.email,'Cambio invalido'); anterior:=u.email;
  UPDATE usuario SET email=t.nuevo_email,fecha_verificacion_email=ahora,fecha_actualizacion=ahora WHERE id=u.id;
  INSERT INTO notificacion(usuario_id,token_usuario_id,tipo,clave_idempotencia,destinatario,datos,fecha_creacion,fecha_disponible,fecha_expiracion,fecha_actualizacion)
  VALUES(u.id,t.id,'EMAIL_CAMBIADO_AVISO','token:'||t.id||':email_cambiado',anterior,jsonb_build_object('version',1),ahora,ahora,ahora+interval '24 hours',ahora);
  UPDATE notificacion SET estado='cancelada',ultimo_error='DESTINATARIO_CAMBIADO',fecha_actualizacion=ahora WHERE usuario_id=u.id AND pedido_id IS NOT NULL AND estado='pendiente' AND destinatario<>t.nuevo_email;
 END IF;
 PERFORM revocar_accesos(u.id,'TOKEN_CONSUMIDO',t.id); RETURN u.id;
END; $$;


ALTER FUNCTION tincol.auth_consumir_token(p_token uuid, p_hash text, p_tipo text, p_nuevo_password_hash text) OWNER TO tincol_owner;

--
-- Name: auth_contexto(integer, uuid); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.auth_contexto(p_usuario integer, p_sesion uuid) RETURNS jsonb
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
 SELECT jsonb_build_object('usuario_id',u.id,'rol',u.rol,'verificado',u.fecha_verificacion_email IS NOT NULL,'fecha_expiracion',s.fecha_expiracion) FROM usuario u JOIN sesion_usuario s ON s.usuario_id=u.id WHERE u.id=p_usuario AND s.id=p_sesion AND u.activo AND s.fecha_revocacion IS NULL AND s.fecha_expiracion>clock_timestamp()
$$;


ALTER FUNCTION tincol.auth_contexto(p_usuario integer, p_sesion uuid) OWNER TO tincol_owner;

--
-- Name: auth_crear_sesion(integer, text, text); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.auth_crear_sesion(p_usuario integer, p_hash_previo text, p_refresh_hash text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
DECLARE u usuario; sid uuid; ahora timestamptz;
BEGIN
 SELECT * INTO STRICT u FROM usuario WHERE id=p_usuario FOR UPDATE; PERFORM exigir(u.activo AND u.password_hash=p_hash_previo,'Credenciales cambiaron o cuenta invalida'); ahora:=clock_timestamp();
 INSERT INTO sesion_usuario(usuario_id,refresh_token_hash,fecha_creacion,fecha_expiracion,ultima_actividad) VALUES(u.id,p_refresh_hash,ahora,ahora+interval '168 hours',ahora) RETURNING id INTO sid; RETURN sid;
END; $$;


ALTER FUNCTION tincol.auth_crear_sesion(p_usuario integer, p_hash_previo text, p_refresh_hash text) OWNER TO tincol_owner;

--
-- Name: auth_emitir_token(integer, uuid, uuid, text, text, bytea, text, uuid, text); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.auth_emitir_token(p_usuario integer, p_token uuid, p_notificacion uuid, p_tipo text, p_token_hash text, p_cifrado bytea, p_nuevo_email text DEFAULT NULL::text, p_sesion uuid DEFAULT NULL::uuid, p_hash_previo text DEFAULT NULL::text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
DECLARE u usuario; t token_usuario; ahora timestamptz; vence timestamptz; dest text; sufijo text;
BEGIN
 SELECT * INTO STRICT u FROM usuario WHERE id=p_usuario FOR UPDATE; PERFORM exigir(u.activo AND p_tipo IN ('RECUPERACION_PASSWORD','CAMBIO_EMAIL','VERIFICACION_EMAIL'),'Cuenta o proposito invalido');
 IF p_tipo='CAMBIO_EMAIL' THEN
  PERFORM validar_actor(p_usuario,p_sesion,ARRAY['admin','vendedor','cliente']); PERFORM exigir(u.password_hash=p_hash_previo AND p_nuevo_email<>u.email AND u.fecha_verificacion_email IS NOT NULL,'Reautenticacion o correo invalido');
 ELSE PERFORM exigir(p_nuevo_email IS NULL,'Correo nuevo no permitido'); END IF;
 IF p_tipo='RECUPERACION_PASSWORD' THEN PERFORM exigir(u.fecha_verificacion_email IS NOT NULL,'Usar reclamacion de cuenta no verificada'); END IF;
 IF p_tipo='VERIFICACION_EMAIL' THEN PERFORM exigir(u.fecha_verificacion_email IS NULL,'Correo ya verificado'); END IF;
 SELECT * INTO t FROM token_usuario WHERE id=p_token;
 IF FOUND THEN PERFORM exigir(t.usuario_id=u.id AND t.tipo=p_tipo AND t.token_hash=p_token_hash AND t.nuevo_email IS NOT DISTINCT FROM p_nuevo_email AND EXISTS(SELECT 1 FROM notificacion WHERE id=p_notificacion AND token_usuario_id=t.id AND tipo=p_tipo),'Identidad incompatible'); RETURN t.id; END IF;
 ahora:=clock_timestamp(); vence:=ahora+CASE WHEN p_tipo='RECUPERACION_PASSWORD' THEN interval '15 minutes' ELSE interval '30 minutes' END;
 UPDATE token_usuario SET fecha_revocacion=ahora WHERE usuario_id=u.id AND tipo=p_tipo AND fecha_utilizacion IS NULL AND fecha_revocacion IS NULL;
 UPDATE notificacion n SET estado='cancelada',contenido_secreto_cifrado=NULL,ultimo_error='TOKEN_SUSTITUIDO',fecha_actualizacion=ahora WHERE usuario_id=u.id AND n.estado='pendiente' AND n.tipo=p_tipo AND EXISTS(SELECT 1 FROM token_usuario x WHERE x.id=n.token_usuario_id AND x.fecha_revocacion IS NOT NULL);
 INSERT INTO token_usuario(id,usuario_id,tipo,token_hash,nuevo_email,fecha_creacion,fecha_expiracion) VALUES(p_token,u.id,p_tipo,p_token_hash,p_nuevo_email,ahora,vence);
 dest:=CASE WHEN p_tipo='CAMBIO_EMAIL' THEN p_nuevo_email ELSE u.email END; sufijo:=CASE p_tipo WHEN 'CAMBIO_EMAIL' THEN 'cambio_email' WHEN 'RECUPERACION_PASSWORD' THEN 'recuperacion' ELSE 'verificacion' END;
 INSERT INTO notificacion(id,usuario_id,token_usuario_id,tipo,clave_idempotencia,destinatario,datos,contenido_secreto_cifrado,fecha_creacion,fecha_disponible,fecha_expiracion,fecha_actualizacion)
 VALUES(p_notificacion,u.id,p_token,p_tipo,'token:'||p_token||':'||sufijo,dest,jsonb_build_object('version',1),p_cifrado,ahora,ahora,vence,ahora); RETURN p_token;
END; $$;


ALTER FUNCTION tincol.auth_emitir_token(p_usuario integer, p_token uuid, p_notificacion uuid, p_tipo text, p_token_hash text, p_cifrado bytea, p_nuevo_email text, p_sesion uuid, p_hash_previo text) OWNER TO tincol_owner;

--
-- Name: auth_listar_accesos(integer, uuid, integer, text, timestamp with time zone, timestamp with time zone, integer, integer); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.auth_listar_accesos(p_actor integer, p_sesion uuid, p_usuario integer DEFAULT NULL::integer, p_evento text DEFAULT NULL::text, p_desde timestamp with time zone DEFAULT NULL::timestamp with time zone, p_hasta timestamp with time zone DEFAULT NULL::timestamp with time zone, p_pagina integer DEFAULT 1, p_limite integer DEFAULT 20) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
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
$$;


ALTER FUNCTION tincol.auth_listar_accesos(p_actor integer, p_sesion uuid, p_usuario integer, p_evento text, p_desde timestamp with time zone, p_hasta timestamp with time zone, p_pagina integer, p_limite integer) OWNER TO tincol_owner;

--
-- Name: auth_preparar_login(text); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.auth_preparar_login(p_email text) RETURNS tincol.usuario
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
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


ALTER FUNCTION tincol.auth_preparar_login(p_email text) OWNER TO tincol_owner;

--
-- Name: auth_registrar_cliente(text, text, text); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.auth_registrar_cliente(p_nombre text, p_email text, p_hash text) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
DECLARE uid integer;
BEGIN
 -- Debe completarse auth_emitir_token en la misma transacción para superar el trigger diferido.
 INSERT INTO usuario(nombre,email,password_hash,rol) VALUES(p_nombre,p_email,p_hash,'cliente') RETURNING id INTO uid; RETURN uid;
END; $$;


ALTER FUNCTION tincol.auth_registrar_cliente(p_nombre text, p_email text, p_hash text) OWNER TO tincol_owner;

--
-- Name: auth_registrar_fallo_login(integer); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.auth_registrar_fallo_login(p_usuario integer) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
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


ALTER FUNCTION tincol.auth_registrar_fallo_login(p_usuario integer) OWNER TO tincol_owner;

--
-- Name: auth_registrar_ingreso(integer, uuid, inet, text, text); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.auth_registrar_ingreso(p_usuario integer, p_sesion uuid, p_ip inet, p_navegador text, p_user_agent text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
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
$$;


ALTER FUNCTION tincol.auth_registrar_ingreso(p_usuario integer, p_sesion uuid, p_ip inet, p_navegador text, p_user_agent text) OWNER TO tincol_owner;

--
-- Name: auth_reiniciar_intentos_login(integer); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.auth_reiniciar_intentos_login(p_usuario integer) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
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


ALTER FUNCTION tincol.auth_reiniciar_intentos_login(p_usuario integer) OWNER TO tincol_owner;

--
-- Name: auth_rotar_sesion(integer, uuid, text, text); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.auth_rotar_sesion(p_usuario integer, p_sesion uuid, p_hash_actual text, p_hash_nuevo text) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
DECLARE u usuario; s sesion_usuario; ahora timestamptz;
BEGIN
 -- CAS atómico: no revoca por un sid/hash no autenticado. No habilitar hasta protocolo de fase 5.
 SELECT * INTO u FROM usuario WHERE id=p_usuario FOR UPDATE; IF NOT FOUND OR NOT u.activo THEN RETURN false; END IF;
 SELECT * INTO s FROM sesion_usuario WHERE id=p_sesion AND usuario_id=p_usuario FOR UPDATE;
 ahora:=clock_timestamp(); IF NOT FOUND OR s.fecha_revocacion IS NOT NULL OR s.fecha_expiracion<=ahora OR s.refresh_token_hash IS DISTINCT FROM p_hash_actual THEN RETURN false; END IF;
 PERFORM exigir(p_hash_nuevo IS NOT NULL AND p_hash_nuevo<>p_hash_actual,'Hash nuevo invalido');
 UPDATE sesion_usuario SET refresh_token_hash=p_hash_nuevo,ultima_actividad=ahora WHERE id=s.id; RETURN true;
END; $$;


ALTER FUNCTION tincol.auth_rotar_sesion(p_usuario integer, p_sesion uuid, p_hash_actual text, p_hash_nuevo text) OWNER TO tincol_owner;

--
-- Name: bloquear_banco(text, boolean); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.bloquear_banco(p_clave text, p_salida boolean DEFAULT false) RETURNS void
    LANGUAGE plpgsql
    AS $$
BEGIN
 PERFORM exigir(current_setting('transaction_isolation')='read committed','Identidad bancaria requiere READ COMMITTED');
 PERFORM exigir(clave_bancaria_valida(p_clave),'Identidad bancaria invalida');
 PERFORM pg_advisory_xact_lock(hashtextextended((CASE WHEN p_salida THEN 'tincol:salida:' ELSE 'tincol:ingreso:' END)||p_clave,0));
END; $$;


ALTER FUNCTION tincol.bloquear_banco(p_clave text, p_salida boolean) OWNER TO tincol_owner;

--
-- Name: cambio_pedido(integer, integer, text, text); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.cambio_pedido(p_id integer, p_actor integer, p_estado text, p_motivo text DEFAULT NULL::text) RETURNS void
    LANGUAGE plpgsql
    AS $$
DECLARE o pedido;
BEGIN
 SELECT * INTO STRICT o FROM pedido WHERE id=p_id FOR UPDATE;
 UPDATE pedido SET estado=p_estado,fecha_actualizacion=clock_timestamp() WHERE id=p_id;
 INSERT INTO historial_pedido(pedido_id,usuario_id,estado_anterior,estado_nuevo,motivo,fecha) VALUES(p_id,p_actor,o.estado,p_estado,p_motivo,clock_timestamp());
END; $$;


ALTER FUNCTION tincol.cambio_pedido(p_id integer, p_actor integer, p_estado text, p_motivo text) OWNER TO tincol_owner;

--
-- Name: clave_bancaria_valida(text); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.clave_bancaria_valida(p_clave text) RETURNS boolean
    LANGUAGE plpgsql IMMUTABLE
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
DECLARE j jsonb;
BEGIN
 IF p_clave IS NULL THEN RETURN false; END IF;
 j:=p_clave::jsonb;
 IF jsonb_typeof(j)<>'array' OR jsonb_array_length(j)<>5 OR j->>0<>'v1' THEN RETURN false; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(j) x WHERE jsonb_typeof(x)<>'string') THEN RETURN false; END IF;
 RETURN p_clave=identidad_bancaria(j->>1,j->>2,j->>3,j->>4);
EXCEPTION WHEN data_exception OR raise_exception THEN RETURN false;
END; $$;


ALTER FUNCTION tincol.clave_bancaria_valida(p_clave text) OWNER TO tincol_owner;

--
-- Name: clave_de_reembolso(integer); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.clave_de_reembolso(p_id integer) RETURNS text
    LANGUAGE sql STABLE
    AS $$
 SELECT coalesce(p.clave_transferencia,pi.clave_transferencia,i.clave_transferencia) FROM reembolso r LEFT JOIN pago p ON p.id=r.pago_id LEFT JOIN incidencia_pago i ON i.id=r.incidencia_pago_id LEFT JOIN pago pi ON pi.id=i.pago_id WHERE r.id=p_id
$$;


ALTER FUNCTION tincol.clave_de_reembolso(p_id integer) OWNER TO tincol_owner;

--
-- Name: crear_obligacion(integer, integer, numeric, integer, text); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.crear_obligacion(p_pago integer, p_incidencia integer, p_monto numeric, p_actor integer, p_motivo text) RETURNS integer
    LANGUAGE plpgsql
    AS $$
DECLARE rid integer;
BEGIN
 PERFORM exigir(dinero_valido(p_monto) AND p_monto>0,'Obligacion invalida');
 INSERT INTO reembolso(pago_id,incidencia_pago_id,monto,motivo,usuario_registro_id) VALUES(p_pago,p_incidencia,p_monto,p_motivo,p_actor) RETURNING id INTO rid; RETURN rid;
END; $$;


ALTER FUNCTION tincol.crear_obligacion(p_pago integer, p_incidencia integer, p_monto numeric, p_actor integer, p_motivo text) OWNER TO tincol_owner;

--
-- Name: dinero_valido(numeric); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.dinero_valido(p numeric) RETURNS boolean
    LANGUAGE sql IMMUTABLE
    AS $$
 SELECT p IS NOT NULL AND p>=0 AND p<=9999999999.99 AND scale(p)<=2 AND p NOT IN ('NaN'::numeric,'Infinity'::numeric,'-Infinity'::numeric)
$$;


ALTER FUNCTION tincol.dinero_valido(p numeric) OWNER TO tincol_owner;

--
-- Name: exigir(boolean, text); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.exigir(p_ok boolean, p_msg text) RETURNS void
    LANGUAGE plpgsql
    AS $$
BEGIN IF p_ok IS DISTINCT FROM true THEN RAISE EXCEPTION '%',p_msg USING ERRCODE='23514'; END IF; END; $$;


ALTER FUNCTION tincol.exigir(p_ok boolean, p_msg text) OWNER TO tincol_owner;

--
-- Name: generar_codigo(timestamp with time zone); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.generar_codigo(p_fecha timestamp with time zone) RETURNS text
    LANGUAGE plpgsql
    AS $$
DECLARE n text;
BEGIN n:=nextval('tincol.pedido_codigo_seq')::text; RETURN 'TIN-'||to_char(p_fecha AT TIME ZONE 'America/La_Paz','YYYY')||'-'||lpad(n,greatest(6,length(n)),'0'); END; $$;


ALTER FUNCTION tincol.generar_codigo(p_fecha timestamp with time zone) OWNER TO tincol_owner;

--
-- Name: generar_sku(); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.generar_sku() RETURNS text
    LANGUAGE plpgsql
    AS $$
DECLARE n text;
BEGIN n:=nextval('tincol.sku_seq')::text; RETURN 'TIN-'||lpad(n,greatest(6,length(n)),'0'); END; $$;


ALTER FUNCTION tincol.generar_sku() OWNER TO tincol_owner;

--
-- Name: identidad_bancaria(text, text, text, text); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.identidad_bancaria(p_banco text, p_cuenta text, p_ambito text, p_operacion text) RETURNS text
    LANGUAGE plpgsql IMMUTABLE
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $_$
DECLARE k text;
BEGIN
 IF p_banco IS NULL OR p_banco !~ '^[A-Z0-9][A-Z0-9._-]{0,39}$' OR p_cuenta IS NULL OR p_ambito IS NULL OR p_operacion IS NULL OR p_cuenta !~ '[^[:space:]]' OR p_ambito !~ '[^[:space:]]' OR p_operacion !~ '[^[:space:]]' OR p_cuenta ~ '^[[:space:]]|[[:space:]]$' OR p_ambito ~ '^[[:space:]]|[[:space:]]$' OR p_operacion ~ '^[[:space:]]|[[:space:]]$' THEN RAISE EXCEPTION 'Componentes bancarios invalidos'; END IF;
 k:=jsonb_build_array('v1',p_banco,normalize(p_cuenta,NFC),normalize(p_ambito,NFC),normalize(p_operacion,NFC))::text;
 IF char_length(k)>255 THEN RAISE EXCEPTION 'Identidad bancaria excede longitud; no truncar'; END IF; RETURN k;
END; $_$;


ALTER FUNCTION tincol.identidad_bancaria(p_banco text, p_cuenta text, p_ambito text, p_operacion text) OWNER TO tincol_owner;

--
-- Name: instalar_primer_admin(text, text, text); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.instalar_primer_admin(p_nombre text, p_email text, p_hash text) RETURNS integer
    LANGUAGE plpgsql
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
DECLARE uid integer;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended('tincol:admin',0));
 PERFORM exigir(NOT EXISTS(SELECT 1 FROM usuario WHERE rol='admin'),'Administrador ya inicializado');
 INSERT INTO usuario(nombre,email,password_hash,rol) VALUES(p_nombre,p_email,p_hash,'admin') RETURNING id INTO uid; RETURN uid;
END; $$;


ALTER FUNCTION tincol.instalar_primer_admin(p_nombre text, p_email text, p_hash text) OWNER TO tincol_owner;

--
-- Name: mover(integer, integer, integer, text, integer, text, uuid); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.mover(p_variante integer, p_actor integer, p_pedido integer, p_tipo text, p_cantidad integer, p_motivo text, p_recuperacion uuid DEFAULT NULL::uuid) RETURNS bigint
    LANGUAGE plpgsql
    AS $$
DECLARE v variante; saldo bigint; mid bigint;
BEGIN
 SELECT * INTO STRICT v FROM variante WHERE id=p_variante FOR UPDATE;
 saldo:=v.stock::bigint+p_cantidad::bigint;
 PERFORM exigir(saldo BETWEEN 0 AND 2147483647 AND p_cantidad<>0,'Stock insuficiente o desbordamiento');
 INSERT INTO movimiento_inventario(variante_id,usuario_id,pedido_id,tipo,cantidad,stock_anterior,stock_posterior,motivo,recuperacion_id)
 VALUES(v.id,p_actor,p_pedido,p_tipo,p_cantidad,v.stock,saldo::integer,p_motivo,p_recuperacion) RETURNING id INTO mid;
 RETURN mid;
END; $$;


ALTER FUNCTION tincol.mover(p_variante integer, p_actor integer, p_pedido integer, p_tipo text, p_cantidad integer, p_motivo text, p_recuperacion uuid) OWNER TO tincol_owner;

--
-- Name: obtener_raiz_pedido(text, jsonb); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.obtener_raiz_pedido(p_tabla text, p_datos jsonb) RETURNS integer
    LANGUAGE plpgsql STABLE
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
DECLARE oid integer;
BEGIN
 CASE p_tabla
 WHEN 'pedido' THEN oid:=(p_datos->>'id')::integer;
 WHEN 'reembolso' THEN
  IF p_datos->>'pago_id' IS NOT NULL THEN SELECT pedido_id INTO oid FROM pago WHERE id=(p_datos->>'pago_id')::integer;
  ELSE SELECT pedido_id INTO oid FROM incidencia_pago WHERE id=(p_datos->>'incidencia_pago_id')::integer; END IF;
 WHEN 'intento_reembolso' THEN oid:=pedido_de_reembolso((p_datos->>'reembolso_id')::integer);
 WHEN 'recuperacion_mercancia' THEN SELECT pedido_id INTO oid FROM detalle_pedido WHERE id=(p_datos->>'detalle_pedido_id')::integer;
 WHEN 'incidencia_envio' THEN SELECT pedido_id INTO oid FROM envio WHERE id=(p_datos->>'envio_id')::integer;
 ELSE oid:=(p_datos->>'pedido_id')::integer;
 END CASE; RETURN oid;
END; $$;


ALTER FUNCTION tincol.obtener_raiz_pedido(p_tabla text, p_datos jsonb) OWNER TO tincol_owner;

--
-- Name: pedido_de_reembolso(integer); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.pedido_de_reembolso(p_id integer) RETURNS integer
    LANGUAGE sql STABLE
    AS $$
 SELECT coalesce(p.pedido_id,i.pedido_id) FROM reembolso r LEFT JOIN pago p ON p.id=r.pago_id LEFT JOIN incidencia_pago i ON i.id=r.incidencia_pago_id WHERE r.id=p_id
$$;


ALTER FUNCTION tincol.pedido_de_reembolso(p_id integer) OWNER TO tincol_owner;

--
-- Name: registrar_evento(integer, text, text, jsonb); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.registrar_evento(p_pedido integer, p_tipo text, p_clave text, p_datos jsonb) RETURNS void
    LANGUAGE plpgsql
    AS $$
DECLARE o pedido; e text;
BEGIN
 SELECT * INTO STRICT o FROM pedido WHERE id=p_pedido;
 SELECT email INTO STRICT e FROM usuario WHERE id=o.usuario_id;
 INSERT INTO notificacion(usuario_id,pedido_id,tipo,clave_idempotencia,destinatario,datos,fecha_disponible)
 VALUES(o.usuario_id,o.id,p_tipo,p_clave,e,jsonb_build_object('version',1,'codigo_pedido',o.codigo,'moneda','BOB','total',o.total::text)||coalesce(p_datos,'{}'::jsonb),CURRENT_TIMESTAMP);
END; $$;


ALTER FUNCTION tincol.registrar_evento(p_pedido integer, p_tipo text, p_clave text, p_datos jsonb) OWNER TO tincol_owner;

--
-- Name: revocar_accesos(integer, text, uuid); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.revocar_accesos(p_usuario integer, p_motivo text, p_token_conservar uuid DEFAULT NULL::uuid) RETURNS void
    LANGUAGE plpgsql
    AS $$
BEGIN
 UPDATE sesion_usuario SET fecha_revocacion=clock_timestamp(),motivo_revocacion=p_motivo WHERE usuario_id=p_usuario AND fecha_revocacion IS NULL;
 UPDATE token_usuario SET fecha_revocacion=clock_timestamp() WHERE usuario_id=p_usuario AND fecha_utilizacion IS NULL AND fecha_revocacion IS NULL AND id IS DISTINCT FROM p_token_conservar;
 UPDATE notificacion n SET estado='cancelada',contenido_secreto_cifrado=NULL,ultimo_error='TOKEN_INVALIDADO',fecha_actualizacion=clock_timestamp()
 WHERE n.usuario_id=p_usuario AND n.estado='pendiente' AND n.token_usuario_id IS NOT NULL AND n.tipo<>'EMAIL_CAMBIADO_AVISO' AND EXISTS(SELECT 1 FROM token_usuario t WHERE t.id=n.token_usuario_id AND (t.fecha_revocacion IS NOT NULL OR t.fecha_utilizacion IS NOT NULL));
END; $$;


ALTER FUNCTION tincol.revocar_accesos(p_usuario integer, p_motivo text, p_token_conservar uuid) OWNER TO tincol_owner;

--
-- Name: rol_registrado(integer, text[]); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.rol_registrado(p_actor integer, p_roles text[]) RETURNS boolean
    LANGUAGE sql STABLE
    AS $$
 SELECT EXISTS(SELECT 1 FROM usuario WHERE id=p_actor AND activo AND rol=ANY(p_roles))
$$;


ALTER FUNCTION tincol.rol_registrado(p_actor integer, p_roles text[]) OWNER TO tincol_owner;

--
-- Name: tg_actor_relaciones(); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.tg_actor_relaciones() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
DECLARE o pedido; a pago; t token_usuario; u usuario; previo jsonb:='{}'::jsonb; nuevo jsonb:=to_jsonb(NEW); rid integer; old_actor text;
BEGIN
 IF TG_OP='UPDATE' THEN previo:=to_jsonb(OLD); END IF;
 -- Verificar roles al registrar el hecho, nunca retroactivamente.
 IF TG_TABLE_NAME='historial_pedido' THEN
  SELECT * INTO STRICT o FROM pedido WHERE id=NEW.pedido_id;
  IF NEW.estado_nuevo='pendiente' THEN PERFORM exigir(NEW.usuario_id=o.usuario_id AND rol_registrado(NEW.usuario_id,ARRAY['cliente']),'Historial inicial incompatible');
  ELSIF NEW.estado_nuevo='cancelado' THEN PERFORM exigir(rol_registrado(NEW.usuario_id,ARRAY['admin']),'Cancelacion requiere admin');
  ELSE PERFORM exigir(rol_registrado(NEW.usuario_id,ARRAY['admin','vendedor']),'Transicion requiere staff'); END IF;
 ELSIF TG_TABLE_NAME='solicitud_cancelacion' THEN
  IF TG_OP='INSERT' THEN SELECT * INTO STRICT o FROM pedido WHERE id=NEW.pedido_id; PERFORM exigir(NEW.usuario_id=o.usuario_id AND o.estado IN ('pendiente','pagado','enviado') AND rol_registrado(NEW.usuario_id,ARRAY['cliente']),'Solicitud ajena o no elegible'); END IF;
  IF NEW.usuario_resolutor_id IS NOT NULL AND nuevo->'usuario_resolutor_id' IS DISTINCT FROM previo->'usuario_resolutor_id' THEN PERFORM exigir(rol_registrado(NEW.usuario_resolutor_id,ARRAY['admin']),'Resolucion requiere admin'); END IF;
 ELSIF TG_TABLE_NAME='pago' THEN
  SELECT * INTO STRICT o FROM pedido WHERE id=NEW.pedido_id; PERFORM exigir(NEW.monto_esperado=o.total,'Monto esperado incompatible');
  IF TG_OP='INSERT' THEN PERFORM exigir(o.estado='pendiente' AND EXISTS(SELECT 1 FROM metodo_pago WHERE id=NEW.metodo_pago_id AND activo),'Metodo o pedido no elegible'); END IF;
  IF NEW.usuario_verificador_id IS NOT NULL AND nuevo->'usuario_verificador_id' IS DISTINCT FROM previo->'usuario_verificador_id' THEN PERFORM exigir(rol_registrado(NEW.usuario_verificador_id,ARRAY['admin','vendedor']),'Verificador sin permiso'); END IF;
  IF NEW.estado='aprobado' AND NEW.monto_verificado>NEW.monto_esperado AND nuevo->'estado' IS DISTINCT FROM previo->'estado' THEN PERFORM exigir(rol_registrado(NEW.usuario_verificador_id,ARRAY['admin']),'Excedente requiere admin'); END IF;
 ELSIF TG_TABLE_NAME='incidencia_pago' THEN
  IF TG_OP='INSERT' THEN PERFORM exigir(rol_registrado(NEW.usuario_registro_id,ARRAY['admin','vendedor']),'Registro requiere staff'); END IF;
  IF NEW.pago_id IS NOT NULL THEN SELECT * INTO STRICT a FROM pago WHERE id=NEW.pago_id; PERFORM exigir(a.pedido_id=NEW.pedido_id AND a.metodo_pago_id=NEW.metodo_pago_id AND a.monto_verificado IS NOT NULL AND NEW.monto_recibido=a.monto_verificado,'Incidencia vinculada incompatible'); END IF;
  IF NEW.usuario_resolutor_id IS NOT NULL AND nuevo->'usuario_resolutor_id' IS DISTINCT FROM previo->'usuario_resolutor_id' THEN PERFORM exigir(rol_registrado(NEW.usuario_resolutor_id,ARRAY['admin']),'Resolucion financiera requiere admin'); END IF;
 ELSIF TG_TABLE_NAME='reembolso' THEN
  IF TG_OP='INSERT' THEN PERFORM exigir(rol_registrado(NEW.usuario_registro_id,ARRAY['admin','vendedor']),'Obligacion requiere staff'); END IF;
  IF NEW.usuario_confirmador_id IS NOT NULL AND nuevo->'usuario_confirmador_id' IS DISTINCT FROM previo->'usuario_confirmador_id' THEN PERFORM exigir(rol_registrado(NEW.usuario_confirmador_id,ARRAY['admin']),'Confirmacion requiere admin'); END IF;
 ELSIF TG_TABLE_NAME='intento_reembolso' THEN
  IF TG_OP='INSERT' THEN PERFORM exigir(rol_registrado(NEW.usuario_inicio_id,ARRAY['admin']),'Intento requiere admin'); END IF;
  IF NEW.usuario_resolutor_id IS NOT NULL AND nuevo->'usuario_resolutor_id' IS DISTINCT FROM previo->'usuario_resolutor_id' THEN PERFORM exigir(rol_registrado(NEW.usuario_resolutor_id,ARRAY['admin']),'Conciliacion requiere admin'); END IF;
 ELSIF TG_TABLE_NAME='intento_entrega' THEN
  IF TG_OP='INSERT' THEN PERFORM exigir(rol_registrado(NEW.usuario_inicio_id,ARRAY['admin','vendedor']),'Entrega requiere staff'); END IF;
  IF NEW.usuario_resolutor_id IS NOT NULL AND nuevo->'usuario_resolutor_id' IS DISTINCT FROM previo->'usuario_resolutor_id' THEN PERFORM exigir(rol_registrado(NEW.usuario_resolutor_id,CASE WHEN NEW.estado='no_ejecutado' OR NEW.fecha_incertidumbre IS NOT NULL THEN ARRAY['admin'] ELSE ARRAY['admin','vendedor'] END),'Resolutor sin permiso'); END IF;
 ELSIF TG_TABLE_NAME='envio' THEN
  IF NEW.usuario_entrega_id IS NOT NULL AND nuevo->'usuario_entrega_id' IS DISTINCT FROM previo->'usuario_entrega_id' THEN PERFORM exigir(rol_registrado(NEW.usuario_entrega_id,ARRAY['admin','vendedor']),'Entrega requiere staff'); END IF;
  IF NEW.usuario_retorno_id IS NOT NULL AND nuevo->'usuario_retorno_id' IS DISTINCT FROM previo->'usuario_retorno_id' THEN PERFORM exigir(rol_registrado(NEW.usuario_retorno_id,ARRAY['admin']),'Retorno requiere admin'); END IF;
 ELSIF TG_TABLE_NAME='incidencia_envio' THEN
  IF TG_OP='INSERT' THEN PERFORM exigir(rol_registrado(NEW.usuario_registro_id,ARRAY['admin','vendedor']),'Incidencia requiere staff'); END IF;
  IF NEW.usuario_resolutor_id IS NOT NULL AND nuevo->'usuario_resolutor_id' IS DISTINCT FROM previo->'usuario_resolutor_id' THEN PERFORM exigir(rol_registrado(NEW.usuario_resolutor_id,CASE WHEN NEW.tipo='EXTRAVIO_MERCADERIA' THEN ARRAY['admin'] ELSE ARRAY['admin','vendedor'] END),'Resolutor logistico sin permiso'); END IF;
 ELSIF TG_TABLE_NAME='recuperacion_mercancia' THEN PERFORM exigir(rol_registrado(NEW.usuario_id,ARRAY['admin']),'Recuperacion requiere admin');
 ELSIF TG_TABLE_NAME='notificacion' THEN
  IF TG_OP='INSERT' THEN
   SELECT * INTO STRICT u FROM usuario WHERE id=NEW.usuario_id;
   IF NEW.pedido_id IS NOT NULL THEN
    SELECT * INTO STRICT o FROM pedido WHERE id=NEW.pedido_id; PERFORM exigir(o.usuario_id=u.id AND NEW.destinatario=u.email AND NEW.datos->>'codigo_pedido'=o.codigo AND (NEW.datos->>'total')::numeric=o.total,'Notificacion comercial incompatible');
   ELSE
    SELECT * INTO STRICT t FROM token_usuario WHERE id=NEW.token_usuario_id;
    PERFORM exigir(t.usuario_id=u.id AND (t.tipo=NEW.tipo OR t.tipo='CAMBIO_EMAIL' AND NEW.tipo='EMAIL_CAMBIADO_AVISO'),'Proposito incompatible');
    IF NEW.tipo='EMAIL_CAMBIADO_AVISO' THEN PERFORM exigir(t.fecha_utilizacion IS NOT NULL AND NEW.destinatario<>u.email AND NEW.fecha_expiracion=NEW.fecha_creacion+interval '24 hours','Aviso anterior incompatible');
    ELSE PERFORM exigir(NEW.destinatario=CASE WHEN t.tipo='CAMBIO_EMAIL' THEN t.nuevo_email ELSE u.email END AND NEW.fecha_expiracion<=t.fecha_expiracion,'Destinatario o vigencia incompatible'); END IF;
   END IF;
  END IF;
  IF NEW.usuario_reactivador_id IS NOT NULL AND (TG_OP='INSERT' OR nuevo->'reactivaciones' IS DISTINCT FROM previo->'reactivaciones') THEN PERFORM exigir(rol_registrado(NEW.usuario_reactivador_id,ARRAY['admin']),'Reactivacion requiere admin'); END IF;
 END IF; RETURN NEW;
END; $$;


ALTER FUNCTION tincol.tg_actor_relaciones() OWNER TO tincol_owner;

--
-- Name: tg_bloquear_pedido(); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.tg_bloquear_pedido() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
DECLARE oid integer;
BEGIN
 PERFORM exigir(current_setting('transaction_isolation')='read committed','Operaciones de pedido requieren READ COMMITTED');
 oid:=obtener_raiz_pedido(TG_TABLE_NAME,to_jsonb(NEW));
 IF oid IS NOT NULL THEN PERFORM 1 FROM pedido WHERE id=oid FOR UPDATE; PERFORM exigir(FOUND,'Pedido raiz inexistente'); END IF;
 RETURN NEW;
END; $$;


ALTER FUNCTION tincol.tg_bloquear_pedido() OWNER TO tincol_owner;

--
-- Name: tg_detalle_nuevo(); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.tg_detalle_nuevo() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
DECLARE o pedido; v variante; p producto; t talla; k categoria;
BEGIN
 SELECT * INTO STRICT o FROM pedido WHERE id=NEW.pedido_id FOR UPDATE;
 SELECT * INTO STRICT v FROM variante WHERE id=NEW.variante_id;
 SELECT * INTO STRICT p FROM producto WHERE id=v.producto_id;
 SELECT * INTO STRICT t FROM talla WHERE id=v.talla_id;
 SELECT * INTO STRICT k FROM categoria WHERE id=p.categoria_id;
 PERFORM exigir(o.estado='pendiente' AND p.activo AND v.activo AND t.activo AND k.activo AND v.stock>=NEW.cantidad AND ROW(NEW.sku,NEW.nombre_producto,NEW.talla,NEW.categoria_id,NEW.nombre_categoria,NEW.precio_normal_unitario,NEW.precio_unitario) IS NOT DISTINCT FROM ROW(v.sku,p.nombre,t.nombre,k.id,k.nombre,p.precio,coalesce(p.precio_oferta,p.precio)),'Snapshot comercial incompatible');
 RETURN NEW;
END; $$;


ALTER FUNCTION tincol.tg_detalle_nuevo() OWNER TO tincol_owner;

--
-- Name: tg_evento_identidad(); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.tg_evento_identidad() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
DECLARE clave text; oid integer; estado_evento text;
BEGIN
 CASE NEW.tipo
 WHEN 'PEDIDO_CREADO' THEN clave:='pedido:'||NEW.pedido_id||':creado'; estado_evento:='pendiente';
 WHEN 'PEDIDO_ENVIADO' THEN clave:='pedido:'||NEW.pedido_id||':enviado'; estado_evento:='enviado';
 WHEN 'PEDIDO_ENTREGADO' THEN clave:='pedido:'||NEW.pedido_id||':entregado'; estado_evento:='entregado';
 WHEN 'PEDIDO_CANCELADO' THEN clave:='pedido:'||NEW.pedido_id||':cancelado'; estado_evento:='cancelado';
 WHEN 'PAGO_APROBADO' THEN clave:='pago:'||(NEW.datos->>'pago_id')||':aprobado';
  PERFORM exigir(EXISTS(SELECT 1 FROM pago WHERE id=(NEW.datos->>'pago_id')::integer AND pedido_id=NEW.pedido_id AND estado='aprobado'),'Evento de pago incompatible');
 WHEN 'PAGO_RECHAZADO' THEN clave:='pago:'||(NEW.datos->>'pago_id')||':rechazado';
  PERFORM exigir(EXISTS(SELECT 1 FROM pago WHERE id=(NEW.datos->>'pago_id')::integer AND pedido_id=NEW.pedido_id AND estado='rechazado'),'Evento de pago incompatible');
 WHEN 'REEMBOLSO_COMPLETADO' THEN clave:='reembolso:'||(NEW.datos->>'reembolso_id')||':completado';
  PERFORM exigir(pedido_de_reembolso((NEW.datos->>'reembolso_id')::integer)=NEW.pedido_id AND EXISTS(SELECT 1 FROM reembolso WHERE id=(NEW.datos->>'reembolso_id')::integer AND estado='completado'),'Evento de reembolso incompatible');
 WHEN 'RECUPERACION_PASSWORD' THEN clave:='token:'||NEW.token_usuario_id||':recuperacion';
 WHEN 'CAMBIO_EMAIL' THEN clave:='token:'||NEW.token_usuario_id||':cambio_email';
 WHEN 'VERIFICACION_EMAIL' THEN clave:='token:'||NEW.token_usuario_id||':verificacion';
 WHEN 'EMAIL_CAMBIADO_AVISO' THEN clave:='token:'||NEW.token_usuario_id||':email_cambiado';
 ELSE RAISE EXCEPTION 'Tipo invalido'; END CASE;
 PERFORM exigir(clave=NEW.clave_idempotencia,'Clave de evento no canonica');
 IF estado_evento IS NOT NULL THEN PERFORM exigir(EXISTS(SELECT 1 FROM pedido WHERE id=NEW.pedido_id AND estado=estado_evento),'Evento no corresponde al estado'); END IF;
 RETURN NEW;
END; $$;


ALTER FUNCTION tincol.tg_evento_identidad() OWNER TO tincol_owner;

--
-- Name: tg_identidad_bancaria(); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.tg_identidad_bancaria() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
BEGIN
 IF NEW.clave_transferencia IS NULL THEN RETURN NEW; END IF;
 IF TG_TABLE_NAME='pago' THEN
  PERFORM bloquear_banco(NEW.clave_transferencia);
  PERFORM exigir(NOT EXISTS(SELECT 1 FROM incidencia_pago WHERE clave_transferencia=NEW.clave_transferencia),'Ingreso ya registrado en incidencia');
 ELSIF TG_TABLE_NAME='incidencia_pago' THEN
  PERFORM bloquear_banco(NEW.clave_transferencia);
  PERFORM exigir(NOT EXISTS(SELECT 1 FROM pago WHERE clave_transferencia=NEW.clave_transferencia),'Ingreso ya registrado en pago');
 ELSIF TG_TABLE_NAME='reembolso' THEN
  PERFORM bloquear_banco(NEW.clave_transferencia,true);
  PERFORM exigir(NOT EXISTS(SELECT 1 FROM intento_reembolso WHERE clave_transferencia=NEW.clave_transferencia AND reembolso_id<>NEW.id),'Salida pertenece a otra obligacion');
 ELSE
  PERFORM bloquear_banco(NEW.clave_transferencia,true);
  PERFORM exigir(NOT EXISTS(SELECT 1 FROM reembolso WHERE clave_transferencia=NEW.clave_transferencia AND id<>NEW.reembolso_id),'Salida pertenece a otra obligacion');
 END IF; RETURN NEW;
END; $$;


ALTER FUNCTION tincol.tg_identidad_bancaria() OWNER TO tincol_owner;

--
-- Name: tg_movimiento(); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.tg_movimiento() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
DECLARE v variante; o pedido; d detalle_pedido; r recuperacion_mercancia;
BEGIN
 IF NEW.pedido_id IS NOT NULL THEN SELECT * INTO STRICT o FROM pedido WHERE id=NEW.pedido_id FOR UPDATE; END IF;
 SELECT * INTO STRICT v FROM variante WHERE id=NEW.variante_id FOR UPDATE;
 PERFORM exigir(v.stock=NEW.stock_anterior,'Cadena de stock incompatible');
 IF NEW.tipo='PEDIDO' THEN
  PERFORM exigir(o.usuario_id=NEW.usuario_id AND o.estado='pendiente' AND rol_registrado(NEW.usuario_id,ARRAY['cliente']),'Descuento sin cliente autorizado');
 ELSE PERFORM exigir(rol_registrado(NEW.usuario_id,ARRAY['admin']),'Movimiento requiere administrador'); END IF;
 IF NEW.tipo='INICIAL' THEN PERFORM exigir(v.fecha_creacion=CURRENT_TIMESTAMP AND NOT EXISTS(SELECT 1 FROM movimiento_inventario WHERE variante_id=v.id),'INICIAL solo al alta'); END IF;
 IF NEW.pedido_id IS NOT NULL THEN
  SELECT * INTO STRICT d FROM detalle_pedido WHERE pedido_id=NEW.pedido_id AND variante_id=NEW.variante_id;
  IF NEW.tipo='PEDIDO' THEN PERFORM exigir(NEW.cantidad::bigint=-d.cantidad::bigint,'Cantidad de pedido incompatible'); END IF;
  IF NEW.tipo='ENTRADA' THEN PERFORM exigir(NEW.recuperacion_id IS NOT NULL,'Entrada ligada a pedido requiere recuperacion'); END IF;
  IF NEW.recuperacion_id IS NOT NULL THEN
   SELECT * INTO STRICT r FROM recuperacion_mercancia WHERE id=NEW.recuperacion_id;
   PERFORM exigir(r.detalle_pedido_id=d.id AND r.usuario_id=NEW.usuario_id AND o.estado='cancelado' AND ((NEW.tipo='ENTRADA' AND NEW.cantidad=r.cantidad_recuperada) OR (NEW.tipo='SALIDA' AND NEW.cantidad=-r.cantidad_danada)),'Movimiento de recuperacion incompatible');
  END IF;
 END IF;
 UPDATE variante SET stock=NEW.stock_posterior,fecha_actualizacion=clock_timestamp() WHERE id=v.id;
 RETURN NEW;
END; $$;


ALTER FUNCTION tincol.tg_movimiento() OWNER TO tincol_owner;

--
-- Name: tg_nuevo_token(); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.tg_nuevo_token() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
BEGIN
 PERFORM exigir(EXISTS(SELECT 1 FROM notificacion WHERE token_usuario_id=NEW.id AND tipo=NEW.tipo),'Token requiere notificacion atomica'); RETURN NULL;
END; $$;


ALTER FUNCTION tincol.tg_nuevo_token() OWNER TO tincol_owner;

--
-- Name: tg_nuevo_usuario(); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.tg_nuevo_usuario() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
BEGIN
 IF NEW.rol='cliente' THEN
  PERFORM exigir(EXISTS(SELECT 1 FROM token_usuario t JOIN notificacion n ON n.token_usuario_id=t.id AND n.tipo='VERIFICACION_EMAIL' WHERE t.usuario_id=NEW.id AND t.tipo='VERIFICACION_EMAIL'),'Registro requiere token y outbox de verificacion');
 END IF; RETURN NULL;
END; $$;


ALTER FUNCTION tincol.tg_nuevo_usuario() OWNER TO tincol_owner;

--
-- Name: tg_pedido_nuevo(); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.tg_pedido_nuevo() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
DECLARE u usuario; d direccion_envio;
BEGIN
 SELECT * INTO STRICT u FROM usuario WHERE id=NEW.usuario_id FOR SHARE;
 PERFORM exigir(u.activo AND u.rol='cliente' AND u.fecha_verificacion_email IS NOT NULL,'Pedido sin cliente verificado');
 PERFORM exigir(NEW.costo_envio=CASE WHEN NEW.tipo_entrega='DOMICILIO' AND NEW.subtotal<150 THEN 15 ELSE 0 END,'Tarifa inicial invalida');
 IF NEW.tipo_entrega='DOMICILIO' THEN
  SELECT * INTO STRICT d FROM direccion_envio WHERE id=NEW.direccion_id FOR SHARE;
  PERFORM exigir(d.activo AND d.usuario_id=u.id AND ROW(NEW.destinatario_envio,NEW.telefono_envio,NEW.departamento_envio,NEW.ciudad_envio,NEW.zona_envio,NEW.direccion_entrega,NEW.referencia_envio) IS NOT DISTINCT FROM ROW(d.destinatario,d.telefono,d.departamento,d.ciudad,d.zona,d.direccion,d.referencia),'Direccion historica incompatible');
 END IF; RETURN NEW;
END; $$;


ALTER FUNCTION tincol.tg_pedido_nuevo() OWNER TO tincol_owner;

--
-- Name: tg_proteger_fila(); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.tg_proteger_fila() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
DECLARE a text; antes jsonb; despues jsonb;
BEGIN
 IF TG_OP='DELETE' THEN
  IF TG_TABLE_NAME IN ('producto_imagen','item_carrito','carrito') THEN RETURN OLD; END IF;
  IF TG_TABLE_NAME='sesion_usuario' THEN
   PERFORM exigir(OLD.fecha_revocacion IS NOT NULL OR OLD.fecha_expiracion<=clock_timestamp(),'Sesion vigente'); RETURN OLD;
  ELSIF TG_TABLE_NAME='token_usuario' THEN
   PERFORM exigir(OLD.fecha_utilizacion IS NOT NULL OR OLD.fecha_revocacion IS NOT NULL OR OLD.fecha_expiracion<=clock_timestamp(),'Token vigente'); RETURN OLD;
  ELSIF TG_TABLE_NAME='notificacion' THEN
   PERFORM exigir(OLD.token_usuario_id IS NOT NULL AND OLD.estado IN ('enviada','fallida','expirada','cancelada') AND OLD.ultimo_error IS DISTINCT FROM 'RESULTADO_ENVIO_INCIERTO','Conservar evento o conciliar antes de limpiar');
   PERFORM exigir(EXISTS(SELECT 1 FROM token_usuario WHERE id=OLD.token_usuario_id AND (fecha_utilizacion IS NOT NULL OR fecha_revocacion IS NOT NULL OR fecha_expiracion<=clock_timestamp())),'Token aun utilizable'); RETURN OLD;
  ELSE RAISE EXCEPTION 'Eliminacion fisica prohibida: %',TG_TABLE_NAME USING ERRCODE='23514'; END IF;
 END IF;
 antes:=to_jsonb(OLD); despues:=to_jsonb(NEW);
 PERFORM exigir(antes->'id'=despues->'id','PK inmutable');
 FOREACH a IN ARRAY TG_ARGV LOOP
  IF a='*' THEN PERFORM exigir(antes=despues,'Registro historico inmutable');
  ELSE PERFORM exigir((antes->a) IS NOT DISTINCT FROM (despues->a),'Columna inmutable: '||a); END IF;
 END LOOP;
 IF TG_TABLE_NAME='sesion_usuario' THEN
  PERFORM exigir(OLD.fecha_revocacion IS NULL OR antes=despues,'Sesion revocada inmutable');
  PERFORM exigir(NEW.ultima_actividad>=OLD.ultima_actividad,'Actividad no monotona');
 ELSIF TG_TABLE_NAME='token_usuario' THEN
  PERFORM exigir((OLD.fecha_utilizacion IS NULL AND OLD.fecha_revocacion IS NULL) OR antes=despues,'Token terminal inmutable');
 ELSIF TG_TABLE_NAME='pago' THEN
  IF OLD.fecha_presentacion IS NOT NULL THEN PERFORM exigir(ROW(NEW.fecha_presentacion,NEW.monto_declarado,NEW.comprobante_url,NEW.referencia_transaccion) IS NOT DISTINCT FROM ROW(OLD.fecha_presentacion,OLD.monto_declarado,OLD.comprobante_url,OLD.referencia_transaccion),'Presentacion inmutable'); END IF;
  IF OLD.fecha_verificacion IS NOT NULL THEN PERFORM exigir(ROW(NEW.fecha_verificacion,NEW.usuario_verificador_id,NEW.monto_verificado,NEW.clave_transferencia,NEW.fecha_transaccion) IS NOT DISTINCT FROM ROW(OLD.fecha_verificacion,OLD.usuario_verificador_id,OLD.monto_verificado,OLD.clave_transferencia,OLD.fecha_transaccion),'Verificacion inmutable'); END IF;
 ELSIF TG_TABLE_NAME='incidencia_pago' THEN
  IF OLD.fecha_verificacion IS NOT NULL THEN PERFORM exigir(ROW(NEW.monto_recibido,NEW.clave_transferencia,NEW.fecha_verificacion,NEW.fecha_transaccion) IS NOT DISTINCT FROM ROW(OLD.monto_recibido,OLD.clave_transferencia,OLD.fecha_verificacion,OLD.fecha_transaccion),'Ingreso verificado inmutable'); END IF;
  IF OLD.monto_a_devolver IS NOT NULL THEN PERFORM exigir(NEW.monto_a_devolver IS NOT DISTINCT FROM OLD.monto_a_devolver,'Obligacion inmutable'); END IF;
 ELSIF TG_TABLE_NAME IN ('intento_reembolso','intento_entrega') THEN
  IF OLD.fecha_incertidumbre IS NOT NULL THEN PERFORM exigir(ROW(NEW.fecha_incertidumbre,NEW.motivo_incertidumbre) IS NOT DISTINCT FROM ROW(OLD.fecha_incertidumbre,OLD.motivo_incertidumbre),'Incertidumbre historica inmutable'); END IF;
 ELSIF TG_TABLE_NAME='notificacion' THEN
  PERFORM exigir(NEW.intentos>=OLD.intentos AND NEW.reactivaciones>=OLD.reactivaciones,'Contadores acumulados no pueden disminuir');
  PERFORM exigir(NEW.contenido_secreto_cifrado IS NULL OR NEW.contenido_secreto_cifrado IS NOT DISTINCT FROM OLD.contenido_secreto_cifrado,'No sustituir secreto');
  IF NEW.reactivaciones=OLD.reactivaciones THEN PERFORM exigir(NEW.intentos_ciclo>=OLD.intentos_ciclo,'Ciclo no monotono');
  ELSE PERFORM exigir(NEW.reactivaciones=OLD.reactivaciones+1 AND OLD.estado='fallida' AND NEW.estado='pendiente' AND NEW.intentos_ciclo=0,'Reactivacion incompatible'); END IF;
  IF NEW.estado='procesando' AND OLD.estado<>'procesando' THEN PERFORM exigir(NEW.intentos=OLD.intentos+1 AND NEW.intentos_ciclo=OLD.intentos_ciclo+1,'Claim sin contador'); END IF;
 END IF;
 RETURN NEW;
END; $$;


ALTER FUNCTION tincol.tg_proteger_fila() OWNER TO tincol_owner;

--
-- Name: tg_seguridad_cuenta(); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.tg_seguridad_cuenta() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
BEGIN
 IF ROW(NEW.rol,NEW.activo,NEW.password_hash,NEW.email) IS DISTINCT FROM ROW(OLD.rol,OLD.activo,OLD.password_hash,OLD.email) THEN
  PERFORM exigir(NOT EXISTS(SELECT 1 FROM sesion_usuario WHERE usuario_id=NEW.id AND fecha_revocacion IS NULL AND fecha_expiracion>clock_timestamp() AND (fecha_creacion<=NEW.fecha_actualizacion OR NOT NEW.activo)),'Cambio sensible requiere revocacion de sesiones');
  PERFORM exigir(NOT EXISTS(SELECT 1 FROM token_usuario WHERE usuario_id=NEW.id AND fecha_utilizacion IS NULL AND fecha_revocacion IS NULL AND (fecha_creacion<=NEW.fecha_actualizacion OR NOT NEW.activo)),'Cambio sensible requiere revocacion de tokens');
 END IF; RETURN NULL;
END; $$;


ALTER FUNCTION tincol.tg_seguridad_cuenta() OWNER TO tincol_owner;

--
-- Name: tg_transicion_estado(); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.tg_transicion_estado() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
DECLARE previo text; siguiente text:=NEW.estado; permitido boolean:=false; inicial text;
BEGIN
 inicial:=CASE TG_TABLE_NAME WHEN 'envio' THEN 'en_transito' WHEN 'intento_reembolso' THEN 'en_ejecucion' WHEN 'intento_entrega' THEN 'en_ejecucion' ELSE 'pendiente' END;
 IF TG_OP='INSERT' THEN
  PERFORM exigir(siguiente=inicial OR (TG_TABLE_NAME='incidencia_envio' AND siguiente IN ('en_gestion','resuelta')) OR (TG_TABLE_NAME='incidencia_pago' AND siguiente='en_resolucion'),'Estado inicial invalido'); RETURN NEW;
 END IF;
 previo:=OLD.estado;
 IF previo=siguiente THEN
  IF (TG_TABLE_NAME='pedido' AND previo IN ('entregado','cancelado')) OR (TG_TABLE_NAME='pago' AND previo IN ('aprobado','rechazado')) OR (TG_TABLE_NAME='solicitud_cancelacion' AND previo IN ('aprobada','rechazada')) OR (TG_TABLE_NAME IN ('incidencia_pago','incidencia_envio') AND previo='resuelta') OR (TG_TABLE_NAME='reembolso' AND previo='completado') OR (TG_TABLE_NAME='envio' AND previo IN ('entregado','retornado','perdida_confirmada')) OR (TG_TABLE_NAME IN ('intento_reembolso','intento_entrega') AND previo IN ('confirmado','no_ejecutado')) OR (TG_TABLE_NAME='notificacion' AND previo IN ('enviada','expirada','cancelada','fallida')) THEN PERFORM exigir(to_jsonb(NEW)=to_jsonb(OLD),'Estado terminal inmutable'); END IF;
  RETURN NEW;
 END IF;
 permitido:=CASE TG_TABLE_NAME
 WHEN 'pedido' THEN (previo='pendiente' AND siguiente IN ('pagado','cancelado')) OR (previo='pagado' AND siguiente IN ('enviado','entregado','cancelado')) OR (previo='enviado' AND siguiente IN ('entregado','cancelado'))
 WHEN 'pago' THEN (previo='pendiente' AND siguiente IN ('en_revision','rechazado')) OR (previo='en_revision' AND siguiente IN ('aprobado','rechazado'))
 WHEN 'solicitud_cancelacion' THEN previo='pendiente' AND siguiente IN ('aprobada','rechazada')
 WHEN 'incidencia_pago' THEN (previo='pendiente' AND siguiente='en_resolucion') OR (previo='en_resolucion' AND siguiente='resuelta')
 WHEN 'reembolso' THEN previo='pendiente' AND siguiente='completado'
 WHEN 'envio' THEN (previo='en_transito' AND siguiente IN ('entregado','retorno_pendiente','perdida_confirmada')) OR (previo='retorno_pendiente' AND siguiente IN ('retornado','perdida_confirmada','en_transito'))
 WHEN 'incidencia_envio' THEN (previo='pendiente' AND siguiente IN ('en_gestion','resuelta')) OR (previo='en_gestion' AND siguiente='resuelta')
 WHEN 'intento_reembolso' THEN (previo='en_ejecucion' AND siguiente IN ('incierto','confirmado','no_ejecutado')) OR (previo='incierto' AND siguiente IN ('confirmado','no_ejecutado'))
 WHEN 'intento_entrega' THEN (previo='en_ejecucion' AND siguiente IN ('incierto','confirmado','no_ejecutado')) OR (previo='incierto' AND siguiente IN ('confirmado','no_ejecutado'))
 WHEN 'notificacion' THEN (previo='pendiente' AND siguiente IN ('procesando','expirada','cancelada')) OR (previo='procesando' AND siguiente IN ('pendiente','enviada','fallida','expirada','cancelada')) OR (previo='fallida' AND siguiente IN ('pendiente','enviada')) ELSE false END;
 PERFORM exigir(permitido,'Transicion prohibida: '||TG_TABLE_NAME||' '||previo||' -> '||siguiente);
 IF TG_TABLE_NAME='notificacion' AND previo='fallida' THEN
  IF siguiente='pendiente' THEN PERFORM exigir(NEW.pedido_id IS NOT NULL AND NEW.reactivaciones=OLD.reactivaciones+1,'Reactivacion de seguridad prohibida');
  ELSE PERFORM exigir(OLD.ultimo_error='RESULTADO_ENVIO_INCIERTO' AND NEW.proveedor_mensaje_id IS NOT NULL,'Conciliacion requiere evidencia proveedor'); END IF;
 END IF; RETURN NEW;
END; $$;


ALTER FUNCTION tincol.tg_transicion_estado() OWNER TO tincol_owner;

--
-- Name: tg_ultimo_admin(); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.tg_ultimo_admin() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
BEGIN
 IF OLD.rol='admin' AND OLD.activo AND (NEW.rol<>'admin' OR NOT NEW.activo) THEN
  PERFORM exigir(current_setting('transaction_isolation')='read committed','Cambios administrativos requieren READ COMMITTED');
  PERFORM pg_advisory_xact_lock(hashtextextended('tincol:admin',0));
  PERFORM exigir(EXISTS(SELECT 1 FROM usuario WHERE id<>OLD.id AND rol='admin' AND activo),'Ultimo administrador activo');
 END IF; RETURN NEW;
END; $$;


ALTER FUNCTION tincol.tg_ultimo_admin() OWNER TO tincol_owner;

--
-- Name: tg_validar_catalogo(); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.tg_validar_catalogo() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
BEGIN
 IF TG_TABLE_NAME='producto' THEN PERFORM verificar_producto(NEW.id);
 ELSIF TG_TABLE_NAME IN ('producto_imagen','variante') THEN
  IF TG_OP='DELETE' THEN PERFORM verificar_producto(OLD.producto_id); ELSE PERFORM verificar_producto(NEW.producto_id); END IF;
 ELSIF TG_TABLE_NAME='categoria' THEN
  PERFORM exigir(NOT EXISTS(SELECT 1 FROM producto p JOIN categoria k ON k.id=p.categoria_id WHERE k.id=NEW.id AND p.activo AND NOT k.activo),'Categoria inactiva con productos activos');
 ELSIF TG_TABLE_NAME='talla' THEN
  PERFORM exigir(NOT EXISTS(SELECT 1 FROM variante v JOIN talla t ON t.id=v.talla_id WHERE t.id=NEW.id AND v.activo AND NOT t.activo),'Talla inactiva con variantes activas');
 END IF; RETURN NULL;
END; $$;


ALTER FUNCTION tincol.tg_validar_catalogo() OWNER TO tincol_owner;

--
-- Name: tg_validar_pedido(); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.tg_validar_pedido() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
DECLARE oid integer;
BEGIN
 oid:=obtener_raiz_pedido(TG_TABLE_NAME,to_jsonb(NEW));
 IF oid IS NOT NULL THEN PERFORM verificar_pedido(oid); END IF; RETURN NULL;
END; $$;


ALTER FUNCTION tincol.tg_validar_pedido() OWNER TO tincol_owner;

--
-- Name: tg_validar_stock(); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.tg_validar_stock() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
BEGIN IF TG_TABLE_NAME='variante' THEN PERFORM verificar_stock(NEW.id); ELSE PERFORM verificar_stock(NEW.variante_id); END IF; RETURN NULL; END; $$;


ALTER FUNCTION tincol.tg_validar_stock() OWNER TO tincol_owner;

--
-- Name: tg_variante_stock(); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.tg_variante_stock() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
BEGIN
 IF TG_OP='INSERT' THEN PERFORM exigir(NEW.stock=0,'Alta de variante debe iniciar en cero y registrar movimiento');
 ELSIF NEW.stock<>OLD.stock THEN PERFORM exigir(pg_trigger_depth()>1,'Stock solo mediante movimiento'); END IF;
 RETURN NEW;
END; $$;


ALTER FUNCTION tincol.tg_variante_stock() OWNER TO tincol_owner;

--
-- Name: validar_actor(integer, uuid, text[]); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.validar_actor(p_actor integer, p_sesion uuid, p_roles text[]) RETURNS tincol.usuario
    LANGUAGE plpgsql
    AS $$
DECLARE u usuario; s sesion_usuario;
BEGIN
 PERFORM exigir(current_setting('transaction_isolation')='read committed','Escritura requiere READ COMMITTED');
 SELECT * INTO u FROM usuario WHERE id=p_actor FOR UPDATE;
 PERFORM exigir(FOUND AND u.activo AND u.rol=ANY(p_roles),'Actor no autorizado');
 SELECT * INTO s FROM sesion_usuario WHERE id=p_sesion AND usuario_id=p_actor FOR UPDATE;
 PERFORM exigir(FOUND AND s.fecha_revocacion IS NULL AND s.fecha_expiracion>clock_timestamp(),'Sesion invalida');
 RETURN u;
END; $$;


ALTER FUNCTION tincol.validar_actor(p_actor integer, p_sesion uuid, p_roles text[]) OWNER TO tincol_owner;

--
-- Name: validar_manifiesto(integer, jsonb, text); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.validar_manifiesto(p_pedido integer, p_doc jsonb, p_estado text) RETURNS void
    LANGUAGE plpgsql
    AS $_$
DECLARE d detalle_pedido; l record; n integer; perdidas bigint:=0; retornadas bigint:=0;
BEGIN
 PERFORM exigir(jsonb_typeof(p_doc)='object' AND p_doc->>'version'='1' AND jsonb_typeof(p_doc->'detalles')='array','Inspeccion invalida');
 PERFORM exigir(NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p_doc->'detalles') j WHERE jsonb_typeof(j) IS DISTINCT FROM 'object' OR jsonb_typeof(j->'detalle_pedido_id') IS DISTINCT FROM 'number' OR coalesce(j->>'detalle_pedido_id','') !~ '^[1-9][0-9]*$' OR jsonb_typeof(j->'sku') IS DISTINCT FROM 'string' OR EXISTS(SELECT 1 FROM unnest(ARRAY['cantidad_comprada','cantidad_retornada','cantidad_danada','cantidad_perdida']) k WHERE jsonb_typeof(j->k) IS DISTINCT FROM 'number' OR coalesce(j->>k,'') !~ '^[0-9]+$')),'Tipos de inspeccion invalidos');
 SELECT count(*) INTO n FROM detalle_pedido WHERE pedido_id=p_pedido;
 PERFORM exigir(n>0 AND n=jsonb_array_length(p_doc->'detalles'),'Inspeccion no cubre pedido');
 FOR l IN SELECT * FROM jsonb_to_recordset(p_doc->'detalles') AS x(detalle_pedido_id integer,sku text,cantidad_comprada numeric,cantidad_retornada numeric,cantidad_danada numeric,cantidad_perdida numeric) LOOP
  SELECT * INTO STRICT d FROM detalle_pedido WHERE id=l.detalle_pedido_id AND pedido_id=p_pedido;
  PERFORM exigir(l.sku=d.sku AND l.cantidad_comprada=d.cantidad AND l.cantidad_retornada>=0 AND l.cantidad_perdida>=0 AND l.cantidad_danada>=0 AND l.cantidad_danada<=l.cantidad_retornada AND l.cantidad_retornada+l.cantidad_perdida=d.cantidad AND trunc(l.cantidad_retornada)=l.cantidad_retornada AND trunc(l.cantidad_perdida)=l.cantidad_perdida AND trunc(l.cantidad_danada)=l.cantidad_danada,'Cantidades de inspeccion invalidas');
  perdidas:=perdidas+l.cantidad_perdida; retornadas:=retornadas+l.cantidad_retornada;
 END LOOP;
 PERFORM exigir((SELECT count(DISTINCT x->>'detalle_pedido_id') FROM jsonb_array_elements(p_doc->'detalles') x)=n,'Detalle duplicado');
 PERFORM exigir((p_estado='retornado' AND perdidas=0) OR (p_estado='perdida_confirmada' AND perdidas>0),'Resultado incompatible con inspeccion');
END; $_$;


ALTER FUNCTION tincol.validar_manifiesto(p_pedido integer, p_doc jsonb, p_estado text) OWNER TO tincol_owner;

--
-- Name: verificar_finanzas(integer); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.verificar_finanzas(p_pedido integer) RETURNS void
    LANGUAGE plpgsql
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
DECLARE o pedido; a pago; i incidencia_pago; r reembolso; ar intento_reembolso; obligaciones numeric; conservado numeric; monto_obligacion numeric; oid integer;
BEGIN
 SELECT * INTO o FROM pedido WHERE id=p_pedido; IF NOT FOUND THEN RETURN; END IF;
 FOR a IN SELECT * FROM pago WHERE pedido_id=o.id LOOP
  PERFORM exigir(a.monto_esperado=o.total,'Importe esperado inconsistente');
  IF a.estado='aprobado' THEN
   PERFORM exigir(EXISTS(SELECT 1 FROM notificacion WHERE pedido_id=o.id AND tipo='PAGO_APROBADO' AND clave_idempotencia='pago:'||a.id||':aprobado'),'Falta evento pago aprobado');
   IF o.estado='cancelado' THEN PERFORM exigir(EXISTS(SELECT 1 FROM reembolso WHERE pago_id=a.id AND monto=a.monto_aplicado),'Falta reembolso comercial');
   ELSE PERFORM exigir(NOT EXISTS(SELECT 1 FROM reembolso WHERE pago_id=a.id),'Reembolso comercial sin cancelacion'); END IF;
  ELSE PERFORM exigir(NOT EXISTS(SELECT 1 FROM reembolso WHERE pago_id=a.id),'Reembolso de pago no aprobado'); END IF;
  SELECT coalesce(sum(b.monto),0) INTO obligaciones FROM reembolso b WHERE b.pago_id=a.id OR b.incidencia_pago_id IN (SELECT id FROM incidencia_pago WHERE pago_id=a.id);
  conservado:=CASE WHEN a.estado='aprobado' AND o.estado<>'cancelado' THEN a.monto_aplicado ELSE 0 END;
  PERFORM exigir(obligaciones+conservado<=coalesce(a.monto_verificado,0),'Obligaciones exceden ingreso original');
  IF a.estado IN ('aprobado','rechazado') AND a.monto_verificado>0 THEN
   PERFORM exigir(obligaciones+conservado=a.monto_verificado,'Ingreso cerrado sin asignacion completa');
  END IF;
 END LOOP;
 FOR i IN SELECT * FROM incidencia_pago WHERE pedido_id=o.id LOOP
  IF i.pago_id IS NOT NULL THEN SELECT * INTO STRICT a FROM pago WHERE id=i.pago_id; PERFORM exigir(a.pedido_id=i.pedido_id AND a.metodo_pago_id=i.metodo_pago_id AND a.monto_verificado=i.monto_recibido,'Incidencia vinculada inconsistente');
  END IF;
  SELECT coalesce(sum(b.monto),0) INTO monto_obligacion FROM reembolso b WHERE b.incidencia_pago_id=i.id;
  PERFORM exigir(monto_obligacion=coalesce(i.monto_a_devolver,0),'Incidencia y obligacion no coinciden');
  IF i.pago_id IS NULL THEN
   PERFORM exigir(i.monto_a_devolver IS NULL OR (i.fecha_verificacion IS NOT NULL AND i.monto_a_devolver=i.monto_recibido),'Obligacion independiente debe cubrir ingreso verificado');
   PERFORM exigir(monto_obligacion<=CASE WHEN i.fecha_verificacion IS NOT NULL AND i.clave_transferencia IS NOT NULL THEN i.monto_recibido ELSE 0 END,'Incidencia no verificada o devolucion excesiva');
   IF i.estado='resuelta' THEN PERFORM exigir(i.fecha_verificacion IS NOT NULL AND monto_obligacion=i.monto_recibido,'Incidencia independiente cerrada sin verificar y devolver ingreso'); END IF;
  END IF;
  IF i.estado='resuelta' AND monto_obligacion>0 THEN PERFORM exigir(EXISTS(SELECT 1 FROM reembolso WHERE incidencia_pago_id=i.id AND estado='completado'),'Incidencia con devolucion pendiente'); END IF;
 END LOOP;
 FOR r IN SELECT b.* FROM reembolso b WHERE b.pago_id IN (SELECT id FROM pago WHERE pedido_id=o.id) OR b.incidencia_pago_id IN (SELECT id FROM incidencia_pago WHERE pedido_id=o.id) LOOP
  PERFORM exigir(NOT EXISTS(SELECT 1 FROM intento_reembolso ir WHERE ir.reembolso_id=r.id AND (ir.datos_operacion->>'monto')::numeric<>r.monto),'Intento con importe distinto a obligacion');
  SELECT * INTO ar FROM intento_reembolso WHERE reembolso_id=r.id AND estado='confirmado';
  IF r.estado='completado' THEN
   PERFORM exigir(ar.id IS NOT NULL AND ROW(ar.clave_transferencia,ar.usuario_resolutor_id,ar.fecha_resolucion,ar.evidencia_url,ar.referencia_transaccion) IS NOT DISTINCT FROM ROW(r.clave_transferencia,r.usuario_confirmador_id,r.fecha_confirmacion,r.comprobante_url,r.referencia_transaccion),'Reembolso completado sin intento concordante');
   PERFORM exigir(NOT EXISTS(SELECT 1 FROM intento_reembolso WHERE reembolso_id=r.id AND estado IN ('en_ejecucion','incierto')),'Reembolso completado con otro intento abierto');
   PERFORM exigir(EXISTS(SELECT 1 FROM notificacion WHERE pedido_id=o.id AND tipo='REEMBOLSO_COMPLETADO' AND clave_idempotencia='reembolso:'||r.id||':completado'),'Falta evento reembolso');
  ELSE PERFORM exigir(ar.id IS NULL,'Intento confirmado sin completar obligacion'); END IF;
 END LOOP;
END; $$;


ALTER FUNCTION tincol.verificar_finanzas(p_pedido integer) OWNER TO tincol_owner;

--
-- Name: verificar_pedido(integer); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.verificar_pedido(p_id integer) RETURNS void
    LANGUAGE plpgsql
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
DECLARE o pedido; e envio; h historial_pedido; it intento_entrega; d detalle_pedido; a pago; sub numeric; pago_aprobado integer; intento_abierto integer; ret bigint; dan bigint; mret bigint; mdan bigint; r record; linea jsonb; n_hist bigint;
BEGIN
 SELECT * INTO o FROM pedido WHERE id=p_id; IF NOT FOUND THEN RETURN; END IF;
 SELECT sum(cantidad::numeric*precio_unitario) INTO sub FROM detalle_pedido WHERE pedido_id=o.id;
 PERFORM exigir(sub IS NOT NULL AND sub=o.subtotal,'Pedido sin detalles o subtotal incompatible');
 SELECT * INTO h FROM historial_pedido WHERE pedido_id=o.id ORDER BY id DESC LIMIT 1;
 PERFORM exigir(h.id IS NOT NULL AND h.estado_nuevo=o.estado,'Historial no coincide con pedido');
 PERFORM exigir(NOT EXISTS(SELECT 1 FROM (SELECT estado_anterior,lag(estado_nuevo) OVER(ORDER BY id) AS previo,fecha,lag(fecha) OVER(ORDER BY id) AS fecha_previa FROM historial_pedido WHERE pedido_id=o.id) q WHERE estado_anterior IS DISTINCT FROM previo OR fecha<fecha_previa),'Cadena de estados incorrecta');
 PERFORM exigir(EXISTS(SELECT 1 FROM historial_pedido WHERE pedido_id=o.id AND estado_anterior IS NULL AND estado_nuevo='pendiente'),'Falta historial inicial');
 PERFORM exigir(EXISTS(SELECT 1 FROM notificacion WHERE pedido_id=o.id AND tipo='PEDIDO_CREADO' AND clave_idempotencia='pedido:'||o.id||':creado'),'Falta outbox inicial');
 FOR r IN SELECT estado_nuevo AS estado FROM historial_pedido WHERE pedido_id=o.id AND estado_nuevo IN ('enviado','entregado','cancelado') LOOP
  PERFORM exigir(EXISTS(SELECT 1 FROM notificacion WHERE pedido_id=o.id AND tipo='PEDIDO_'||upper(r.estado) AND clave_idempotencia='pedido:'||o.id||':'||r.estado),'Falta outbox de transicion');
 END LOOP;
 SELECT count(*) FILTER(WHERE estado='aprobado'),count(*) FILTER(WHERE estado IN ('pendiente','en_revision')) INTO pago_aprobado,intento_abierto FROM pago WHERE pedido_id=o.id;
 PERFORM exigir((o.estado='pendiente' AND pago_aprobado=0) OR (o.estado IN ('pagado','enviado','entregado') AND pago_aprobado=1) OR o.estado='cancelado','Estado comercial y pago incompatibles');
 PERFORM exigir(intento_abierto=0 OR (o.estado='pendiente' AND pago_aprobado=0),'Intento abierto incompatible');
 PERFORM exigir((pago_aprobado=1)=EXISTS(SELECT 1 FROM historial_pedido WHERE pedido_id=o.id AND estado_nuevo='pagado'),'Historial de pago incompatible');
 SELECT * INTO e FROM envio WHERE pedido_id=o.id;
 SELECT * INTO it FROM intento_entrega WHERE pedido_id=o.id AND estado='confirmado';
 PERFORM exigir(NOT EXISTS(SELECT 1 FROM intento_entrega ie WHERE ie.pedido_id=o.id AND ie.datos_entrega->>'tipo_entrega'<>o.tipo_entrega),'Intento con modalidad incompatible');
 PERFORM exigir(NOT EXISTS(SELECT 1 FROM intento_entrega WHERE pedido_id=o.id AND estado IN ('en_ejecucion','incierto')) OR (o.estado='pagado' AND e.id IS NULL AND it.id IS NULL),'Entrega inicial abierta incompatible');
 IF o.tipo_entrega='RECOJO_TIENDA' THEN
  PERFORM exigir(e.id IS NULL AND o.estado<>'enviado' AND ((o.estado='entregado')=(it.id IS NOT NULL)),'Recojo con envio o entrega incompatible');
 ELSE
  IF o.estado IN ('pendiente','pagado') THEN PERFORM exigir(e.id IS NULL AND it.id IS NULL,'Despacho prematuro');
  ELSIF o.estado='enviado' THEN PERFORM exigir(e.id IS NOT NULL AND e.estado IN ('en_transito','retorno_pendiente') AND it.id IS NOT NULL,'Pedido enviado sin logistica valida');
  ELSIF o.estado='entregado' THEN PERFORM exigir(e.id IS NOT NULL AND e.estado='entregado' AND it.id IS NOT NULL,'Pedido entregado sin logistica valida');
  ELSIF o.estado='cancelado' THEN PERFORM exigir((e.id IS NULL AND it.id IS NULL) OR (e.id IS NOT NULL AND e.estado IN ('retornado','perdida_confirmada') AND it.id IS NOT NULL),'Cancelacion logistica incompleta'); END IF;
 END IF;
 IF e.id IS NOT NULL THEN
  PERFORM exigir(pago_aprobado=1 AND it.usuario_inicio_id=e.usuario_despacho_id AND it.datos_entrega->>'tipo_entrega'='DOMICILIO','Despacho sin autorizacion historica');
 END IF;
 IF o.estado='cancelado' THEN PERFORM exigir(NOT EXISTS(SELECT 1 FROM solicitud_cancelacion WHERE pedido_id=o.id AND estado='pendiente'),'Solicitud pendiente al cancelar'); END IF;
 PERFORM exigir(NOT EXISTS(SELECT 1 FROM solicitud_cancelacion WHERE pedido_id=o.id AND (usuario_id<>o.usuario_id OR estado='aprobada' AND o.estado<>'cancelado')),'Solicitud incompatible');
 IF e.estado IN ('retornado','perdida_confirmada') THEN
  PERFORM validar_manifiesto(o.id,e.inspeccion_retorno,e.estado);
  SELECT coalesce(sum((x->>'cantidad_retornada')::bigint),0) INTO ret FROM jsonb_array_elements(e.inspeccion_retorno->'detalles') x;
  PERFORM exigir((ret>0)=(e.fecha_retorno IS NOT NULL),'Evidencia de retorno fisico incompatible');
  IF e.estado='perdida_confirmada' THEN PERFORM exigir(EXISTS(SELECT 1 FROM incidencia_envio WHERE envio_id=e.id AND tipo='EXTRAVIO_MERCADERIA' AND estado='resuelta' AND evidencia_url IS NOT NULL),'Perdida sin incidencia resuelta'); END IF;
 END IF;
 FOR d IN SELECT * FROM detalle_pedido WHERE pedido_id=o.id LOOP
  PERFORM exigir(EXISTS(SELECT 1 FROM movimiento_inventario WHERE pedido_id=o.id AND variante_id=d.variante_id AND tipo='PEDIDO' AND cantidad::bigint=-d.cantidad::bigint),'Falta descuento exacto');
  ret:=0; dan:=0;
  IF o.estado='cancelado' THEN
   IF e.id IS NULL THEN ret:=d.cantidad;
   ELSE SELECT x INTO STRICT linea FROM jsonb_array_elements(e.inspeccion_retorno->'detalles') x WHERE (x->>'detalle_pedido_id')::integer=d.id; ret:=(linea->>'cantidad_retornada')::bigint; dan:=(linea->>'cantidad_danada')::bigint; END IF;
  END IF;
  SELECT coalesce(sum(cantidad::bigint) FILTER(WHERE tipo='CANCELACION'),0),coalesce(sum(-cantidad::bigint) FILTER(WHERE tipo='SALIDA' AND recuperacion_id IS NULL),0) INTO mret,mdan FROM movimiento_inventario WHERE pedido_id=o.id AND variante_id=d.variante_id;
  PERFORM exigir(mret=ret AND mdan=dan,'Reposicion o dano incompatible');
 END LOOP;
 PERFORM exigir(NOT EXISTS(SELECT 1 FROM movimiento_inventario m WHERE m.pedido_id=o.id AND NOT EXISTS(SELECT 1 FROM detalle_pedido d2 WHERE d2.pedido_id=o.id AND d2.variante_id=m.variante_id)),'Movimiento ajeno al pedido');
 FOR r IN SELECT rm.id FROM recuperacion_mercancia rm JOIN detalle_pedido d2 ON d2.id=rm.detalle_pedido_id WHERE d2.pedido_id=o.id LOOP PERFORM verificar_recuperacion(r.id); END LOOP;
 PERFORM verificar_finanzas(o.id);
END; $$;


ALTER FUNCTION tincol.verificar_pedido(p_id integer) OWNER TO tincol_owner;

--
-- Name: verificar_producto(integer); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.verificar_producto(p_id integer) RETURNS void
    LANGUAGE plpgsql
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
DECLARE p producto; n integer; minimo integer; maximo integer;
BEGIN
 SELECT * INTO p FROM producto WHERE id=p_id; IF NOT FOUND THEN RETURN; END IF;
 SELECT count(*),min(orden),max(orden) INTO n,minimo,maximo FROM producto_imagen WHERE producto_id=p.id;
 PERFORM exigir(n BETWEEN 1 AND 5 AND minimo=1 AND maximo=n,'Producto requiere imagenes consecutivas 1..5');
 PERFORM exigir(EXISTS(SELECT 1 FROM variante WHERE producto_id=p.id),'Producto sin variantes');
 PERFORM exigir(NOT p.activo OR EXISTS(SELECT 1 FROM categoria WHERE id=p.categoria_id AND activo),'Producto activo con categoria inactiva');
 PERFORM exigir(NOT EXISTS(SELECT 1 FROM variante v JOIN talla t ON t.id=v.talla_id WHERE v.producto_id=p.id AND v.activo AND NOT t.activo),'Variante activa con talla inactiva');
END; $$;


ALTER FUNCTION tincol.verificar_producto(p_id integer) OWNER TO tincol_owner;

--
-- Name: verificar_recuperacion(uuid); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.verificar_recuperacion(p_id uuid) RETURNS void
    LANGUAGE plpgsql
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
DECLARE r recuperacion_mercancia; d detalle_pedido; o pedido; e envio; perdida bigint; suma bigint; entrada bigint; salida bigint;
BEGIN
 SELECT * INTO r FROM recuperacion_mercancia WHERE id=p_id; IF NOT FOUND THEN RETURN; END IF;
 SELECT * INTO STRICT d FROM detalle_pedido WHERE id=r.detalle_pedido_id;
 SELECT * INTO STRICT o FROM pedido WHERE id=d.pedido_id;
 SELECT * INTO STRICT e FROM envio WHERE pedido_id=o.id;
 PERFORM exigir(o.estado='cancelado' AND e.estado='perdida_confirmada' AND r.fecha_recuperacion>=(SELECT fecha FROM historial_pedido WHERE pedido_id=o.id AND estado_nuevo='cancelado'),'Recuperacion no posterior a perdida definitiva');
 SELECT (x->>'cantidad_perdida')::bigint INTO STRICT perdida FROM jsonb_array_elements(e.inspeccion_retorno->'detalles') x WHERE (x->>'detalle_pedido_id')::integer=d.id;
 SELECT coalesce(sum(cantidad_recuperada),0) INTO suma FROM recuperacion_mercancia WHERE detalle_pedido_id=d.id;
 PERFORM exigir(suma<=perdida,'Recuperacion acumulada excede perdida');
 SELECT coalesce(sum(cantidad) FILTER(WHERE tipo='ENTRADA'),0),coalesce(sum(-cantidad::bigint) FILTER(WHERE tipo='SALIDA'),0) INTO entrada,salida FROM movimiento_inventario WHERE recuperacion_id=r.id;
 PERFORM exigir(entrada=r.cantidad_recuperada AND salida=r.cantidad_danada,'Recuperacion sin movimientos concordantes');
 PERFORM exigir(NOT EXISTS(SELECT 1 FROM movimiento_inventario WHERE recuperacion_id=r.id AND (variante_id<>d.variante_id OR pedido_id IS DISTINCT FROM d.pedido_id OR usuario_id<>r.usuario_id)),'Movimiento de recuperacion no pertenece al detalle');
END; $$;


ALTER FUNCTION tincol.verificar_recuperacion(p_id uuid) OWNER TO tincol_owner;

--
-- Name: verificar_stock(integer); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.verificar_stock(p_variante integer) RETURNS void
    LANGUAGE plpgsql
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
DECLARE s integer; ultimo integer;
BEGIN
 SELECT stock INTO s FROM variante WHERE id=p_variante; IF NOT FOUND THEN RETURN; END IF;
 SELECT stock_posterior INTO ultimo FROM movimiento_inventario WHERE variante_id=p_variante ORDER BY id DESC LIMIT 1;
 PERFORM exigir(s=coalesce(ultimo,0),'Stock difiere del ultimo movimiento');
 PERFORM exigir(NOT EXISTS(SELECT 1 FROM (SELECT stock_anterior,lag(stock_posterior,1,0) OVER(ORDER BY id) AS previo FROM movimiento_inventario WHERE variante_id=p_variante) x WHERE stock_anterior<>previo),'Cadena de movimientos interrumpida');
END; $$;


ALTER FUNCTION tincol.verificar_stock(p_variante integer) OWNER TO tincol_owner;

--
-- Name: worker_conciliar_aceptacion(uuid, text, timestamp with time zone); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.worker_conciliar_aceptacion(p_id uuid, p_proveedor_id text, p_fecha_aceptacion timestamp with time zone) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
BEGIN
 PERFORM exigir(p_proveedor_id IS NOT NULL AND p_fecha_aceptacion IS NOT NULL AND p_fecha_aceptacion<=clock_timestamp(),'Evidencia de aceptacion requerida');
 UPDATE notificacion SET estado='enviada',proveedor_mensaje_id=p_proveedor_id,fecha_envio=p_fecha_aceptacion,ultimo_error=NULL,fecha_actualizacion=clock_timestamp() WHERE id=p_id AND estado='fallida' AND ultimo_error='RESULTADO_ENVIO_INCIERTO';
 PERFORM exigir(FOUND,'Notificacion no elegible para conciliacion');
END; $$;


ALTER FUNCTION tincol.worker_conciliar_aceptacion(p_id uuid, p_proveedor_id text, p_fecha_aceptacion timestamp with time zone) OWNER TO tincol_owner;

--
-- Name: worker_preparar(uuid, uuid); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.worker_preparar(p_id uuid, p_bloqueo uuid) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
DECLARE n notificacion; u usuario; t token_usuario; invalido boolean:=false; expirado boolean; ahora timestamptz;
BEGIN
 SELECT * INTO n FROM notificacion WHERE id=p_id; IF NOT FOUND THEN RETURN false; END IF;
 SELECT * INTO STRICT u FROM usuario WHERE id=n.usuario_id FOR SHARE;
 IF n.token_usuario_id IS NOT NULL THEN SELECT * INTO STRICT t FROM token_usuario WHERE id=n.token_usuario_id FOR SHARE; END IF;
 SELECT * INTO STRICT n FROM notificacion WHERE id=p_id FOR UPDATE; ahora:=clock_timestamp();
 IF n.estado<>'procesando' OR n.bloqueo_id IS DISTINCT FROM p_bloqueo OR n.fecha_bloqueo+interval '5 minutes'<=ahora THEN RETURN false; END IF;
 expirado:=n.fecha_expiracion IS NOT NULL AND n.fecha_expiracion<=ahora;
 IF n.tipo='EMAIL_CAMBIADO_AVISO' THEN invalido:=t.fecha_utilizacion IS NULL;
 ELSIF n.token_usuario_id IS NOT NULL THEN invalido:=NOT u.activo OR t.fecha_revocacion IS NOT NULL OR t.fecha_utilizacion IS NOT NULL OR t.fecha_expiracion<=ahora OR n.destinatario<>CASE WHEN t.tipo='CAMBIO_EMAIL' THEN t.nuevo_email ELSE u.email END;
 ELSE invalido:=n.destinatario<>u.email; END IF;
 IF invalido OR expirado THEN
  -- Este endpoint se llama una sola vez ANTES de iniciar cualquier llamada externa.
  UPDATE notificacion SET estado=CASE WHEN expirado THEN 'expirada' ELSE 'cancelada' END,bloqueo_id=NULL,fecha_bloqueo=NULL,contenido_secreto_cifrado=NULL,ultimo_error='PREFLIGHT_INVALIDO',fecha_actualizacion=ahora WHERE id=n.id; RETURN false;
 END IF; RETURN true;
END; $$;


ALTER FUNCTION tincol.worker_preparar(p_id uuid, p_bloqueo uuid) OWNER TO tincol_owner;

--
-- Name: notificacion; Type: TABLE; Schema: tincol; Owner: tincol_owner
--

CREATE TABLE tincol.notificacion (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    usuario_id integer NOT NULL,
    pedido_id integer,
    token_usuario_id uuid,
    tipo character varying(40) NOT NULL,
    clave_idempotencia character varying(200) NOT NULL,
    destinatario character varying(254) NOT NULL,
    datos jsonb NOT NULL,
    contenido_secreto_cifrado bytea,
    estado character varying(20) DEFAULT 'pendiente'::character varying NOT NULL,
    intentos integer DEFAULT 0 NOT NULL,
    max_intentos integer DEFAULT 5 NOT NULL,
    intentos_ciclo integer DEFAULT 0 NOT NULL,
    ultimo_error text,
    proveedor_mensaje_id character varying(255),
    bloqueo_id uuid,
    fecha_bloqueo timestamp with time zone,
    fecha_creacion timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    fecha_disponible timestamp with time zone NOT NULL,
    fecha_expiracion timestamp with time zone,
    fecha_ultimo_intento timestamp with time zone,
    fecha_envio timestamp with time zone,
    fecha_actualizacion timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    reactivaciones integer DEFAULT 0 NOT NULL,
    usuario_reactivador_id integer,
    fecha_reactivacion timestamp with time zone,
    motivo_reactivacion text,
    CONSTRAINT ck_notificacion_01 CHECK ((id <> '00000000-0000-0000-0000-000000000000'::uuid)),
    CONSTRAINT ck_notificacion_02 CHECK ((("substring"((id)::text, 15, 1) = '4'::text) AND ("substring"((id)::text, 20, 1) = ANY (ARRAY['8'::text, '9'::text, 'a'::text, 'b'::text])))),
    CONSTRAINT ck_notificacion_03 CHECK ((usuario_id > 0)),
    CONSTRAINT ck_notificacion_04 CHECK ((pedido_id > 0)),
    CONSTRAINT ck_notificacion_05 CHECK ((token_usuario_id <> '00000000-0000-0000-0000-000000000000'::uuid)),
    CONSTRAINT ck_notificacion_06 CHECK (((tipo IS NULL) OR ((tipo)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_notificacion_07 CHECK (((clave_idempotencia IS NULL) OR ((clave_idempotencia)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_notificacion_08 CHECK (((destinatario IS NULL) OR ((destinatario)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_notificacion_09 CHECK (((datos IS NULL) OR ((jsonb_typeof(datos) = 'object'::text) AND COALESCE(((jsonb_typeof((datos -> 'version'::text)) = 'number'::text) AND ((datos ->> 'version'::text) ~ '^[1-9][0-9]*$'::text)), false)))),
    CONSTRAINT ck_notificacion_10 CHECK (((estado IS NULL) OR ((estado)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_notificacion_11 CHECK (((ultimo_error IS NULL) OR (ultimo_error ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_notificacion_12 CHECK (((proveedor_mensaje_id IS NULL) OR ((proveedor_mensaje_id)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_notificacion_13 CHECK (isfinite(fecha_bloqueo)),
    CONSTRAINT ck_notificacion_14 CHECK (isfinite(fecha_creacion)),
    CONSTRAINT ck_notificacion_15 CHECK (isfinite(fecha_disponible)),
    CONSTRAINT ck_notificacion_16 CHECK (isfinite(fecha_expiracion)),
    CONSTRAINT ck_notificacion_17 CHECK (isfinite(fecha_ultimo_intento)),
    CONSTRAINT ck_notificacion_18 CHECK (isfinite(fecha_envio)),
    CONSTRAINT ck_notificacion_19 CHECK (isfinite(fecha_actualizacion)),
    CONSTRAINT ck_notificacion_20 CHECK ((usuario_reactivador_id > 0)),
    CONSTRAINT ck_notificacion_21 CHECK (isfinite(fecha_reactivacion)),
    CONSTRAINT ck_notificacion_22 CHECK (((motivo_reactivacion IS NULL) OR (motivo_reactivacion ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_notificacion_23 CHECK ((fecha_actualizacion >= fecha_creacion)),
    CONSTRAINT ck_notificacion_24 CHECK (((estado)::text = ANY (ARRAY[('pendiente'::character varying)::text, ('procesando'::character varying)::text, ('enviada'::character varying)::text, ('fallida'::character varying)::text, ('expirada'::character varying)::text, ('cancelada'::character varying)::text]))),
    CONSTRAINT ck_notificacion_25 CHECK (((tipo)::text = ANY (ARRAY[('PEDIDO_CREADO'::character varying)::text, ('PAGO_APROBADO'::character varying)::text, ('PAGO_RECHAZADO'::character varying)::text, ('PEDIDO_CANCELADO'::character varying)::text, ('REEMBOLSO_COMPLETADO'::character varying)::text, ('PEDIDO_ENVIADO'::character varying)::text, ('PEDIDO_ENTREGADO'::character varying)::text, ('RECUPERACION_PASSWORD'::character varying)::text, ('CAMBIO_EMAIL'::character varying)::text, ('VERIFICACION_EMAIL'::character varying)::text, ('EMAIL_CAMBIADO_AVISO'::character varying)::text]))),
    CONSTRAINT ck_notificacion_26 CHECK (((num_nonnulls(pedido_id, token_usuario_id) = 1) AND (((tipo)::text = ANY (ARRAY[('RECUPERACION_PASSWORD'::character varying)::text, ('CAMBIO_EMAIL'::character varying)::text, ('VERIFICACION_EMAIL'::character varying)::text, ('EMAIL_CAMBIADO_AVISO'::character varying)::text])) = (token_usuario_id IS NOT NULL)) AND ((token_usuario_id IS NULL) OR (fecha_expiracion IS NOT NULL)) AND (((tipo)::text = ANY (ARRAY[('RECUPERACION_PASSWORD'::character varying)::text, ('CAMBIO_EMAIL'::character varying)::text, ('VERIFICACION_EMAIL'::character varying)::text])) OR (contenido_secreto_cifrado IS NULL)) AND (((estado)::text = ANY (ARRAY[('pendiente'::character varying)::text, ('procesando'::character varying)::text])) OR (contenido_secreto_cifrado IS NULL)) AND (((estado)::text <> ALL (ARRAY[('pendiente'::character varying)::text, ('procesando'::character varying)::text])) OR ((tipo)::text <> ALL (ARRAY[('RECUPERACION_PASSWORD'::character varying)::text, ('CAMBIO_EMAIL'::character varying)::text, ('VERIFICACION_EMAIL'::character varying)::text])) OR (contenido_secreto_cifrado IS NOT NULL)))),
    CONSTRAINT ck_notificacion_27 CHECK ((((estado)::text = 'procesando'::text) = ((bloqueo_id IS NOT NULL) AND (fecha_bloqueo IS NOT NULL)))),
    CONSTRAINT ck_notificacion_28 CHECK ((((bloqueo_id IS NULL) AND (fecha_bloqueo IS NULL)) OR ((bloqueo_id IS NOT NULL) AND (fecha_bloqueo IS NOT NULL)))),
    CONSTRAINT ck_notificacion_29 CHECK (((((estado)::text = 'enviada'::text) = (fecha_envio IS NOT NULL)) AND ((intentos_ciclo >= 0) AND (intentos_ciclo <= max_intentos)) AND (max_intentos = 5) AND (intentos >= intentos_ciclo) AND ((intentos > 0) = (fecha_ultimo_intento IS NOT NULL)) AND (reactivaciones >= 0))),
    CONSTRAINT ck_notificacion_30 CHECK (((reactivaciones > 0) = ((usuario_reactivador_id IS NOT NULL) AND (fecha_reactivacion IS NOT NULL) AND (motivo_reactivacion IS NOT NULL)))),
    CONSTRAINT ck_notificacion_31 CHECK ((((usuario_reactivador_id IS NULL) AND (fecha_reactivacion IS NULL) AND (motivo_reactivacion IS NULL)) OR ((usuario_reactivador_id IS NOT NULL) AND (fecha_reactivacion IS NOT NULL) AND (motivo_reactivacion IS NOT NULL)))),
    CONSTRAINT ck_notificacion_32 CHECK ((((reactivaciones = 0) OR (pedido_id IS NOT NULL)) AND (fecha_reactivacion >= fecha_creacion) AND (fecha_expiracion > fecha_creacion) AND (fecha_disponible >= fecha_creacion) AND (fecha_envio >= fecha_creacion) AND (fecha_ultimo_intento >= fecha_creacion) AND (fecha_bloqueo >= fecha_creacion))),
    CONSTRAINT ck_notificacion_bloqueo_no_cero CHECK ((bloqueo_id <> '00000000-0000-0000-0000-000000000000'::uuid)),
    CONSTRAINT ck_notificacion_clave_idempotencia_trim CHECK (((clave_idempotencia)::text !~ '^[[:space:]]|[[:space:]]$'::text)),
    CONSTRAINT ck_notificacion_documento_v1 CHECK (COALESCE((((datos ->> 'version'::text) = '1'::text) AND
CASE
    WHEN (pedido_id IS NULL) THEN ((datos - ARRAY['version'::text]) = '{}'::jsonb)
    ELSE ((jsonb_typeof((datos -> 'codigo_pedido'::text)) = 'string'::text) AND ((datos ->> 'moneda'::text) = 'BOB'::text) AND (jsonb_typeof((datos -> 'total'::text)) = 'string'::text) AND ((datos ->> 'total'::text) ~ '^[0-9]{1,10}([.][0-9]{1,2})?$'::text) AND ((datos - ARRAY['version'::text, 'codigo_pedido'::text, 'moneda'::text, 'total'::text, 'pago_id'::text, 'reembolso_id'::text, 'monto'::text]) = '{}'::jsonb))
END), false)),
    CONSTRAINT ck_notificacion_email_canonico CHECK ((((destinatario)::text = lower((btrim((destinatario)::text) COLLATE "C"))) AND (((destinatario)::text COLLATE "C") ~ '^[!-~]+$'::text) AND ((destinatario)::text ~ '^[^@[:space:]]+@[^@[:space:]]+$'::text)))
);


ALTER TABLE tincol.notificacion OWNER TO tincol_owner;

--
-- Name: worker_reclamar(integer, boolean); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.worker_reclamar(p_limite integer, p_seguridad boolean) RETURNS SETOF tincol.notificacion
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
BEGIN
 PERFORM exigir(p_limite BETWEEN 1 AND 100 AND p_seguridad IS NOT NULL,'Lote invalido');
 RETURN QUERY WITH elegibles AS (SELECT id FROM notificacion WHERE estado='pendiente' AND fecha_disponible<=clock_timestamp() AND (fecha_expiracion IS NULL OR fecha_expiracion>clock_timestamp()) AND intentos_ciclo<max_intentos AND (token_usuario_id IS NOT NULL)=p_seguridad ORDER BY fecha_disponible,id LIMIT p_limite FOR UPDATE SKIP LOCKED)
 UPDATE notificacion n SET estado='procesando',bloqueo_id=gen_random_uuid(),fecha_bloqueo=clock_timestamp(),intentos=n.intentos+1,intentos_ciclo=n.intentos_ciclo+1,fecha_ultimo_intento=clock_timestamp(),fecha_actualizacion=clock_timestamp() FROM elegibles e WHERE n.id=e.id RETURNING n.*;
END; $$;


ALTER FUNCTION tincol.worker_reclamar(p_limite integer, p_seguridad boolean) OWNER TO tincol_owner;

--
-- Name: worker_resultado(uuid, uuid, text, text, text, timestamp with time zone); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.worker_resultado(p_id uuid, p_bloqueo uuid, p_resultado text, p_error text DEFAULT NULL::text, p_proveedor_id text DEFAULT NULL::text, p_reintentar_despues timestamp with time zone DEFAULT NULL::timestamp with time zone) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
DECLARE n notificacion; ahora timestamptz; disp timestamptz; nuevo text; error_final text;
BEGIN
 SELECT * INTO n FROM notificacion WHERE id=p_id FOR UPDATE;
 IF NOT FOUND OR n.estado<>'procesando' OR n.bloqueo_id IS DISTINCT FROM p_bloqueo THEN RETURN false; END IF;
 PERFORM exigir(p_resultado IN ('aceptado','transitorio_no_aceptado','permanente_no_aceptado','incierto'),'Resultado externo invalido'); ahora:=clock_timestamp();
 error_final:=p_error; disp:=n.fecha_disponible;
 IF p_resultado='aceptado' THEN nuevo:='enviada'; error_final:=NULL;
 ELSIF p_resultado='incierto' THEN nuevo:='fallida'; error_final:='RESULTADO_ENVIO_INCIERTO';
 ELSIF p_resultado='transitorio_no_aceptado' AND n.intentos_ciclo<n.max_intentos THEN
  disp:=ahora+make_interval(secs=>CASE WHEN n.token_usuario_id IS NULL THEN (ARRAY[60,300,900,3600])[n.intentos_ciclo] ELSE (ARRAY[15,30,60,120])[n.intentos_ciclo] END);
  disp:=greatest(disp,p_reintentar_despues);
  nuevo:=CASE WHEN n.fecha_expiracion IS NOT NULL AND n.fecha_expiracion<=disp THEN 'expirada' ELSE 'pendiente' END;
 ELSE nuevo:='fallida'; END IF;
 UPDATE notificacion SET estado=nuevo,fecha_disponible=disp,bloqueo_id=NULL,fecha_bloqueo=NULL,ultimo_error=CASE WHEN nuevo='fallida' AND error_final IS NULL THEN 'FALLO_NO_ACEPTADO' ELSE left(error_final,2000) END,proveedor_mensaje_id=coalesce(p_proveedor_id,proveedor_mensaje_id),fecha_envio=CASE WHEN nuevo='enviada' THEN ahora END,contenido_secreto_cifrado=CASE WHEN nuevo='pendiente' THEN contenido_secreto_cifrado END,fecha_actualizacion=ahora WHERE id=n.id; RETURN true;
END; $$;


ALTER FUNCTION tincol.worker_resultado(p_id uuid, p_bloqueo uuid, p_resultado text, p_error text, p_proveedor_id text, p_reintentar_despues timestamp with time zone) OWNER TO tincol_owner;

--
-- Name: worker_vencimientos(integer); Type: FUNCTION; Schema: tincol; Owner: tincol_owner
--

CREATE FUNCTION tincol.worker_vencimientos(p_limite integer DEFAULT 100) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'tincol', 'pg_temp'
    AS $$
DECLARE n integer;
BEGIN
 PERFORM exigir(p_limite BETWEEN 1 AND 1000,'Lote invalido');
 WITH elegibles AS (SELECT id FROM notificacion WHERE (estado='pendiente' AND fecha_expiracion<=clock_timestamp()) OR (estado='procesando' AND fecha_bloqueo+interval '5 minutes'<=clock_timestamp()) ORDER BY id LIMIT p_limite FOR UPDATE SKIP LOCKED)
 UPDATE notificacion x SET estado=CASE WHEN x.estado='procesando' THEN 'fallida' ELSE 'expirada' END,ultimo_error=CASE WHEN x.estado='procesando' THEN 'RESULTADO_ENVIO_INCIERTO' ELSE 'VENCIMIENTO' END,bloqueo_id=NULL,fecha_bloqueo=NULL,contenido_secreto_cifrado=NULL,fecha_actualizacion=clock_timestamp() FROM elegibles e WHERE x.id=e.id;
 GET DIAGNOSTICS n=ROW_COUNT; RETURN n;
END; $$;


ALTER FUNCTION tincol.worker_vencimientos(p_limite integer) OWNER TO tincol_owner;

--
-- Name: carrito; Type: TABLE; Schema: tincol; Owner: tincol_owner
--

CREATE TABLE tincol.carrito (
    id integer NOT NULL,
    usuario_id integer NOT NULL,
    fecha_creacion timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    fecha_actualizacion timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT ck_carrito_01 CHECK ((id > 0)),
    CONSTRAINT ck_carrito_02 CHECK ((usuario_id > 0)),
    CONSTRAINT ck_carrito_03 CHECK (isfinite(fecha_creacion)),
    CONSTRAINT ck_carrito_04 CHECK (isfinite(fecha_actualizacion)),
    CONSTRAINT ck_carrito_05 CHECK ((fecha_actualizacion >= fecha_creacion))
);


ALTER TABLE tincol.carrito OWNER TO tincol_owner;

--
-- Name: carrito_id_seq; Type: SEQUENCE; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE tincol.carrito ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME tincol.carrito_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: categoria; Type: TABLE; Schema: tincol; Owner: tincol_owner
--

CREATE TABLE tincol.categoria (
    id integer NOT NULL,
    nombre character varying(60) NOT NULL,
    descripcion character varying(255),
    activo boolean DEFAULT true NOT NULL,
    fecha_creacion timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    fecha_actualizacion timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT ck_categoria_01 CHECK ((id > 0)),
    CONSTRAINT ck_categoria_02 CHECK (((nombre IS NULL) OR ((nombre)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_categoria_03 CHECK (((descripcion IS NULL) OR ((descripcion)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_categoria_04 CHECK (isfinite(fecha_creacion)),
    CONSTRAINT ck_categoria_05 CHECK (isfinite(fecha_actualizacion)),
    CONSTRAINT ck_categoria_06 CHECK ((fecha_actualizacion >= fecha_creacion)),
    CONSTRAINT ck_categoria_07 CHECK ((((nombre)::text = NORMALIZE(nombre, NFC)) AND ((nombre)::text !~ '^[[:space:]]|[[:space:]]$'::text)))
);


ALTER TABLE tincol.categoria OWNER TO tincol_owner;

--
-- Name: categoria_id_seq; Type: SEQUENCE; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE tincol.categoria ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME tincol.categoria_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: detalle_pedido; Type: TABLE; Schema: tincol; Owner: tincol_owner
--

CREATE TABLE tincol.detalle_pedido (
    id integer NOT NULL,
    pedido_id integer NOT NULL,
    variante_id integer NOT NULL,
    sku character varying(30) NOT NULL,
    nombre_producto character varying(150) NOT NULL,
    talla character varying(20) NOT NULL,
    cantidad integer NOT NULL,
    precio_unitario numeric(10,2) NOT NULL,
    precio_normal_unitario numeric(10,2) NOT NULL,
    categoria_id integer NOT NULL,
    nombre_categoria character varying(60) NOT NULL,
    CONSTRAINT ck_detalle_pedido_01 CHECK ((id > 0)),
    CONSTRAINT ck_detalle_pedido_02 CHECK ((pedido_id > 0)),
    CONSTRAINT ck_detalle_pedido_03 CHECK ((variante_id > 0)),
    CONSTRAINT ck_detalle_pedido_04 CHECK (((sku IS NULL) OR ((sku)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_detalle_pedido_05 CHECK ((((sku)::text ~ '^TIN-[0-9]{6,}$'::text) AND (split_part((sku)::text, '-'::text, 2) ~ '[1-9]'::text))),
    CONSTRAINT ck_detalle_pedido_06 CHECK (((nombre_producto IS NULL) OR ((nombre_producto)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_detalle_pedido_07 CHECK (((talla IS NULL) OR ((talla)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_detalle_pedido_08 CHECK ((precio_unitario <> ALL (ARRAY['NaN'::numeric, 'Infinity'::numeric, '-Infinity'::numeric]))),
    CONSTRAINT ck_detalle_pedido_09 CHECK ((precio_normal_unitario <> ALL (ARRAY['NaN'::numeric, 'Infinity'::numeric, '-Infinity'::numeric]))),
    CONSTRAINT ck_detalle_pedido_10 CHECK ((categoria_id > 0)),
    CONSTRAINT ck_detalle_pedido_11 CHECK (((nombre_categoria IS NULL) OR ((nombre_categoria)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_detalle_pedido_12 CHECK (((cantidad > 0) AND (precio_unitario > (0)::numeric) AND (precio_normal_unitario >= precio_unitario)))
);


ALTER TABLE tincol.detalle_pedido OWNER TO tincol_owner;

--
-- Name: detalle_pedido_id_seq; Type: SEQUENCE; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE tincol.detalle_pedido ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME tincol.detalle_pedido_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: direccion_envio; Type: TABLE; Schema: tincol; Owner: tincol_owner
--

CREATE TABLE tincol.direccion_envio (
    id integer NOT NULL,
    usuario_id integer NOT NULL,
    alias character varying(50),
    destinatario character varying(150) NOT NULL,
    telefono character varying(20) NOT NULL,
    departamento character varying(80) DEFAULT 'LA_PAZ'::character varying NOT NULL,
    ciudad character varying(80) NOT NULL,
    zona character varying(100) NOT NULL,
    direccion character varying(255) NOT NULL,
    referencia text,
    predeterminada boolean DEFAULT false NOT NULL,
    activo boolean DEFAULT true NOT NULL,
    fecha_creacion timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    fecha_actualizacion timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT ck_direccion_envio_01 CHECK ((id > 0)),
    CONSTRAINT ck_direccion_envio_02 CHECK ((usuario_id > 0)),
    CONSTRAINT ck_direccion_envio_03 CHECK (((alias IS NULL) OR ((alias)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_direccion_envio_04 CHECK (((destinatario IS NULL) OR ((destinatario)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_direccion_envio_05 CHECK (((telefono IS NULL) OR ((telefono)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_direccion_envio_06 CHECK (((departamento IS NULL) OR ((departamento)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_direccion_envio_07 CHECK (((ciudad IS NULL) OR ((ciudad)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_direccion_envio_08 CHECK (((zona IS NULL) OR ((zona)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_direccion_envio_09 CHECK (((direccion IS NULL) OR ((direccion)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_direccion_envio_10 CHECK (((referencia IS NULL) OR (referencia ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_direccion_envio_11 CHECK (isfinite(fecha_creacion)),
    CONSTRAINT ck_direccion_envio_12 CHECK (isfinite(fecha_actualizacion)),
    CONSTRAINT ck_direccion_envio_13 CHECK ((fecha_actualizacion >= fecha_creacion)),
    CONSTRAINT ck_direccion_envio_14 CHECK ((((departamento)::text = 'LA_PAZ'::text) AND ((ciudad)::text = ANY (ARRAY[('LA_PAZ'::character varying)::text, ('EL_ALTO'::character varying)::text])) AND ((NOT predeterminada) OR activo)))
);


ALTER TABLE tincol.direccion_envio OWNER TO tincol_owner;

--
-- Name: direccion_envio_id_seq; Type: SEQUENCE; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE tincol.direccion_envio ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME tincol.direccion_envio_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: envio; Type: TABLE; Schema: tincol; Owner: tincol_owner
--

CREATE TABLE tincol.envio (
    id integer NOT NULL,
    pedido_id integer NOT NULL,
    transportista character varying(150) NOT NULL,
    numero_seguimiento character varying(100),
    estado character varying(30) DEFAULT 'en_transito'::character varying NOT NULL,
    observaciones text,
    evidencia_entrega_url character varying(500),
    evidencia_retorno_url character varying(500),
    observaciones_retorno text,
    usuario_despacho_id integer NOT NULL,
    usuario_entrega_id integer,
    usuario_retorno_id integer,
    fecha_despacho timestamp with time zone NOT NULL,
    fecha_entrega timestamp with time zone,
    fecha_retorno timestamp with time zone,
    fecha_actualizacion timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    inspeccion_retorno jsonb,
    CONSTRAINT ck_envio_01 CHECK ((id > 0)),
    CONSTRAINT ck_envio_02 CHECK ((pedido_id > 0)),
    CONSTRAINT ck_envio_03 CHECK (((transportista IS NULL) OR ((transportista)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_envio_04 CHECK (((numero_seguimiento IS NULL) OR ((numero_seguimiento)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_envio_05 CHECK (((estado IS NULL) OR ((estado)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_envio_06 CHECK (((observaciones IS NULL) OR (observaciones ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_envio_07 CHECK (((evidencia_entrega_url IS NULL) OR ((evidencia_entrega_url)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_envio_08 CHECK (((evidencia_retorno_url IS NULL) OR ((evidencia_retorno_url)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_envio_09 CHECK (((observaciones_retorno IS NULL) OR (observaciones_retorno ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_envio_10 CHECK ((usuario_despacho_id > 0)),
    CONSTRAINT ck_envio_11 CHECK ((usuario_entrega_id > 0)),
    CONSTRAINT ck_envio_12 CHECK ((usuario_retorno_id > 0)),
    CONSTRAINT ck_envio_13 CHECK (isfinite(fecha_despacho)),
    CONSTRAINT ck_envio_14 CHECK (isfinite(fecha_entrega)),
    CONSTRAINT ck_envio_15 CHECK (isfinite(fecha_retorno)),
    CONSTRAINT ck_envio_16 CHECK (isfinite(fecha_actualizacion)),
    CONSTRAINT ck_envio_17 CHECK (((inspeccion_retorno IS NULL) OR ((jsonb_typeof(inspeccion_retorno) = 'object'::text) AND COALESCE(((jsonb_typeof((inspeccion_retorno -> 'version'::text)) = 'number'::text) AND ((inspeccion_retorno ->> 'version'::text) ~ '^[1-9][0-9]*$'::text)), false)))),
    CONSTRAINT ck_envio_18 CHECK ((fecha_actualizacion >= fecha_despacho)),
    CONSTRAINT ck_envio_19 CHECK (((estado)::text = ANY (ARRAY[('en_transito'::character varying)::text, ('entregado'::character varying)::text, ('retorno_pendiente'::character varying)::text, ('retornado'::character varying)::text, ('perdida_confirmada'::character varying)::text]))),
    CONSTRAINT ck_envio_20 CHECK ((((estado)::text = 'entregado'::text) = ((usuario_entrega_id IS NOT NULL) AND (fecha_entrega IS NOT NULL)))),
    CONSTRAINT ck_envio_21 CHECK ((((usuario_entrega_id IS NULL) AND (fecha_entrega IS NULL)) OR ((usuario_entrega_id IS NOT NULL) AND (fecha_entrega IS NOT NULL)))),
    CONSTRAINT ck_envio_22 CHECK ((((estado)::text = 'entregado'::text) OR (evidencia_entrega_url IS NULL))),
    CONSTRAINT ck_envio_23 CHECK ((((evidencia_retorno_url IS NULL) AND (observaciones_retorno IS NULL) AND (usuario_retorno_id IS NULL) AND (fecha_retorno IS NULL)) OR ((evidencia_retorno_url IS NOT NULL) AND (observaciones_retorno IS NOT NULL) AND (usuario_retorno_id IS NOT NULL) AND (fecha_retorno IS NOT NULL)))),
    CONSTRAINT ck_envio_24 CHECK (((((estado)::text = ANY (ARRAY[('retornado'::character varying)::text, ('perdida_confirmada'::character varying)::text])) = (inspeccion_retorno IS NOT NULL)) AND (((estado)::text <> 'retornado'::text) OR (fecha_retorno IS NOT NULL)) AND (((estado)::text = ANY (ARRAY[('retornado'::character varying)::text, ('perdida_confirmada'::character varying)::text])) OR (fecha_retorno IS NULL)) AND (fecha_entrega >= fecha_despacho) AND (fecha_retorno >= fecha_despacho)))
);


ALTER TABLE tincol.envio OWNER TO tincol_owner;

--
-- Name: envio_id_seq; Type: SEQUENCE; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE tincol.envio ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME tincol.envio_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: historial_pedido; Type: TABLE; Schema: tincol; Owner: tincol_owner
--

CREATE TABLE tincol.historial_pedido (
    id bigint NOT NULL,
    pedido_id integer NOT NULL,
    usuario_id integer NOT NULL,
    estado_anterior character varying(20),
    estado_nuevo character varying(20) NOT NULL,
    motivo text,
    fecha timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT ck_historial_pedido_01 CHECK ((id > 0)),
    CONSTRAINT ck_historial_pedido_02 CHECK ((pedido_id > 0)),
    CONSTRAINT ck_historial_pedido_03 CHECK ((usuario_id > 0)),
    CONSTRAINT ck_historial_pedido_04 CHECK (((estado_anterior IS NULL) OR ((estado_anterior)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_historial_pedido_05 CHECK (((estado_nuevo IS NULL) OR ((estado_nuevo)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_historial_pedido_06 CHECK (((motivo IS NULL) OR (motivo ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_historial_pedido_07 CHECK (isfinite(fecha)),
    CONSTRAINT ck_historial_pedido_08 CHECK ((((estado_anterior IS NULL) AND ((estado_nuevo)::text = 'pendiente'::text)) OR ((estado_anterior IS NOT NULL) AND ((((estado_anterior)::text = 'pendiente'::text) AND ((estado_nuevo)::text = ANY (ARRAY[('pagado'::character varying)::text, ('cancelado'::character varying)::text]))) OR (((estado_anterior)::text = 'pagado'::text) AND ((estado_nuevo)::text = ANY (ARRAY[('enviado'::character varying)::text, ('entregado'::character varying)::text, ('cancelado'::character varying)::text]))) OR (((estado_anterior)::text = 'enviado'::text) AND ((estado_nuevo)::text = ANY (ARRAY[('entregado'::character varying)::text, ('cancelado'::character varying)::text]))))))),
    CONSTRAINT ck_historial_pedido_09 CHECK ((((estado_nuevo)::text <> 'cancelado'::text) OR (motivo IS NOT NULL)))
);


ALTER TABLE tincol.historial_pedido OWNER TO tincol_owner;

--
-- Name: historial_pedido_id_seq; Type: SEQUENCE; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE tincol.historial_pedido ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME tincol.historial_pedido_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: incidencia_envio; Type: TABLE; Schema: tincol; Owner: tincol_owner
--

CREATE TABLE tincol.incidencia_envio (
    id bigint NOT NULL,
    envio_id integer NOT NULL,
    usuario_registro_id integer NOT NULL,
    usuario_resolutor_id integer,
    tipo character varying(40) NOT NULL,
    estado character varying(20) DEFAULT 'pendiente'::character varying NOT NULL,
    descripcion text NOT NULL,
    resolucion text,
    evidencia_url character varying(500),
    fecha_incidente timestamp with time zone NOT NULL,
    fecha_registro timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    fecha_reintento timestamp with time zone,
    fecha_resolucion timestamp with time zone,
    CONSTRAINT ck_incidencia_envio_01 CHECK ((id > 0)),
    CONSTRAINT ck_incidencia_envio_02 CHECK ((envio_id > 0)),
    CONSTRAINT ck_incidencia_envio_03 CHECK ((usuario_registro_id > 0)),
    CONSTRAINT ck_incidencia_envio_04 CHECK ((usuario_resolutor_id > 0)),
    CONSTRAINT ck_incidencia_envio_05 CHECK (((tipo IS NULL) OR ((tipo)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_incidencia_envio_06 CHECK (((estado IS NULL) OR ((estado)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_incidencia_envio_07 CHECK (((descripcion IS NULL) OR (descripcion ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_incidencia_envio_08 CHECK (((resolucion IS NULL) OR (resolucion ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_incidencia_envio_09 CHECK (((evidencia_url IS NULL) OR ((evidencia_url)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_incidencia_envio_10 CHECK (isfinite(fecha_incidente)),
    CONSTRAINT ck_incidencia_envio_11 CHECK (isfinite(fecha_registro)),
    CONSTRAINT ck_incidencia_envio_12 CHECK (isfinite(fecha_reintento)),
    CONSTRAINT ck_incidencia_envio_13 CHECK (isfinite(fecha_resolucion)),
    CONSTRAINT ck_incidencia_envio_14 CHECK (((estado)::text = ANY (ARRAY[('pendiente'::character varying)::text, ('en_gestion'::character varying)::text, ('resuelta'::character varying)::text]))),
    CONSTRAINT ck_incidencia_envio_15 CHECK (((tipo)::text = ANY (ARRAY[('DESTINATARIO_AUSENTE'::character varying)::text, ('DIRECCION_NO_LOCALIZADA'::character varying)::text, ('CONTACTO_NO_DISPONIBLE'::character varying)::text, ('RETRASO_TRANSPORTISTA'::character varying)::text, ('RECHAZO_RECEPCION'::character varying)::text, ('MERCADERIA_DANADA'::character varying)::text, ('EXTRAVIO_MERCADERIA'::character varying)::text, ('OTRO'::character varying)::text]))),
    CONSTRAINT ck_incidencia_envio_16 CHECK ((((estado)::text = 'resuelta'::text) = ((usuario_resolutor_id IS NOT NULL) AND (resolucion IS NOT NULL) AND (fecha_resolucion IS NOT NULL)))),
    CONSTRAINT ck_incidencia_envio_17 CHECK ((((usuario_resolutor_id IS NULL) AND (resolucion IS NULL) AND (fecha_resolucion IS NULL)) OR ((usuario_resolutor_id IS NOT NULL) AND (resolucion IS NOT NULL) AND (fecha_resolucion IS NOT NULL)))),
    CONSTRAINT ck_incidencia_envio_18 CHECK (((fecha_registro >= fecha_incidente) AND (fecha_resolucion >= fecha_registro) AND (fecha_reintento >= fecha_incidente)))
);


ALTER TABLE tincol.incidencia_envio OWNER TO tincol_owner;

--
-- Name: incidencia_envio_id_seq; Type: SEQUENCE; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE tincol.incidencia_envio ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME tincol.incidencia_envio_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: incidencia_pago; Type: TABLE; Schema: tincol; Owner: tincol_owner
--

CREATE TABLE tincol.incidencia_pago (
    id integer NOT NULL,
    pedido_id integer NOT NULL,
    pago_id integer,
    metodo_pago_id integer NOT NULL,
    usuario_registro_id integer NOT NULL,
    usuario_resolutor_id integer,
    tipo character varying(40) NOT NULL,
    estado character varying(20) DEFAULT 'pendiente'::character varying NOT NULL,
    monto_recibido numeric(12,2) NOT NULL,
    monto_a_devolver numeric(12,2),
    referencia_transaccion character varying(100),
    clave_transferencia character varying(255),
    evidencia_url character varying(500),
    descripcion text NOT NULL,
    resolucion text,
    fecha_transaccion timestamp with time zone,
    fecha_verificacion timestamp with time zone,
    fecha_registro timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    fecha_resolucion timestamp with time zone,
    CONSTRAINT ck_incidencia_pago_01 CHECK ((id > 0)),
    CONSTRAINT ck_incidencia_pago_02 CHECK ((pedido_id > 0)),
    CONSTRAINT ck_incidencia_pago_03 CHECK ((pago_id > 0)),
    CONSTRAINT ck_incidencia_pago_04 CHECK ((metodo_pago_id > 0)),
    CONSTRAINT ck_incidencia_pago_05 CHECK ((usuario_registro_id > 0)),
    CONSTRAINT ck_incidencia_pago_06 CHECK ((usuario_resolutor_id > 0)),
    CONSTRAINT ck_incidencia_pago_07 CHECK (((tipo IS NULL) OR ((tipo)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_incidencia_pago_08 CHECK (((estado IS NULL) OR ((estado)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_incidencia_pago_09 CHECK ((monto_recibido <> ALL (ARRAY['NaN'::numeric, 'Infinity'::numeric, '-Infinity'::numeric]))),
    CONSTRAINT ck_incidencia_pago_10 CHECK ((monto_a_devolver <> ALL (ARRAY['NaN'::numeric, 'Infinity'::numeric, '-Infinity'::numeric]))),
    CONSTRAINT ck_incidencia_pago_11 CHECK (((referencia_transaccion IS NULL) OR ((referencia_transaccion)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_incidencia_pago_12 CHECK (((clave_transferencia IS NULL) OR ((clave_transferencia)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_incidencia_pago_13 CHECK (((evidencia_url IS NULL) OR ((evidencia_url)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_incidencia_pago_14 CHECK (((descripcion IS NULL) OR (descripcion ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_incidencia_pago_15 CHECK (((resolucion IS NULL) OR (resolucion ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_incidencia_pago_16 CHECK (isfinite(fecha_transaccion)),
    CONSTRAINT ck_incidencia_pago_17 CHECK (isfinite(fecha_verificacion)),
    CONSTRAINT ck_incidencia_pago_18 CHECK (isfinite(fecha_registro)),
    CONSTRAINT ck_incidencia_pago_19 CHECK (isfinite(fecha_resolucion)),
    CONSTRAINT ck_incidencia_pago_20 CHECK (((estado)::text = ANY (ARRAY[('pendiente'::character varying)::text, ('en_resolucion'::character varying)::text, ('resuelta'::character varying)::text]))),
    CONSTRAINT ck_incidencia_pago_21 CHECK (((tipo)::text = ANY (ARRAY[('PAGO_INSUFICIENTE'::character varying)::text, ('PAGO_EXCEDENTE'::character varying)::text, ('PAGO_DUPLICADO'::character varying)::text, ('PAGO_POSTERIOR_CANCELACION'::character varying)::text, ('PAGO_NO_IDENTIFICADO'::character varying)::text, ('OTRO'::character varying)::text]))),
    CONSTRAINT ck_incidencia_pago_22 CHECK (((monto_recibido >= (0)::numeric) AND ((monto_a_devolver IS NULL) OR ((monto_a_devolver >= (0)::numeric) AND (monto_a_devolver <= monto_recibido))))),
    CONSTRAINT ck_incidencia_pago_23 CHECK (((clave_transferencia IS NOT NULL) = ((pago_id IS NULL) AND (monto_recibido > (0)::numeric) AND (fecha_verificacion IS NOT NULL)))),
    CONSTRAINT ck_incidencia_pago_24 CHECK ((((estado)::text = 'resuelta'::text) = ((usuario_resolutor_id IS NOT NULL) AND (resolucion IS NOT NULL) AND (fecha_resolucion IS NOT NULL)))),
    CONSTRAINT ck_incidencia_pago_25 CHECK ((((usuario_resolutor_id IS NULL) AND (resolucion IS NULL) AND (fecha_resolucion IS NULL)) OR ((usuario_resolutor_id IS NOT NULL) AND (resolucion IS NOT NULL) AND (fecha_resolucion IS NOT NULL)))),
    CONSTRAINT ck_incidencia_pago_26 CHECK (((((estado)::text <> 'resuelta'::text) OR (monto_a_devolver IS NOT NULL)) AND (fecha_resolucion >= fecha_registro))),
    CONSTRAINT ck_incidencia_pago_clave_transferencia_trim CHECK (((clave_transferencia)::text !~ '^[[:space:]]|[[:space:]]$'::text))
);


ALTER TABLE tincol.incidencia_pago OWNER TO tincol_owner;

--
-- Name: incidencia_pago_id_seq; Type: SEQUENCE; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE tincol.incidencia_pago ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME tincol.incidencia_pago_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: intento_entrega; Type: TABLE; Schema: tincol; Owner: tincol_owner
--

CREATE TABLE tincol.intento_entrega (
    id uuid NOT NULL,
    pedido_id integer NOT NULL,
    usuario_inicio_id integer NOT NULL,
    usuario_resolutor_id integer,
    estado character varying(20) DEFAULT 'en_ejecucion'::character varying NOT NULL,
    datos_entrega jsonb NOT NULL,
    fecha_inicio timestamp with time zone NOT NULL,
    fecha_incertidumbre timestamp with time zone,
    motivo_incertidumbre text,
    fecha_resolucion timestamp with time zone,
    evidencia_url character varying(500),
    motivo_resolucion text,
    CONSTRAINT ck_intento_entrega_01 CHECK ((id <> '00000000-0000-0000-0000-000000000000'::uuid)),
    CONSTRAINT ck_intento_entrega_02 CHECK ((("substring"((id)::text, 15, 1) = '4'::text) AND ("substring"((id)::text, 20, 1) = ANY (ARRAY['8'::text, '9'::text, 'a'::text, 'b'::text])))),
    CONSTRAINT ck_intento_entrega_03 CHECK ((pedido_id > 0)),
    CONSTRAINT ck_intento_entrega_04 CHECK ((usuario_inicio_id > 0)),
    CONSTRAINT ck_intento_entrega_05 CHECK ((usuario_resolutor_id > 0)),
    CONSTRAINT ck_intento_entrega_06 CHECK (((estado IS NULL) OR ((estado)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_intento_entrega_07 CHECK (((datos_entrega IS NULL) OR ((jsonb_typeof(datos_entrega) = 'object'::text) AND COALESCE(((jsonb_typeof((datos_entrega -> 'version'::text)) = 'number'::text) AND ((datos_entrega ->> 'version'::text) ~ '^[1-9][0-9]*$'::text)), false)))),
    CONSTRAINT ck_intento_entrega_08 CHECK (isfinite(fecha_inicio)),
    CONSTRAINT ck_intento_entrega_09 CHECK (isfinite(fecha_incertidumbre)),
    CONSTRAINT ck_intento_entrega_10 CHECK (((motivo_incertidumbre IS NULL) OR (motivo_incertidumbre ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_intento_entrega_11 CHECK (isfinite(fecha_resolucion)),
    CONSTRAINT ck_intento_entrega_12 CHECK (((evidencia_url IS NULL) OR ((evidencia_url)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_intento_entrega_13 CHECK (((motivo_resolucion IS NULL) OR (motivo_resolucion ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_intento_entrega_14 CHECK (((estado)::text = ANY (ARRAY[('en_ejecucion'::character varying)::text, ('incierto'::character varying)::text, ('confirmado'::character varying)::text, ('no_ejecutado'::character varying)::text]))),
    CONSTRAINT ck_intento_entrega_15 CHECK ((((fecha_incertidumbre IS NULL) AND (motivo_incertidumbre IS NULL)) OR ((fecha_incertidumbre IS NOT NULL) AND (motivo_incertidumbre IS NOT NULL)))),
    CONSTRAINT ck_intento_entrega_16 CHECK (((((estado)::text <> 'incierto'::text) OR (fecha_incertidumbre IS NOT NULL)) AND (((estado)::text <> 'en_ejecucion'::text) OR (fecha_incertidumbre IS NULL)) AND (fecha_incertidumbre >= fecha_inicio) AND (fecha_resolucion >= fecha_inicio) AND (fecha_resolucion >= fecha_incertidumbre))),
    CONSTRAINT ck_intento_entrega_17 CHECK ((((estado)::text = ANY (ARRAY[('confirmado'::character varying)::text, ('no_ejecutado'::character varying)::text])) = ((usuario_resolutor_id IS NOT NULL) AND (fecha_resolucion IS NOT NULL) AND (motivo_resolucion IS NOT NULL)))),
    CONSTRAINT ck_intento_entrega_18 CHECK ((((usuario_resolutor_id IS NULL) AND (fecha_resolucion IS NULL) AND (motivo_resolucion IS NULL)) OR ((usuario_resolutor_id IS NOT NULL) AND (fecha_resolucion IS NOT NULL) AND (motivo_resolucion IS NOT NULL)))),
    CONSTRAINT ck_intento_entrega_19 CHECK ((((estado)::text <> ALL (ARRAY[('confirmado'::character varying)::text, ('no_ejecutado'::character varying)::text])) OR (((estado)::text = 'confirmado'::text) AND (fecha_incertidumbre IS NULL)) OR (evidencia_url IS NOT NULL))),
    CONSTRAINT ck_intento_entrega_documento CHECK (COALESCE((((datos_entrega ->> 'version'::text) = '1'::text) AND ((datos_entrega ->> 'tipo_entrega'::text) = ANY (ARRAY['DOMICILIO'::text, 'RECOJO_TIENDA'::text])) AND ((((datos_entrega ->> 'tipo_entrega'::text) = 'DOMICILIO'::text) AND (jsonb_typeof((datos_entrega -> 'transportista'::text)) = 'string'::text) AND ((datos_entrega ->> 'transportista'::text) ~ '[^[:space:]]'::text)) OR (((datos_entrega ->> 'tipo_entrega'::text) = 'RECOJO_TIENDA'::text) AND ((datos_entrega ->> 'transportista'::text) IS NULL) AND ((datos_entrega ->> 'numero_seguimiento'::text) IS NULL))) AND ((datos_entrega - ARRAY['version'::text, 'tipo_entrega'::text, 'transportista'::text, 'numero_seguimiento'::text, 'observaciones'::text]) = '{}'::jsonb)), false))
);


ALTER TABLE tincol.intento_entrega OWNER TO tincol_owner;

--
-- Name: intento_reembolso; Type: TABLE; Schema: tincol; Owner: tincol_owner
--

CREATE TABLE tincol.intento_reembolso (
    id uuid NOT NULL,
    reembolso_id integer NOT NULL,
    usuario_inicio_id integer NOT NULL,
    usuario_resolutor_id integer,
    estado character varying(20) DEFAULT 'en_ejecucion'::character varying NOT NULL,
    datos_operacion jsonb NOT NULL,
    fecha_inicio timestamp with time zone NOT NULL,
    fecha_incertidumbre timestamp with time zone,
    motivo_incertidumbre text,
    fecha_resolucion timestamp with time zone,
    evidencia_url character varying(500),
    motivo_resolucion text,
    referencia_transaccion character varying(100),
    clave_transferencia character varying(255),
    CONSTRAINT ck_intento_reembolso_01 CHECK ((id <> '00000000-0000-0000-0000-000000000000'::uuid)),
    CONSTRAINT ck_intento_reembolso_02 CHECK ((("substring"((id)::text, 15, 1) = '4'::text) AND ("substring"((id)::text, 20, 1) = ANY (ARRAY['8'::text, '9'::text, 'a'::text, 'b'::text])))),
    CONSTRAINT ck_intento_reembolso_03 CHECK ((reembolso_id > 0)),
    CONSTRAINT ck_intento_reembolso_04 CHECK ((usuario_inicio_id > 0)),
    CONSTRAINT ck_intento_reembolso_05 CHECK ((usuario_resolutor_id > 0)),
    CONSTRAINT ck_intento_reembolso_06 CHECK (((estado IS NULL) OR ((estado)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_intento_reembolso_07 CHECK (((datos_operacion IS NULL) OR ((jsonb_typeof(datos_operacion) = 'object'::text) AND COALESCE(((jsonb_typeof((datos_operacion -> 'version'::text)) = 'number'::text) AND ((datos_operacion ->> 'version'::text) ~ '^[1-9][0-9]*$'::text)), false)))),
    CONSTRAINT ck_intento_reembolso_08 CHECK (isfinite(fecha_inicio)),
    CONSTRAINT ck_intento_reembolso_09 CHECK (isfinite(fecha_incertidumbre)),
    CONSTRAINT ck_intento_reembolso_10 CHECK (((motivo_incertidumbre IS NULL) OR (motivo_incertidumbre ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_intento_reembolso_11 CHECK (isfinite(fecha_resolucion)),
    CONSTRAINT ck_intento_reembolso_12 CHECK (((evidencia_url IS NULL) OR ((evidencia_url)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_intento_reembolso_13 CHECK (((motivo_resolucion IS NULL) OR (motivo_resolucion ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_intento_reembolso_14 CHECK (((referencia_transaccion IS NULL) OR ((referencia_transaccion)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_intento_reembolso_15 CHECK (((clave_transferencia IS NULL) OR ((clave_transferencia)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_intento_reembolso_16 CHECK (((estado)::text = ANY (ARRAY[('en_ejecucion'::character varying)::text, ('incierto'::character varying)::text, ('confirmado'::character varying)::text, ('no_ejecutado'::character varying)::text]))),
    CONSTRAINT ck_intento_reembolso_17 CHECK ((((fecha_incertidumbre IS NULL) AND (motivo_incertidumbre IS NULL)) OR ((fecha_incertidumbre IS NOT NULL) AND (motivo_incertidumbre IS NOT NULL)))),
    CONSTRAINT ck_intento_reembolso_18 CHECK (((((estado)::text <> 'incierto'::text) OR (fecha_incertidumbre IS NOT NULL)) AND (((estado)::text <> 'en_ejecucion'::text) OR (fecha_incertidumbre IS NULL)) AND (fecha_incertidumbre >= fecha_inicio) AND (fecha_resolucion >= fecha_inicio) AND (fecha_resolucion >= fecha_incertidumbre))),
    CONSTRAINT ck_intento_reembolso_19 CHECK ((((estado)::text = ANY (ARRAY[('confirmado'::character varying)::text, ('no_ejecutado'::character varying)::text])) = ((usuario_resolutor_id IS NOT NULL) AND (fecha_resolucion IS NOT NULL) AND (motivo_resolucion IS NOT NULL)))),
    CONSTRAINT ck_intento_reembolso_20 CHECK ((((usuario_resolutor_id IS NULL) AND (fecha_resolucion IS NULL) AND (motivo_resolucion IS NULL)) OR ((usuario_resolutor_id IS NOT NULL) AND (fecha_resolucion IS NOT NULL) AND (motivo_resolucion IS NOT NULL)))),
    CONSTRAINT ck_intento_reembolso_21 CHECK ((((estado)::text <> ALL (ARRAY[('confirmado'::character varying)::text, ('no_ejecutado'::character varying)::text])) OR (evidencia_url IS NOT NULL))),
    CONSTRAINT ck_intento_reembolso_22 CHECK ((((estado)::text = 'confirmado'::text) = (clave_transferencia IS NOT NULL))),
    CONSTRAINT ck_intento_reembolso_clave_transferencia_trim CHECK (((clave_transferencia)::text !~ '^[[:space:]]|[[:space:]]$'::text)),
    CONSTRAINT ck_intento_reembolso_documento CHECK (COALESCE((((datos_operacion ->> 'version'::text) = '1'::text) AND ((datos_operacion ->> 'moneda'::text) = 'BOB'::text) AND (jsonb_typeof((datos_operacion -> 'monto'::text)) = 'string'::text) AND ((datos_operacion ->> 'monto'::text) ~ '^[0-9]{1,10}([.][0-9]{1,2})?$'::text) AND (jsonb_typeof((datos_operacion -> 'cuenta_origen_ref'::text)) = 'string'::text) AND ((datos_operacion ->> 'cuenta_origen_ref'::text) ~ '[^[:space:]]'::text) AND (jsonb_typeof((datos_operacion -> 'cuenta_destino_ref'::text)) = 'string'::text) AND ((datos_operacion ->> 'cuenta_destino_ref'::text) ~ '[^[:space:]]'::text) AND ((datos_operacion - ARRAY['version'::text, 'moneda'::text, 'monto'::text, 'cuenta_origen_ref'::text, 'cuenta_destino_ref'::text]) = '{}'::jsonb)), false))
);


ALTER TABLE tincol.intento_reembolso OWNER TO tincol_owner;

--
-- Name: item_carrito; Type: TABLE; Schema: tincol; Owner: tincol_owner
--

CREATE TABLE tincol.item_carrito (
    id integer NOT NULL,
    carrito_id integer NOT NULL,
    variante_id integer NOT NULL,
    cantidad integer NOT NULL,
    CONSTRAINT ck_item_carrito_01 CHECK ((id > 0)),
    CONSTRAINT ck_item_carrito_02 CHECK ((carrito_id > 0)),
    CONSTRAINT ck_item_carrito_03 CHECK ((variante_id > 0)),
    CONSTRAINT ck_item_carrito_04 CHECK ((cantidad > 0))
);


ALTER TABLE tincol.item_carrito OWNER TO tincol_owner;

--
-- Name: item_carrito_id_seq; Type: SEQUENCE; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE tincol.item_carrito ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME tincol.item_carrito_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: log_acceso; Type: TABLE; Schema: tincol; Owner: tincol_owner
--

CREATE TABLE tincol.log_acceso (
    id bigint NOT NULL,
    usuario_id integer NOT NULL,
    sesion_id uuid NOT NULL,
    evento character varying(10) NOT NULL,
    ip inet NOT NULL,
    navegador character varying(100) NOT NULL,
    user_agent character varying(1024) NOT NULL,
    fecha_hora timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    CONSTRAINT ck_log_acceso_evento CHECK (((evento)::text = ANY ((ARRAY['INGRESO'::character varying, 'SALIDA'::character varying])::text[]))),
    CONSTRAINT ck_log_acceso_navegador CHECK ((length(TRIM(BOTH FROM navegador)) > 0))
);


ALTER TABLE tincol.log_acceso OWNER TO tincol_owner;

--
-- Name: TABLE log_acceso; Type: COMMENT; Schema: tincol; Owner: tincol_owner
--

COMMENT ON TABLE tincol.log_acceso IS 'Historial persistente de ingresos y salidas voluntarias del sistema';


--
-- Name: COLUMN log_acceso.sesion_id; Type: COMMENT; Schema: tincol; Owner: tincol_owner
--

COMMENT ON COLUMN tincol.log_acceso.sesion_id IS 'Identificador historico de la sesion autenticada';


--
-- Name: COLUMN log_acceso.ip; Type: COMMENT; Schema: tincol; Owner: tincol_owner
--

COMMENT ON COLUMN tincol.log_acceso.ip IS 'Direccion IPv4 o IPv6 obtenida por el backend';


--
-- Name: log_acceso_id_seq; Type: SEQUENCE; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE tincol.log_acceso ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME tincol.log_acceso_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: metodo_pago; Type: TABLE; Schema: tincol; Owner: tincol_owner
--

CREATE TABLE tincol.metodo_pago (
    id integer NOT NULL,
    nombre character varying(100) NOT NULL,
    tipo character varying(30) NOT NULL,
    banco character varying(100),
    titular character varying(150) NOT NULL,
    numero_cuenta character varying(50),
    imagen_qr character varying(500),
    instrucciones text,
    activo boolean DEFAULT false NOT NULL,
    fecha_creacion timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    fecha_actualizacion timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT ck_metodo_pago_01 CHECK ((id > 0)),
    CONSTRAINT ck_metodo_pago_02 CHECK (((nombre IS NULL) OR ((nombre)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_metodo_pago_03 CHECK (((tipo IS NULL) OR ((tipo)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_metodo_pago_04 CHECK (((banco IS NULL) OR ((banco)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_metodo_pago_05 CHECK (((titular IS NULL) OR ((titular)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_metodo_pago_06 CHECK (((numero_cuenta IS NULL) OR ((numero_cuenta)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_metodo_pago_07 CHECK (((imagen_qr IS NULL) OR ((imagen_qr)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_metodo_pago_08 CHECK (((instrucciones IS NULL) OR (instrucciones ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_metodo_pago_09 CHECK (isfinite(fecha_creacion)),
    CONSTRAINT ck_metodo_pago_10 CHECK (isfinite(fecha_actualizacion)),
    CONSTRAINT ck_metodo_pago_11 CHECK ((fecha_actualizacion >= fecha_creacion)),
    CONSTRAINT ck_metodo_pago_12 CHECK (((tipo)::text = ANY (ARRAY[('QR'::character varying)::text, ('TRANSFERENCIA'::character varying)::text]))),
    CONSTRAINT ck_metodo_pago_13 CHECK (((((tipo)::text = 'QR'::text) AND (imagen_qr IS NOT NULL)) OR (((tipo)::text = 'TRANSFERENCIA'::text) AND (banco IS NOT NULL) AND (numero_cuenta IS NOT NULL) AND (imagen_qr IS NULL))))
);


ALTER TABLE tincol.metodo_pago OWNER TO tincol_owner;

--
-- Name: metodo_pago_id_seq; Type: SEQUENCE; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE tincol.metodo_pago ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME tincol.metodo_pago_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: movimiento_inventario; Type: TABLE; Schema: tincol; Owner: tincol_owner
--

CREATE TABLE tincol.movimiento_inventario (
    id bigint NOT NULL,
    variante_id integer NOT NULL,
    usuario_id integer NOT NULL,
    pedido_id integer,
    tipo character varying(30) NOT NULL,
    cantidad integer NOT NULL,
    stock_anterior integer NOT NULL,
    stock_posterior integer NOT NULL,
    motivo text,
    fecha timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    recuperacion_id uuid,
    CONSTRAINT ck_movimiento_entrada_recuperacion CHECK ((((tipo)::text <> 'ENTRADA'::text) OR (pedido_id IS NULL) OR (recuperacion_id IS NOT NULL))),
    CONSTRAINT ck_movimiento_inventario_01 CHECK ((id > 0)),
    CONSTRAINT ck_movimiento_inventario_02 CHECK ((variante_id > 0)),
    CONSTRAINT ck_movimiento_inventario_03 CHECK ((usuario_id > 0)),
    CONSTRAINT ck_movimiento_inventario_04 CHECK ((pedido_id > 0)),
    CONSTRAINT ck_movimiento_inventario_05 CHECK (((tipo IS NULL) OR ((tipo)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_movimiento_inventario_06 CHECK (((motivo IS NULL) OR (motivo ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_movimiento_inventario_07 CHECK (isfinite(fecha)),
    CONSTRAINT ck_movimiento_inventario_08 CHECK ((recuperacion_id <> '00000000-0000-0000-0000-000000000000'::uuid)),
    CONSTRAINT ck_movimiento_inventario_09 CHECK (((tipo)::text = ANY (ARRAY[('INICIAL'::character varying)::text, ('ENTRADA'::character varying)::text, ('SALIDA'::character varying)::text, ('PEDIDO'::character varying)::text, ('CANCELACION'::character varying)::text, ('AJUSTE_POSITIVO'::character varying)::text, ('AJUSTE_NEGATIVO'::character varying)::text]))),
    CONSTRAINT ck_movimiento_inventario_10 CHECK (((stock_anterior >= 0) AND (stock_posterior >= 0) AND ((stock_posterior)::bigint = ((stock_anterior)::bigint + cantidad)) AND ((((tipo)::text = ANY (ARRAY[('INICIAL'::character varying)::text, ('ENTRADA'::character varying)::text, ('CANCELACION'::character varying)::text, ('AJUSTE_POSITIVO'::character varying)::text])) AND (cantidad > 0)) OR (((tipo)::text = ANY (ARRAY[('SALIDA'::character varying)::text, ('PEDIDO'::character varying)::text, ('AJUSTE_NEGATIVO'::character varying)::text])) AND (cantidad < 0))) AND (((tipo)::text <> 'INICIAL'::text) OR (stock_anterior = 0)))),
    CONSTRAINT ck_movimiento_inventario_11 CHECK (((((tipo)::text <> ALL (ARRAY[('PEDIDO'::character varying)::text, ('CANCELACION'::character varying)::text])) OR (pedido_id IS NOT NULL)) AND (((tipo)::text <> ALL (ARRAY[('INICIAL'::character varying)::text, ('AJUSTE_POSITIVO'::character varying)::text, ('AJUSTE_NEGATIVO'::character varying)::text])) OR (pedido_id IS NULL)) AND (((tipo)::text = ANY (ARRAY[('PEDIDO'::character varying)::text, ('CANCELACION'::character varying)::text])) OR (motivo IS NOT NULL)) AND ((recuperacion_id IS NULL) OR (((tipo)::text = ANY (ARRAY[('ENTRADA'::character varying)::text, ('SALIDA'::character varying)::text])) AND (pedido_id IS NOT NULL) AND (motivo IS NOT NULL)))))
);


ALTER TABLE tincol.movimiento_inventario OWNER TO tincol_owner;

--
-- Name: movimiento_inventario_id_seq; Type: SEQUENCE; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE tincol.movimiento_inventario ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME tincol.movimiento_inventario_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: pago; Type: TABLE; Schema: tincol; Owner: tincol_owner
--

CREATE TABLE tincol.pago (
    id integer NOT NULL,
    pedido_id integer NOT NULL,
    metodo_pago_id integer NOT NULL,
    monto_esperado numeric(12,2) NOT NULL,
    monto_declarado numeric(12,2),
    monto_verificado numeric(12,2),
    monto_aplicado numeric(12,2) DEFAULT 0.00 NOT NULL,
    referencia_transaccion character varying(100),
    clave_transferencia character varying(255),
    comprobante_url character varying(500),
    estado character varying(20) DEFAULT 'pendiente'::character varying NOT NULL,
    usuario_verificador_id integer,
    motivo_rechazo text,
    fecha_creacion timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    fecha_presentacion timestamp with time zone,
    fecha_revision timestamp with time zone,
    fecha_transaccion timestamp with time zone,
    fecha_verificacion timestamp with time zone,
    CONSTRAINT ck_pago_01 CHECK ((id > 0)),
    CONSTRAINT ck_pago_02 CHECK ((pedido_id > 0)),
    CONSTRAINT ck_pago_03 CHECK ((metodo_pago_id > 0)),
    CONSTRAINT ck_pago_04 CHECK ((monto_esperado <> ALL (ARRAY['NaN'::numeric, 'Infinity'::numeric, '-Infinity'::numeric]))),
    CONSTRAINT ck_pago_05 CHECK ((monto_declarado <> ALL (ARRAY['NaN'::numeric, 'Infinity'::numeric, '-Infinity'::numeric]))),
    CONSTRAINT ck_pago_06 CHECK ((monto_verificado <> ALL (ARRAY['NaN'::numeric, 'Infinity'::numeric, '-Infinity'::numeric]))),
    CONSTRAINT ck_pago_07 CHECK ((monto_aplicado <> ALL (ARRAY['NaN'::numeric, 'Infinity'::numeric, '-Infinity'::numeric]))),
    CONSTRAINT ck_pago_08 CHECK (((referencia_transaccion IS NULL) OR ((referencia_transaccion)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_pago_09 CHECK (((clave_transferencia IS NULL) OR ((clave_transferencia)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_pago_10 CHECK (((comprobante_url IS NULL) OR ((comprobante_url)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_pago_11 CHECK (((estado IS NULL) OR ((estado)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_pago_12 CHECK ((usuario_verificador_id > 0)),
    CONSTRAINT ck_pago_13 CHECK (((motivo_rechazo IS NULL) OR (motivo_rechazo ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_pago_14 CHECK (isfinite(fecha_creacion)),
    CONSTRAINT ck_pago_15 CHECK (isfinite(fecha_presentacion)),
    CONSTRAINT ck_pago_16 CHECK (isfinite(fecha_revision)),
    CONSTRAINT ck_pago_17 CHECK (isfinite(fecha_transaccion)),
    CONSTRAINT ck_pago_18 CHECK (isfinite(fecha_verificacion)),
    CONSTRAINT ck_pago_19 CHECK (((estado)::text = ANY (ARRAY[('pendiente'::character varying)::text, ('en_revision'::character varying)::text, ('aprobado'::character varying)::text, ('rechazado'::character varying)::text]))),
    CONSTRAINT ck_pago_20 CHECK ((((monto_declarado IS NULL) AND (comprobante_url IS NULL) AND (fecha_presentacion IS NULL)) OR ((monto_declarado IS NOT NULL) AND (comprobante_url IS NOT NULL) AND (fecha_presentacion IS NOT NULL)))),
    CONSTRAINT ck_pago_21 CHECK (((monto_esperado > (0)::numeric) AND ((monto_declarado IS NULL) OR (monto_declarado > (0)::numeric)) AND (((estado)::text <> ALL (ARRAY[('en_revision'::character varying)::text, ('aprobado'::character varying)::text])) OR (fecha_presentacion IS NOT NULL)) AND (((estado)::text <> 'pendiente'::text) OR (fecha_presentacion IS NULL)))),
    CONSTRAINT ck_pago_22 CHECK ((((monto_verificado IS NULL) AND (usuario_verificador_id IS NULL) AND (fecha_verificacion IS NULL)) OR ((monto_verificado IS NOT NULL) AND (usuario_verificador_id IS NOT NULL) AND (fecha_verificacion IS NOT NULL)))),
    CONSTRAINT ck_pago_23 CHECK ((((monto_verificado IS NULL) OR (monto_verificado >= (0)::numeric)) AND ((clave_transferencia IS NOT NULL) = COALESCE((monto_verificado > (0)::numeric), false)) AND (((estado)::text <> 'pendiente'::text) OR (monto_verificado IS NULL)))),
    CONSTRAINT ck_pago_24 CHECK (((((estado)::text = 'aprobado'::text) AND (monto_verificado IS NOT NULL) AND (monto_verificado >= monto_esperado) AND (monto_aplicado = monto_esperado)) OR (((estado)::text <> 'aprobado'::text) AND (monto_aplicado = (0)::numeric)))),
    CONSTRAINT ck_pago_25 CHECK (((((estado)::text = 'rechazado'::text) = (motivo_rechazo IS NOT NULL)) AND (((estado)::text = ANY (ARRAY[('aprobado'::character varying)::text, ('rechazado'::character varying)::text])) = (fecha_revision IS NOT NULL)))),
    CONSTRAINT ck_pago_26 CHECK (((fecha_presentacion >= fecha_creacion) AND (fecha_revision >= fecha_creacion) AND (fecha_revision >= fecha_presentacion) AND (fecha_verificacion >= fecha_creacion) AND (fecha_revision >= fecha_verificacion))),
    CONSTRAINT ck_pago_clave_transferencia_trim CHECK (((clave_transferencia)::text !~ '^[[:space:]]|[[:space:]]$'::text))
);


ALTER TABLE tincol.pago OWNER TO tincol_owner;

--
-- Name: pago_id_seq; Type: SEQUENCE; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE tincol.pago ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME tincol.pago_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: pedido; Type: TABLE; Schema: tincol; Owner: tincol_owner
--

CREATE TABLE tincol.pedido (
    id integer NOT NULL,
    codigo character varying(30) NOT NULL,
    usuario_id integer NOT NULL,
    clave_idempotencia uuid NOT NULL,
    hash_solicitud character varying(64) NOT NULL,
    estado character varying(20) DEFAULT 'pendiente'::character varying NOT NULL,
    subtotal numeric(12,2) NOT NULL,
    costo_envio numeric(12,2) NOT NULL,
    total numeric(12,2) NOT NULL,
    tipo_entrega character varying(20) NOT NULL,
    direccion_id integer,
    destinatario_envio character varying(150),
    telefono_envio character varying(20),
    departamento_envio character varying(80),
    ciudad_envio character varying(80),
    zona_envio character varying(100),
    direccion_entrega character varying(255),
    referencia_envio text,
    observaciones text,
    fecha_pedido timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    fecha_actualizacion timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT ck_pedido_01 CHECK ((id > 0)),
    CONSTRAINT ck_pedido_02 CHECK (((codigo IS NULL) OR ((codigo)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_pedido_03 CHECK ((((codigo)::text ~ '^TIN-[0-9]{4}-[0-9]{6,}$'::text) AND (split_part((codigo)::text, '-'::text, 3) ~ '[1-9]'::text))),
    CONSTRAINT ck_pedido_04 CHECK ((usuario_id > 0)),
    CONSTRAINT ck_pedido_05 CHECK (((hash_solicitud IS NULL) OR ((hash_solicitud)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_pedido_06 CHECK (((hash_solicitud)::text ~ '^[0-9a-f]{64}$'::text)),
    CONSTRAINT ck_pedido_07 CHECK (((estado IS NULL) OR ((estado)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_pedido_08 CHECK ((subtotal <> ALL (ARRAY['NaN'::numeric, 'Infinity'::numeric, '-Infinity'::numeric]))),
    CONSTRAINT ck_pedido_09 CHECK ((costo_envio <> ALL (ARRAY['NaN'::numeric, 'Infinity'::numeric, '-Infinity'::numeric]))),
    CONSTRAINT ck_pedido_10 CHECK ((total <> ALL (ARRAY['NaN'::numeric, 'Infinity'::numeric, '-Infinity'::numeric]))),
    CONSTRAINT ck_pedido_11 CHECK (((tipo_entrega IS NULL) OR ((tipo_entrega)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_pedido_12 CHECK ((direccion_id > 0)),
    CONSTRAINT ck_pedido_13 CHECK (((destinatario_envio IS NULL) OR ((destinatario_envio)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_pedido_14 CHECK (((telefono_envio IS NULL) OR ((telefono_envio)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_pedido_15 CHECK (((departamento_envio IS NULL) OR ((departamento_envio)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_pedido_16 CHECK (((ciudad_envio IS NULL) OR ((ciudad_envio)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_pedido_17 CHECK (((zona_envio IS NULL) OR ((zona_envio)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_pedido_18 CHECK (((direccion_entrega IS NULL) OR ((direccion_entrega)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_pedido_19 CHECK (((referencia_envio IS NULL) OR (referencia_envio ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_pedido_20 CHECK (((observaciones IS NULL) OR (observaciones ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_pedido_21 CHECK (isfinite(fecha_pedido)),
    CONSTRAINT ck_pedido_22 CHECK (isfinite(fecha_actualizacion)),
    CONSTRAINT ck_pedido_23 CHECK ((fecha_actualizacion >= fecha_pedido)),
    CONSTRAINT ck_pedido_24 CHECK (((estado)::text = ANY (ARRAY[('pendiente'::character varying)::text, ('pagado'::character varying)::text, ('enviado'::character varying)::text, ('entregado'::character varying)::text, ('cancelado'::character varying)::text]))),
    CONSTRAINT ck_pedido_25 CHECK (((tipo_entrega)::text = ANY (ARRAY[('DOMICILIO'::character varying)::text, ('RECOJO_TIENDA'::character varying)::text]))),
    CONSTRAINT ck_pedido_26 CHECK (((subtotal > (0)::numeric) AND (costo_envio >= (0)::numeric) AND (total = (subtotal + costo_envio)) AND (((tipo_entrega)::text <> 'RECOJO_TIENDA'::text) OR (costo_envio = (0)::numeric)) AND (((estado)::text <> 'enviado'::text) OR ((tipo_entrega)::text = 'DOMICILIO'::text)))),
    CONSTRAINT ck_pedido_27 CHECK (((((tipo_entrega)::text = 'DOMICILIO'::text) AND (num_nonnulls(direccion_id, destinatario_envio, telefono_envio, departamento_envio, ciudad_envio, zona_envio, direccion_entrega) = 7) AND ((departamento_envio)::text = 'LA_PAZ'::text) AND ((ciudad_envio)::text = ANY (ARRAY[('LA_PAZ'::character varying)::text, ('EL_ALTO'::character varying)::text]))) OR (((tipo_entrega)::text = 'RECOJO_TIENDA'::text) AND (num_nonnulls(direccion_id, destinatario_envio, telefono_envio, departamento_envio, ciudad_envio, zona_envio, direccion_entrega, referencia_envio) = 0)))),
    CONSTRAINT ck_pedido_codigo_trim CHECK (((codigo)::text !~ '^[[:space:]]|[[:space:]]$'::text)),
    CONSTRAINT ck_pedido_idempotencia_no_cero CHECK ((clave_idempotencia <> '00000000-0000-0000-0000-000000000000'::uuid))
);


ALTER TABLE tincol.pedido OWNER TO tincol_owner;

--
-- Name: pedido_codigo_seq; Type: SEQUENCE; Schema: tincol; Owner: tincol_owner
--

CREATE SEQUENCE tincol.pedido_codigo_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE tincol.pedido_codigo_seq OWNER TO tincol_owner;

--
-- Name: pedido_id_seq; Type: SEQUENCE; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE tincol.pedido ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME tincol.pedido_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: producto; Type: TABLE; Schema: tincol; Owner: tincol_owner
--

CREATE TABLE tincol.producto (
    id integer NOT NULL,
    categoria_id integer NOT NULL,
    nombre character varying(150) NOT NULL,
    descripcion text NOT NULL,
    precio numeric(10,2) NOT NULL,
    precio_oferta numeric(10,2),
    es_nuevo boolean DEFAULT false NOT NULL,
    destacado boolean DEFAULT false NOT NULL,
    activo boolean DEFAULT true NOT NULL,
    fecha_creacion timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    fecha_actualizacion timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT ck_producto_01 CHECK ((id > 0)),
    CONSTRAINT ck_producto_02 CHECK ((categoria_id > 0)),
    CONSTRAINT ck_producto_03 CHECK (((nombre IS NULL) OR ((nombre)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_producto_04 CHECK (((descripcion IS NULL) OR (descripcion ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_producto_05 CHECK ((precio <> ALL (ARRAY['NaN'::numeric, 'Infinity'::numeric, '-Infinity'::numeric]))),
    CONSTRAINT ck_producto_06 CHECK ((precio_oferta <> ALL (ARRAY['NaN'::numeric, 'Infinity'::numeric, '-Infinity'::numeric]))),
    CONSTRAINT ck_producto_07 CHECK (isfinite(fecha_creacion)),
    CONSTRAINT ck_producto_08 CHECK (isfinite(fecha_actualizacion)),
    CONSTRAINT ck_producto_09 CHECK ((fecha_actualizacion >= fecha_creacion)),
    CONSTRAINT ck_producto_10 CHECK ((((nombre)::text = NORMALIZE(nombre, NFC)) AND ((nombre)::text !~ '^[[:space:]]|[[:space:]]$'::text))),
    CONSTRAINT ck_producto_11 CHECK (((precio > (0)::numeric) AND ((precio_oferta IS NULL) OR ((precio_oferta > (0)::numeric) AND (precio_oferta < precio)))))
);


ALTER TABLE tincol.producto OWNER TO tincol_owner;

--
-- Name: producto_id_seq; Type: SEQUENCE; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE tincol.producto ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME tincol.producto_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: producto_imagen; Type: TABLE; Schema: tincol; Owner: tincol_owner
--

CREATE TABLE tincol.producto_imagen (
    id integer NOT NULL,
    producto_id integer NOT NULL,
    url_imagen character varying(500) NOT NULL,
    orden smallint NOT NULL,
    fecha_creacion timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT ck_producto_imagen_01 CHECK ((id > 0)),
    CONSTRAINT ck_producto_imagen_02 CHECK ((producto_id > 0)),
    CONSTRAINT ck_producto_imagen_03 CHECK (((url_imagen IS NULL) OR ((url_imagen)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_producto_imagen_04 CHECK (isfinite(fecha_creacion)),
    CONSTRAINT ck_producto_imagen_05 CHECK (((orden >= 1) AND (orden <= 5)))
);


ALTER TABLE tincol.producto_imagen OWNER TO tincol_owner;

--
-- Name: producto_imagen_id_seq; Type: SEQUENCE; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE tincol.producto_imagen ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME tincol.producto_imagen_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: recuperacion_mercancia; Type: TABLE; Schema: tincol; Owner: tincol_owner
--

CREATE TABLE tincol.recuperacion_mercancia (
    id uuid NOT NULL,
    detalle_pedido_id integer NOT NULL,
    usuario_id integer NOT NULL,
    clave_evidencia character varying(200) NOT NULL,
    cantidad_recuperada integer NOT NULL,
    cantidad_danada integer NOT NULL,
    evidencia_url character varying(500) NOT NULL,
    motivo text NOT NULL,
    fecha_recuperacion timestamp with time zone NOT NULL,
    fecha_registro timestamp with time zone NOT NULL,
    hash_solicitud character varying(64) NOT NULL,
    CONSTRAINT ck_recuperacion_mercancia_01 CHECK ((id <> '00000000-0000-0000-0000-000000000000'::uuid)),
    CONSTRAINT ck_recuperacion_mercancia_02 CHECK ((("substring"((id)::text, 15, 1) = '4'::text) AND ("substring"((id)::text, 20, 1) = ANY (ARRAY['8'::text, '9'::text, 'a'::text, 'b'::text])))),
    CONSTRAINT ck_recuperacion_mercancia_03 CHECK ((detalle_pedido_id > 0)),
    CONSTRAINT ck_recuperacion_mercancia_04 CHECK ((usuario_id > 0)),
    CONSTRAINT ck_recuperacion_mercancia_05 CHECK (((clave_evidencia IS NULL) OR ((clave_evidencia)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_recuperacion_mercancia_06 CHECK (((evidencia_url IS NULL) OR ((evidencia_url)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_recuperacion_mercancia_07 CHECK (((motivo IS NULL) OR (motivo ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_recuperacion_mercancia_08 CHECK (isfinite(fecha_recuperacion)),
    CONSTRAINT ck_recuperacion_mercancia_09 CHECK (isfinite(fecha_registro)),
    CONSTRAINT ck_recuperacion_mercancia_10 CHECK (((hash_solicitud IS NULL) OR ((hash_solicitud)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_recuperacion_mercancia_11 CHECK (((hash_solicitud)::text ~ '^[0-9a-f]{64}$'::text)),
    CONSTRAINT ck_recuperacion_mercancia_12 CHECK (((cantidad_recuperada > 0) AND ((cantidad_danada >= 0) AND (cantidad_danada <= cantidad_recuperada)) AND (fecha_registro >= fecha_recuperacion))),
    CONSTRAINT ck_recuperacion_mercancia_clave_evidencia_trim CHECK (((clave_evidencia)::text !~ '^[[:space:]]|[[:space:]]$'::text))
);


ALTER TABLE tincol.recuperacion_mercancia OWNER TO tincol_owner;

--
-- Name: reembolso; Type: TABLE; Schema: tincol; Owner: tincol_owner
--

CREATE TABLE tincol.reembolso (
    id integer NOT NULL,
    pago_id integer,
    incidencia_pago_id integer,
    monto numeric(12,2) NOT NULL,
    estado character varying(20) DEFAULT 'pendiente'::character varying NOT NULL,
    motivo text NOT NULL,
    comprobante_url character varying(500),
    referencia_transaccion character varying(100),
    usuario_registro_id integer NOT NULL,
    usuario_confirmador_id integer,
    fecha_creacion timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    fecha_confirmacion timestamp with time zone,
    clave_transferencia character varying(255),
    CONSTRAINT ck_reembolso_01 CHECK ((id > 0)),
    CONSTRAINT ck_reembolso_02 CHECK ((pago_id > 0)),
    CONSTRAINT ck_reembolso_03 CHECK ((incidencia_pago_id > 0)),
    CONSTRAINT ck_reembolso_04 CHECK ((monto <> ALL (ARRAY['NaN'::numeric, 'Infinity'::numeric, '-Infinity'::numeric]))),
    CONSTRAINT ck_reembolso_05 CHECK (((estado IS NULL) OR ((estado)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_reembolso_06 CHECK (((motivo IS NULL) OR (motivo ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_reembolso_07 CHECK (((comprobante_url IS NULL) OR ((comprobante_url)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_reembolso_08 CHECK (((referencia_transaccion IS NULL) OR ((referencia_transaccion)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_reembolso_09 CHECK ((usuario_registro_id > 0)),
    CONSTRAINT ck_reembolso_10 CHECK ((usuario_confirmador_id > 0)),
    CONSTRAINT ck_reembolso_11 CHECK (isfinite(fecha_creacion)),
    CONSTRAINT ck_reembolso_12 CHECK (isfinite(fecha_confirmacion)),
    CONSTRAINT ck_reembolso_13 CHECK (((clave_transferencia IS NULL) OR ((clave_transferencia)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_reembolso_14 CHECK (((estado)::text = ANY (ARRAY[('pendiente'::character varying)::text, ('completado'::character varying)::text]))),
    CONSTRAINT ck_reembolso_15 CHECK (((num_nonnulls(pago_id, incidencia_pago_id) = 1) AND (monto > (0)::numeric))),
    CONSTRAINT ck_reembolso_16 CHECK ((((estado)::text = 'completado'::text) = ((usuario_confirmador_id IS NOT NULL) AND (fecha_confirmacion IS NOT NULL) AND (clave_transferencia IS NOT NULL)))),
    CONSTRAINT ck_reembolso_17 CHECK ((((usuario_confirmador_id IS NULL) AND (fecha_confirmacion IS NULL) AND (clave_transferencia IS NULL)) OR ((usuario_confirmador_id IS NOT NULL) AND (fecha_confirmacion IS NOT NULL) AND (clave_transferencia IS NOT NULL)))),
    CONSTRAINT ck_reembolso_18 CHECK (((((estado)::text <> 'completado'::text) OR (comprobante_url IS NOT NULL)) AND (fecha_confirmacion >= fecha_creacion))),
    CONSTRAINT ck_reembolso_clave_transferencia_trim CHECK (((clave_transferencia)::text !~ '^[[:space:]]|[[:space:]]$'::text))
);


ALTER TABLE tincol.reembolso OWNER TO tincol_owner;

--
-- Name: reembolso_id_seq; Type: SEQUENCE; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE tincol.reembolso ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME tincol.reembolso_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: sesion_usuario; Type: TABLE; Schema: tincol; Owner: tincol_owner
--

CREATE TABLE tincol.sesion_usuario (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    usuario_id integer NOT NULL,
    refresh_token_hash character varying(255) NOT NULL,
    fecha_creacion timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    fecha_expiracion timestamp with time zone NOT NULL,
    ultima_actividad timestamp with time zone NOT NULL,
    fecha_revocacion timestamp with time zone,
    motivo_revocacion character varying(50),
    CONSTRAINT ck_sesion_usuario_01 CHECK ((id <> '00000000-0000-0000-0000-000000000000'::uuid)),
    CONSTRAINT ck_sesion_usuario_02 CHECK ((("substring"((id)::text, 15, 1) = '4'::text) AND ("substring"((id)::text, 20, 1) = ANY (ARRAY['8'::text, '9'::text, 'a'::text, 'b'::text])))),
    CONSTRAINT ck_sesion_usuario_03 CHECK ((usuario_id > 0)),
    CONSTRAINT ck_sesion_usuario_04 CHECK (((refresh_token_hash IS NULL) OR ((refresh_token_hash)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_sesion_usuario_05 CHECK (isfinite(fecha_creacion)),
    CONSTRAINT ck_sesion_usuario_06 CHECK (isfinite(fecha_expiracion)),
    CONSTRAINT ck_sesion_usuario_07 CHECK (isfinite(ultima_actividad)),
    CONSTRAINT ck_sesion_usuario_08 CHECK (isfinite(fecha_revocacion)),
    CONSTRAINT ck_sesion_usuario_09 CHECK (((motivo_revocacion IS NULL) OR ((motivo_revocacion)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_sesion_usuario_10 CHECK (((fecha_expiracion = (fecha_creacion + '168:00:00'::interval)) AND ((ultima_actividad >= fecha_creacion) AND (ultima_actividad <= fecha_expiracion)) AND ((fecha_revocacion IS NULL) OR (fecha_revocacion >= fecha_creacion)))),
    CONSTRAINT ck_sesion_usuario_11 CHECK ((((fecha_revocacion IS NULL) AND (motivo_revocacion IS NULL)) OR ((fecha_revocacion IS NOT NULL) AND (motivo_revocacion IS NOT NULL))))
);


ALTER TABLE tincol.sesion_usuario OWNER TO tincol_owner;

--
-- Name: sku_seq; Type: SEQUENCE; Schema: tincol; Owner: tincol_owner
--

CREATE SEQUENCE tincol.sku_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE tincol.sku_seq OWNER TO tincol_owner;

--
-- Name: solicitud_cancelacion; Type: TABLE; Schema: tincol; Owner: tincol_owner
--

CREATE TABLE tincol.solicitud_cancelacion (
    id integer NOT NULL,
    pedido_id integer NOT NULL,
    usuario_id integer NOT NULL,
    motivo text NOT NULL,
    estado character varying(20) DEFAULT 'pendiente'::character varying NOT NULL,
    usuario_resolutor_id integer,
    motivo_resolucion text,
    fecha_solicitud timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    fecha_resolucion timestamp with time zone,
    CONSTRAINT ck_solicitud_cancelacion_01 CHECK ((id > 0)),
    CONSTRAINT ck_solicitud_cancelacion_02 CHECK ((pedido_id > 0)),
    CONSTRAINT ck_solicitud_cancelacion_03 CHECK ((usuario_id > 0)),
    CONSTRAINT ck_solicitud_cancelacion_04 CHECK (((motivo IS NULL) OR (motivo ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_solicitud_cancelacion_05 CHECK (((estado IS NULL) OR ((estado)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_solicitud_cancelacion_06 CHECK ((usuario_resolutor_id > 0)),
    CONSTRAINT ck_solicitud_cancelacion_07 CHECK (((motivo_resolucion IS NULL) OR (motivo_resolucion ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_solicitud_cancelacion_08 CHECK (isfinite(fecha_solicitud)),
    CONSTRAINT ck_solicitud_cancelacion_09 CHECK (isfinite(fecha_resolucion)),
    CONSTRAINT ck_solicitud_cancelacion_10 CHECK (((estado)::text = ANY (ARRAY[('pendiente'::character varying)::text, ('aprobada'::character varying)::text, ('rechazada'::character varying)::text]))),
    CONSTRAINT ck_solicitud_cancelacion_11 CHECK ((((estado)::text <> 'pendiente'::text) = ((usuario_resolutor_id IS NOT NULL) AND (motivo_resolucion IS NOT NULL) AND (fecha_resolucion IS NOT NULL)))),
    CONSTRAINT ck_solicitud_cancelacion_12 CHECK ((((usuario_resolutor_id IS NULL) AND (motivo_resolucion IS NULL) AND (fecha_resolucion IS NULL)) OR ((usuario_resolutor_id IS NOT NULL) AND (motivo_resolucion IS NOT NULL) AND (fecha_resolucion IS NOT NULL)))),
    CONSTRAINT ck_solicitud_cancelacion_13 CHECK ((fecha_resolucion >= fecha_solicitud))
);


ALTER TABLE tincol.solicitud_cancelacion OWNER TO tincol_owner;

--
-- Name: solicitud_cancelacion_id_seq; Type: SEQUENCE; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE tincol.solicitud_cancelacion ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME tincol.solicitud_cancelacion_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: talla; Type: TABLE; Schema: tincol; Owner: tincol_owner
--

CREATE TABLE tincol.talla (
    id integer NOT NULL,
    nombre character varying(20) NOT NULL,
    orden integer NOT NULL,
    activo boolean DEFAULT true NOT NULL,
    fecha_creacion timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    fecha_actualizacion timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT ck_talla_01 CHECK ((id > 0)),
    CONSTRAINT ck_talla_02 CHECK (((nombre IS NULL) OR ((nombre)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_talla_03 CHECK (isfinite(fecha_creacion)),
    CONSTRAINT ck_talla_04 CHECK (isfinite(fecha_actualizacion)),
    CONSTRAINT ck_talla_05 CHECK ((fecha_actualizacion >= fecha_creacion)),
    CONSTRAINT ck_talla_06 CHECK ((((nombre)::text = NORMALIZE(nombre, NFC)) AND ((nombre)::text !~ '^[[:space:]]|[[:space:]]$'::text))),
    CONSTRAINT ck_talla_07 CHECK ((orden >= 0))
);


ALTER TABLE tincol.talla OWNER TO tincol_owner;

--
-- Name: talla_id_seq; Type: SEQUENCE; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE tincol.talla ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME tincol.talla_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: token_usuario; Type: TABLE; Schema: tincol; Owner: tincol_owner
--

CREATE TABLE tincol.token_usuario (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    usuario_id integer NOT NULL,
    tipo character varying(30) NOT NULL,
    token_hash character varying(255) NOT NULL,
    nuevo_email character varying(254),
    fecha_creacion timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    fecha_expiracion timestamp with time zone NOT NULL,
    fecha_utilizacion timestamp with time zone,
    fecha_revocacion timestamp with time zone,
    CONSTRAINT ck_token_email_ascii CHECK ((((nuevo_email)::text COLLATE "C") ~ '^[!-~]+$'::text)),
    CONSTRAINT ck_token_usuario_01 CHECK ((id <> '00000000-0000-0000-0000-000000000000'::uuid)),
    CONSTRAINT ck_token_usuario_02 CHECK ((("substring"((id)::text, 15, 1) = '4'::text) AND ("substring"((id)::text, 20, 1) = ANY (ARRAY['8'::text, '9'::text, 'a'::text, 'b'::text])))),
    CONSTRAINT ck_token_usuario_03 CHECK ((usuario_id > 0)),
    CONSTRAINT ck_token_usuario_04 CHECK (((tipo IS NULL) OR ((tipo)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_token_usuario_05 CHECK (((token_hash IS NULL) OR ((token_hash)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_token_usuario_06 CHECK (((nuevo_email IS NULL) OR ((nuevo_email)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_token_usuario_07 CHECK (isfinite(fecha_creacion)),
    CONSTRAINT ck_token_usuario_08 CHECK (isfinite(fecha_expiracion)),
    CONSTRAINT ck_token_usuario_09 CHECK (isfinite(fecha_utilizacion)),
    CONSTRAINT ck_token_usuario_10 CHECK (isfinite(fecha_revocacion)),
    CONSTRAINT ck_token_usuario_11 CHECK (((tipo)::text = ANY (ARRAY[('RECUPERACION_PASSWORD'::character varying)::text, ('CAMBIO_EMAIL'::character varying)::text, ('VERIFICACION_EMAIL'::character varying)::text]))),
    CONSTRAINT ck_token_usuario_12 CHECK (((nuevo_email IS NULL) OR (((nuevo_email)::text = lower((btrim((nuevo_email)::text) COLLATE "C"))) AND (octet_length((nuevo_email)::text) <= 254) AND ((nuevo_email)::text ~ '^[^@[:space:]]+@[^@[:space:]]+$'::text) AND ((nuevo_email)::text !~ '[[:space:]]'::text)))),
    CONSTRAINT ck_token_usuario_13 CHECK (((fecha_expiracion = (fecha_creacion +
CASE
    WHEN ((tipo)::text = 'RECUPERACION_PASSWORD'::text) THEN '00:15:00'::interval
    ELSE '00:30:00'::interval
END)) AND (((tipo)::text = 'CAMBIO_EMAIL'::text) = (nuevo_email IS NOT NULL)) AND (num_nonnulls(fecha_utilizacion, fecha_revocacion) <= 1) AND ((fecha_utilizacion IS NULL) OR ((fecha_utilizacion >= fecha_creacion) AND (fecha_utilizacion < fecha_expiracion))) AND ((fecha_revocacion IS NULL) OR (fecha_revocacion >= fecha_creacion))))
);


ALTER TABLE tincol.token_usuario OWNER TO tincol_owner;

--
-- Name: usuario_id_seq; Type: SEQUENCE; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE tincol.usuario ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME tincol.usuario_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: variante; Type: TABLE; Schema: tincol; Owner: tincol_owner
--

CREATE TABLE tincol.variante (
    id integer NOT NULL,
    producto_id integer NOT NULL,
    talla_id integer NOT NULL,
    sku character varying(30) NOT NULL,
    stock integer DEFAULT 0 NOT NULL,
    activo boolean DEFAULT true NOT NULL,
    fecha_creacion timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    fecha_actualizacion timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT ck_variante_01 CHECK ((id > 0)),
    CONSTRAINT ck_variante_02 CHECK ((producto_id > 0)),
    CONSTRAINT ck_variante_03 CHECK ((talla_id > 0)),
    CONSTRAINT ck_variante_04 CHECK (((sku IS NULL) OR ((sku)::text ~ '[^[:space:]]'::text))),
    CONSTRAINT ck_variante_05 CHECK ((((sku)::text ~ '^TIN-[0-9]{6,}$'::text) AND (split_part((sku)::text, '-'::text, 2) ~ '[1-9]'::text))),
    CONSTRAINT ck_variante_06 CHECK (isfinite(fecha_creacion)),
    CONSTRAINT ck_variante_07 CHECK (isfinite(fecha_actualizacion)),
    CONSTRAINT ck_variante_08 CHECK ((fecha_actualizacion >= fecha_creacion)),
    CONSTRAINT ck_variante_09 CHECK ((stock >= 0)),
    CONSTRAINT ck_variante_sku_trim CHECK (((sku)::text !~ '^[[:space:]]|[[:space:]]$'::text))
);


ALTER TABLE tincol.variante OWNER TO tincol_owner;

--
-- Name: v_catalogo_variantes; Type: VIEW; Schema: tincol; Owner: tincol_owner
--

CREATE VIEW tincol.v_catalogo_variantes AS
 SELECT v.id AS variante_id,
    v.sku,
    v.stock,
    p.id AS producto_id,
    p.nombre,
    p.descripcion,
    p.precio,
    p.precio_oferta,
    p.es_nuevo,
    p.destacado,
    t.id AS talla_id,
    t.nombre AS talla,
    k.id AS categoria_id,
    k.nombre AS categoria,
    COALESCE(p.precio_oferta, p.precio) AS precio_efectivo,
    (v.stock > 0) AS disponible
   FROM (((tincol.variante v
     JOIN tincol.producto p ON ((p.id = v.producto_id)))
     JOIN tincol.talla t ON ((t.id = v.talla_id)))
     JOIN tincol.categoria k ON ((k.id = p.categoria_id)))
  WHERE (v.activo AND p.activo AND t.activo AND k.activo);


ALTER VIEW tincol.v_catalogo_variantes OWNER TO tincol_owner;

--
-- Name: v_ingresos_verificados; Type: VIEW; Schema: tincol; Owner: tincol_owner
--

CREATE VIEW tincol.v_ingresos_verificados AS
 SELECT 'pago'::text AS origen,
    pago.id AS origen_id,
    pago.pedido_id,
    pago.clave_transferencia,
    pago.monto_verificado AS monto,
    pago.fecha_verificacion,
    pago.fecha_transaccion
   FROM tincol.pago
  WHERE ((pago.monto_verificado > (0)::numeric) AND (pago.clave_transferencia IS NOT NULL) AND (pago.fecha_verificacion IS NOT NULL))
UNION ALL
 SELECT 'incidencia_pago'::text AS origen,
    incidencia_pago.id AS origen_id,
    incidencia_pago.pedido_id,
    incidencia_pago.clave_transferencia,
    incidencia_pago.monto_recibido AS monto,
    incidencia_pago.fecha_verificacion,
    incidencia_pago.fecha_transaccion
   FROM tincol.incidencia_pago
  WHERE ((incidencia_pago.pago_id IS NULL) AND (incidencia_pago.monto_recibido > (0)::numeric) AND (incidencia_pago.clave_transferencia IS NOT NULL) AND (incidencia_pago.fecha_verificacion IS NOT NULL));


ALTER VIEW tincol.v_ingresos_verificados OWNER TO tincol_owner;

--
-- Name: v_pedidos_antiguos; Type: VIEW; Schema: tincol; Owner: tincol_owner
--

CREATE VIEW tincol.v_pedidos_antiguos AS
 SELECT id,
    codigo,
    fecha_pedido,
    estado,
    total
   FROM tincol.pedido
  WHERE (((estado)::text = 'pendiente'::text) AND (fecha_pedido < (clock_timestamp() - '24:00:00'::interval)));


ALTER VIEW tincol.v_pedidos_antiguos OWNER TO tincol_owner;

--
-- Name: v_reembolsos; Type: VIEW; Schema: tincol; Owner: tincol_owner
--

CREATE VIEW tincol.v_reembolsos AS
 SELECT r.id,
    COALESCE(p.pedido_id, i.pedido_id) AS pedido_id,
    r.pago_id,
    r.incidencia_pago_id,
    r.monto,
    r.estado,
    r.fecha_creacion,
    r.fecha_confirmacion,
    COALESCE(( SELECT a.estado
           FROM tincol.intento_reembolso a
          WHERE ((a.reembolso_id = r.id) AND ((a.estado)::text = ANY (ARRAY[('en_ejecucion'::character varying)::text, ('incierto'::character varying)::text])))), r.estado) AS estado_operativo
   FROM ((tincol.reembolso r
     LEFT JOIN tincol.pago p ON ((p.id = r.pago_id)))
     LEFT JOIN tincol.incidencia_pago i ON ((i.id = r.incidencia_pago_id)));


ALTER VIEW tincol.v_reembolsos OWNER TO tincol_owner;

--
-- Name: v_reporte_movimientos; Type: VIEW; Schema: tincol; Owner: tincol_owner
--

CREATE VIEW tincol.v_reporte_movimientos AS
 SELECT m.id,
    m.variante_id,
    v.sku,
    m.usuario_id,
    m.pedido_id,
    m.tipo,
    m.cantidad,
    m.stock_anterior,
    m.stock_posterior,
    m.motivo,
    m.fecha,
    m.recuperacion_id
   FROM (tincol.movimiento_inventario m
     JOIN tincol.variante v ON ((v.id = m.variante_id)));


ALTER VIEW tincol.v_reporte_movimientos OWNER TO tincol_owner;

--
-- Name: v_reporte_pagos; Type: VIEW; Schema: tincol; Owner: tincol_owner
--

CREATE VIEW tincol.v_reporte_pagos AS
 SELECT a.id,
    a.pedido_id,
    o.codigo,
    a.metodo_pago_id,
    m.tipo AS metodo,
    a.estado,
    a.monto_esperado,
    a.monto_declarado,
    a.monto_verificado,
    a.monto_aplicado,
    a.fecha_creacion,
    a.fecha_revision,
    a.fecha_verificacion
   FROM ((tincol.pago a
     JOIN tincol.pedido o ON ((o.id = a.pedido_id)))
     JOIN tincol.metodo_pago m ON ((m.id = a.metodo_pago_id)));


ALTER VIEW tincol.v_reporte_pagos OWNER TO tincol_owner;

--
-- Name: v_reporte_pedidos; Type: VIEW; Schema: tincol; Owner: tincol_owner
--

CREATE VIEW tincol.v_reporte_pedidos AS
 SELECT o.id,
    o.codigo,
    o.estado,
    o.tipo_entrega,
    o.subtotal,
    o.costo_envio,
    o.total,
    o.fecha_pedido,
    o.fecha_actualizacion,
    e.estado AS estado_envio
   FROM (tincol.pedido o
     LEFT JOIN tincol.envio e ON ((e.pedido_id = o.id)));


ALTER VIEW tincol.v_reporte_pedidos OWNER TO tincol_owner;

--
-- Name: v_stock_bajo; Type: VIEW; Schema: tincol; Owner: tincol_owner
--

CREATE VIEW tincol.v_stock_bajo AS
 SELECT variante_id,
    sku,
    stock,
    producto_id,
    nombre,
    descripcion,
    precio,
    precio_oferta,
    es_nuevo,
    destacado,
    talla_id,
    talla,
    categoria_id,
    categoria,
    precio_efectivo,
    disponible
   FROM tincol.v_catalogo_variantes
  WHERE ((stock >= 0) AND (stock <= 3));


ALTER VIEW tincol.v_stock_bajo OWNER TO tincol_owner;

--
-- Name: v_ventas_validas; Type: VIEW; Schema: tincol; Owner: tincol_owner
--

CREATE VIEW tincol.v_ventas_validas AS
 SELECT o.id AS pedido_id,
    o.codigo,
    o.estado,
    a.id AS pago_id,
    a.fecha_revision AS fecha_venta,
    o.subtotal,
    o.costo_envio,
    o.total
   FROM (tincol.pedido o
     JOIN tincol.pago a ON (((a.pedido_id = o.id) AND ((a.estado)::text = 'aprobado'::text))))
  WHERE ((o.estado)::text = ANY (ARRAY[('pagado'::character varying)::text, ('enviado'::character varying)::text, ('entregado'::character varying)::text]));


ALTER VIEW tincol.v_ventas_validas OWNER TO tincol_owner;

--
-- Name: v_ventas_detalle; Type: VIEW; Schema: tincol; Owner: tincol_owner
--

CREATE VIEW tincol.v_ventas_detalle AS
 SELECT v.pedido_id,
    v.fecha_venta,
    d.variante_id,
    d.sku,
    d.nombre_producto,
    d.talla,
    d.categoria_id,
    d.nombre_categoria,
    d.cantidad,
    d.precio_unitario,
    ((d.cantidad)::numeric * d.precio_unitario) AS importe
   FROM (tincol.v_ventas_validas v
     JOIN tincol.detalle_pedido d ON ((d.pedido_id = v.pedido_id)));


ALTER VIEW tincol.v_ventas_detalle OWNER TO tincol_owner;

--
-- Name: variante_id_seq; Type: SEQUENCE; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE tincol.variante ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME tincol.variante_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: log_acceso log_acceso_pkey; Type: CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.log_acceso
    ADD CONSTRAINT log_acceso_pkey PRIMARY KEY (id);


--
-- Name: carrito pk_carrito; Type: CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.carrito
    ADD CONSTRAINT pk_carrito PRIMARY KEY (id);


--
-- Name: categoria pk_categoria; Type: CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.categoria
    ADD CONSTRAINT pk_categoria PRIMARY KEY (id);


--
-- Name: detalle_pedido pk_detalle_pedido; Type: CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.detalle_pedido
    ADD CONSTRAINT pk_detalle_pedido PRIMARY KEY (id);


--
-- Name: direccion_envio pk_direccion_envio; Type: CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.direccion_envio
    ADD CONSTRAINT pk_direccion_envio PRIMARY KEY (id);


--
-- Name: envio pk_envio; Type: CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.envio
    ADD CONSTRAINT pk_envio PRIMARY KEY (id);


--
-- Name: historial_pedido pk_historial_pedido; Type: CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.historial_pedido
    ADD CONSTRAINT pk_historial_pedido PRIMARY KEY (id);


--
-- Name: incidencia_envio pk_incidencia_envio; Type: CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.incidencia_envio
    ADD CONSTRAINT pk_incidencia_envio PRIMARY KEY (id);


--
-- Name: incidencia_pago pk_incidencia_pago; Type: CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.incidencia_pago
    ADD CONSTRAINT pk_incidencia_pago PRIMARY KEY (id);


--
-- Name: intento_entrega pk_intento_entrega; Type: CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.intento_entrega
    ADD CONSTRAINT pk_intento_entrega PRIMARY KEY (id);


--
-- Name: intento_reembolso pk_intento_reembolso; Type: CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.intento_reembolso
    ADD CONSTRAINT pk_intento_reembolso PRIMARY KEY (id);


--
-- Name: item_carrito pk_item_carrito; Type: CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.item_carrito
    ADD CONSTRAINT pk_item_carrito PRIMARY KEY (id);


--
-- Name: metodo_pago pk_metodo_pago; Type: CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.metodo_pago
    ADD CONSTRAINT pk_metodo_pago PRIMARY KEY (id);


--
-- Name: movimiento_inventario pk_movimiento_inventario; Type: CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.movimiento_inventario
    ADD CONSTRAINT pk_movimiento_inventario PRIMARY KEY (id);


--
-- Name: notificacion pk_notificacion; Type: CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.notificacion
    ADD CONSTRAINT pk_notificacion PRIMARY KEY (id);


--
-- Name: pago pk_pago; Type: CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.pago
    ADD CONSTRAINT pk_pago PRIMARY KEY (id);


--
-- Name: pedido pk_pedido; Type: CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.pedido
    ADD CONSTRAINT pk_pedido PRIMARY KEY (id);


--
-- Name: producto pk_producto; Type: CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.producto
    ADD CONSTRAINT pk_producto PRIMARY KEY (id);


--
-- Name: producto_imagen pk_producto_imagen; Type: CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.producto_imagen
    ADD CONSTRAINT pk_producto_imagen PRIMARY KEY (id);


--
-- Name: recuperacion_mercancia pk_recuperacion_mercancia; Type: CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.recuperacion_mercancia
    ADD CONSTRAINT pk_recuperacion_mercancia PRIMARY KEY (id);


--
-- Name: reembolso pk_reembolso; Type: CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.reembolso
    ADD CONSTRAINT pk_reembolso PRIMARY KEY (id);


--
-- Name: sesion_usuario pk_sesion_usuario; Type: CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.sesion_usuario
    ADD CONSTRAINT pk_sesion_usuario PRIMARY KEY (id);


--
-- Name: solicitud_cancelacion pk_solicitud_cancelacion; Type: CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.solicitud_cancelacion
    ADD CONSTRAINT pk_solicitud_cancelacion PRIMARY KEY (id);


--
-- Name: talla pk_talla; Type: CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.talla
    ADD CONSTRAINT pk_talla PRIMARY KEY (id);


--
-- Name: token_usuario pk_token_usuario; Type: CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.token_usuario
    ADD CONSTRAINT pk_token_usuario PRIMARY KEY (id);


--
-- Name: usuario pk_usuario; Type: CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.usuario
    ADD CONSTRAINT pk_usuario PRIMARY KEY (id);


--
-- Name: variante pk_variante; Type: CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.variante
    ADD CONSTRAINT pk_variante PRIMARY KEY (id);


--
-- Name: carrito uk_carrito_10; Type: CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.carrito
    ADD CONSTRAINT uk_carrito_10 UNIQUE (usuario_id);


--
-- Name: detalle_pedido uk_detalle_pedido_14; Type: CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.detalle_pedido
    ADD CONSTRAINT uk_detalle_pedido_14 UNIQUE (pedido_id, variante_id);


--
-- Name: envio uk_envio_16; Type: CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.envio
    ADD CONSTRAINT uk_envio_16 UNIQUE (pedido_id);


--
-- Name: historial_pedido uk_historial_pedido_15; Type: CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.historial_pedido
    ADD CONSTRAINT uk_historial_pedido_15 UNIQUE (pedido_id, estado_nuevo);


--
-- Name: item_carrito uk_item_carrito_11; Type: CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.item_carrito
    ADD CONSTRAINT uk_item_carrito_11 UNIQUE (carrito_id, variante_id);


--
-- Name: notificacion uk_notificacion_17; Type: CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.notificacion
    ADD CONSTRAINT uk_notificacion_17 UNIQUE (clave_idempotencia);


--
-- Name: pedido uk_pedido_12; Type: CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.pedido
    ADD CONSTRAINT uk_pedido_12 UNIQUE (codigo);


--
-- Name: pedido uk_pedido_13; Type: CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.pedido
    ADD CONSTRAINT uk_pedido_13 UNIQUE (usuario_id, clave_idempotencia);


--
-- Name: producto_imagen uk_producto_imagen_06; Type: CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.producto_imagen
    ADD CONSTRAINT uk_producto_imagen_06 UNIQUE (producto_id, orden) DEFERRABLE;


--
-- Name: recuperacion_mercancia uk_recuperacion_evidencia; Type: CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.recuperacion_mercancia
    ADD CONSTRAINT uk_recuperacion_evidencia UNIQUE (detalle_pedido_id, clave_evidencia);


--
-- Name: sesion_usuario uk_sesion_usuario_02; Type: CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.sesion_usuario
    ADD CONSTRAINT uk_sesion_usuario_02 UNIQUE (refresh_token_hash);


--
-- Name: token_usuario uk_token_usuario_03; Type: CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.token_usuario
    ADD CONSTRAINT uk_token_usuario_03 UNIQUE (token_hash);


--
-- Name: usuario uk_usuario_01; Type: CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.usuario
    ADD CONSTRAINT uk_usuario_01 UNIQUE (email);


--
-- Name: variante uk_variante_08; Type: CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.variante
    ADD CONSTRAINT uk_variante_08 UNIQUE (sku);


--
-- Name: variante uk_variante_09; Type: CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.variante
    ADD CONSTRAINT uk_variante_09 UNIQUE (producto_id, talla_id);


--
-- Name: log_acceso uq_log_acceso_sesion_evento; Type: CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.log_acceso
    ADD CONSTRAINT uq_log_acceso_sesion_evento UNIQUE (sesion_id, evento);


--
-- Name: idx_log_acceso_fecha; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX idx_log_acceso_fecha ON tincol.log_acceso USING btree (fecha_hora DESC, id DESC);


--
-- Name: idx_log_acceso_usuario_fecha; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX idx_log_acceso_usuario_fecha ON tincol.log_acceso USING btree (usuario_id, fecha_hora DESC);


--
-- Name: ix_detalle_pedido_16; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_detalle_pedido_16 ON tincol.detalle_pedido USING btree (variante_id);


--
-- Name: ix_detalle_pedido_17; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_detalle_pedido_17 ON tincol.detalle_pedido USING btree (categoria_id);


--
-- Name: ix_direccion_envio_42; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_direccion_envio_42 ON tincol.direccion_envio USING btree (usuario_id);


--
-- Name: ix_envio_43; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_envio_43 ON tincol.envio USING btree (usuario_despacho_id);


--
-- Name: ix_envio_44; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_envio_44 ON tincol.envio USING btree (usuario_entrega_id);


--
-- Name: ix_envio_45; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_envio_45 ON tincol.envio USING btree (usuario_retorno_id);


--
-- Name: ix_envio_46; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_envio_46 ON tincol.envio USING btree (estado, fecha_despacho, id);


--
-- Name: ix_historial_pedido_18; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_historial_pedido_18 ON tincol.historial_pedido USING btree (pedido_id, id);


--
-- Name: ix_historial_pedido_19; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_historial_pedido_19 ON tincol.historial_pedido USING btree (usuario_id);


--
-- Name: ix_historial_pedido_20; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_historial_pedido_20 ON tincol.historial_pedido USING btree (estado_nuevo, fecha, id);


--
-- Name: ix_incidencia_envio_47; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_incidencia_envio_47 ON tincol.incidencia_envio USING btree (envio_id);


--
-- Name: ix_incidencia_envio_48; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_incidencia_envio_48 ON tincol.incidencia_envio USING btree (usuario_registro_id);


--
-- Name: ix_incidencia_envio_49; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_incidencia_envio_49 ON tincol.incidencia_envio USING btree (usuario_resolutor_id);


--
-- Name: ix_incidencia_envio_50; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_incidencia_envio_50 ON tincol.incidencia_envio USING btree (estado, fecha_registro, id);


--
-- Name: ix_incidencia_pago_31; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_incidencia_pago_31 ON tincol.incidencia_pago USING btree (pedido_id);


--
-- Name: ix_incidencia_pago_32; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_incidencia_pago_32 ON tincol.incidencia_pago USING btree (pago_id);


--
-- Name: ix_incidencia_pago_33; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_incidencia_pago_33 ON tincol.incidencia_pago USING btree (metodo_pago_id);


--
-- Name: ix_incidencia_pago_34; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_incidencia_pago_34 ON tincol.incidencia_pago USING btree (usuario_registro_id);


--
-- Name: ix_incidencia_pago_35; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_incidencia_pago_35 ON tincol.incidencia_pago USING btree (usuario_resolutor_id);


--
-- Name: ix_incidencia_pago_36; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_incidencia_pago_36 ON tincol.incidencia_pago USING btree (estado, fecha_registro, id);


--
-- Name: ix_incidencia_pago_37; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_incidencia_pago_37 ON tincol.incidencia_pago USING btree (fecha_verificacion, id) WHERE ((pago_id IS NULL) AND (monto_recibido > (0)::numeric) AND (fecha_verificacion IS NOT NULL) AND (clave_transferencia IS NOT NULL));


--
-- Name: ix_intento_entrega_pedido_id; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_intento_entrega_pedido_id ON tincol.intento_entrega USING btree (pedido_id);


--
-- Name: ix_intento_entrega_usuario_inicio_id; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_intento_entrega_usuario_inicio_id ON tincol.intento_entrega USING btree (usuario_inicio_id);


--
-- Name: ix_intento_entrega_usuario_resolutor_id; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_intento_entrega_usuario_resolutor_id ON tincol.intento_entrega USING btree (usuario_resolutor_id);


--
-- Name: ix_intento_reembolso_reembolso_id; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_intento_reembolso_reembolso_id ON tincol.intento_reembolso USING btree (reembolso_id);


--
-- Name: ix_intento_reembolso_usuario_inicio_id; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_intento_reembolso_usuario_inicio_id ON tincol.intento_reembolso USING btree (usuario_inicio_id);


--
-- Name: ix_intento_reembolso_usuario_resolutor_id; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_intento_reembolso_usuario_resolutor_id ON tincol.intento_reembolso USING btree (usuario_resolutor_id);


--
-- Name: ix_item_carrito_11; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_item_carrito_11 ON tincol.item_carrito USING btree (variante_id);


--
-- Name: ix_movimiento_inventario_07; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_movimiento_inventario_07 ON tincol.movimiento_inventario USING btree (variante_id, id);


--
-- Name: ix_movimiento_inventario_08; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_movimiento_inventario_08 ON tincol.movimiento_inventario USING btree (usuario_id);


--
-- Name: ix_movimiento_inventario_09; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_movimiento_inventario_09 ON tincol.movimiento_inventario USING btree (pedido_id);


--
-- Name: ix_movimiento_inventario_10; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_movimiento_inventario_10 ON tincol.movimiento_inventario USING btree (fecha, id);


--
-- Name: ix_notificacion_51; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_notificacion_51 ON tincol.notificacion USING btree (usuario_id);


--
-- Name: ix_notificacion_52; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_notificacion_52 ON tincol.notificacion USING btree (pedido_id);


--
-- Name: ix_notificacion_53; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_notificacion_53 ON tincol.notificacion USING btree (usuario_reactivador_id);


--
-- Name: ix_notificacion_54; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_notificacion_54 ON tincol.notificacion USING btree (fecha_disponible, id) WHERE ((estado)::text = 'pendiente'::text);


--
-- Name: ix_notificacion_55; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_notificacion_55 ON tincol.notificacion USING btree (fecha_bloqueo, id) WHERE ((estado)::text = 'procesando'::text);


--
-- Name: ix_notificacion_56; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_notificacion_56 ON tincol.notificacion USING btree (fecha_expiracion, id) WHERE (((estado)::text = 'pendiente'::text) AND (fecha_expiracion IS NOT NULL));


--
-- Name: ix_notificacion_57; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_notificacion_57 ON tincol.notificacion USING btree (fecha_actualizacion, id) WHERE ((estado)::text = ANY (ARRAY[('enviada'::character varying)::text, ('fallida'::character varying)::text, ('expirada'::character varying)::text, ('cancelada'::character varying)::text]));


--
-- Name: ix_pago_21; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_pago_21 ON tincol.pago USING btree (pedido_id, id);


--
-- Name: ix_pago_22; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_pago_22 ON tincol.pago USING btree (metodo_pago_id);


--
-- Name: ix_pago_23; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_pago_23 ON tincol.pago USING btree (usuario_verificador_id);


--
-- Name: ix_pago_24; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_pago_24 ON tincol.pago USING btree (fecha_revision, id) WHERE ((estado)::text = 'aprobado'::text);


--
-- Name: ix_pago_25; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_pago_25 ON tincol.pago USING btree (fecha_verificacion, id) WHERE ((monto_verificado > (0)::numeric) AND (fecha_verificacion IS NOT NULL) AND (clave_transferencia IS NOT NULL));


--
-- Name: ix_pago_26; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_pago_26 ON tincol.pago USING btree (estado, fecha_creacion, id);


--
-- Name: ix_pedido_12; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_pedido_12 ON tincol.pedido USING btree (usuario_id, fecha_pedido, id);


--
-- Name: ix_pedido_13; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_pedido_13 ON tincol.pedido USING btree (direccion_id);


--
-- Name: ix_pedido_14; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_pedido_14 ON tincol.pedido USING btree (estado, fecha_pedido, id);


--
-- Name: ix_pedido_15; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_pedido_15 ON tincol.pedido USING btree (fecha_pedido, id);


--
-- Name: ix_producto_05; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_producto_05 ON tincol.producto USING btree (categoria_id, activo, id);


--
-- Name: ix_recuperacion_mercancia_usuario_id; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_recuperacion_mercancia_usuario_id ON tincol.recuperacion_mercancia USING btree (usuario_id);


--
-- Name: ix_reembolso_38; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_reembolso_38 ON tincol.reembolso USING btree (usuario_registro_id);


--
-- Name: ix_reembolso_39; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_reembolso_39 ON tincol.reembolso USING btree (usuario_confirmador_id);


--
-- Name: ix_reembolso_40; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_reembolso_40 ON tincol.reembolso USING btree (estado, fecha_creacion, id);


--
-- Name: ix_reembolso_41; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_reembolso_41 ON tincol.reembolso USING btree (fecha_confirmacion, id) WHERE ((estado)::text = 'completado'::text);


--
-- Name: ix_sesion_usuario_01; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_sesion_usuario_01 ON tincol.sesion_usuario USING btree (usuario_id);


--
-- Name: ix_sesion_usuario_02; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_sesion_usuario_02 ON tincol.sesion_usuario USING btree (fecha_expiracion);


--
-- Name: ix_solicitud_cancelacion_27; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_solicitud_cancelacion_27 ON tincol.solicitud_cancelacion USING btree (pedido_id);


--
-- Name: ix_solicitud_cancelacion_28; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_solicitud_cancelacion_28 ON tincol.solicitud_cancelacion USING btree (usuario_id);


--
-- Name: ix_solicitud_cancelacion_29; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_solicitud_cancelacion_29 ON tincol.solicitud_cancelacion USING btree (usuario_resolutor_id);


--
-- Name: ix_solicitud_cancelacion_30; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_solicitud_cancelacion_30 ON tincol.solicitud_cancelacion USING btree (estado, fecha_solicitud, id);


--
-- Name: ix_token_usuario_03; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_token_usuario_03 ON tincol.token_usuario USING btree (usuario_id);


--
-- Name: ix_token_usuario_04; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_token_usuario_04 ON tincol.token_usuario USING btree (fecha_expiracion);


--
-- Name: ix_variante_06; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE INDEX ix_variante_06 ON tincol.variante USING btree (talla_id);


--
-- Name: uk_categoria_04; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE UNIQUE INDEX uk_categoria_04 ON tincol.categoria USING btree (lower((NORMALIZE(nombre, NFC) COLLATE tincol.nombre_es)));


--
-- Name: uk_producto_05; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE UNIQUE INDEX uk_producto_05 ON tincol.producto USING btree (lower((NORMALIZE(nombre, NFC) COLLATE tincol.nombre_es)));


--
-- Name: uk_talla_07; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE UNIQUE INDEX uk_talla_07 ON tincol.talla USING btree (lower((NORMALIZE(nombre, NFC) COLLATE tincol.nombre_es)));


--
-- Name: ux_direccion_envio_01; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE UNIQUE INDEX ux_direccion_envio_01 ON tincol.direccion_envio USING btree (usuario_id) WHERE (activo AND predeterminada);


--
-- Name: ux_incidencia_pago_01; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE UNIQUE INDEX ux_incidencia_pago_01 ON tincol.incidencia_pago USING btree (clave_transferencia) WHERE (clave_transferencia IS NOT NULL);


--
-- Name: ux_intento_entrega_01; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE UNIQUE INDEX ux_intento_entrega_01 ON tincol.intento_entrega USING btree (pedido_id) WHERE ((estado)::text = ANY (ARRAY[('en_ejecucion'::character varying)::text, ('incierto'::character varying)::text]));


--
-- Name: ux_intento_entrega_02; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE UNIQUE INDEX ux_intento_entrega_02 ON tincol.intento_entrega USING btree (pedido_id) WHERE ((estado)::text = 'confirmado'::text);


--
-- Name: ux_intento_reembolso_01; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE UNIQUE INDEX ux_intento_reembolso_01 ON tincol.intento_reembolso USING btree (reembolso_id) WHERE ((estado)::text = ANY (ARRAY[('en_ejecucion'::character varying)::text, ('incierto'::character varying)::text]));


--
-- Name: ux_intento_reembolso_02; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE UNIQUE INDEX ux_intento_reembolso_02 ON tincol.intento_reembolso USING btree (reembolso_id) WHERE ((estado)::text = 'confirmado'::text);


--
-- Name: ux_intento_reembolso_03; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE UNIQUE INDEX ux_intento_reembolso_03 ON tincol.intento_reembolso USING btree (clave_transferencia) WHERE (clave_transferencia IS NOT NULL);


--
-- Name: ux_metodo_pago_01; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE UNIQUE INDEX ux_metodo_pago_01 ON tincol.metodo_pago USING btree (tipo) WHERE activo;


--
-- Name: ux_movimiento_inventario_01; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE UNIQUE INDEX ux_movimiento_inventario_01 ON tincol.movimiento_inventario USING btree (variante_id) WHERE ((tipo)::text = 'INICIAL'::text);


--
-- Name: ux_movimiento_inventario_02; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE UNIQUE INDEX ux_movimiento_inventario_02 ON tincol.movimiento_inventario USING btree (pedido_id, variante_id) WHERE ((tipo)::text = 'PEDIDO'::text);


--
-- Name: ux_movimiento_inventario_03; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE UNIQUE INDEX ux_movimiento_inventario_03 ON tincol.movimiento_inventario USING btree (pedido_id, variante_id) WHERE ((tipo)::text = 'CANCELACION'::text);


--
-- Name: ux_movimiento_inventario_04; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE UNIQUE INDEX ux_movimiento_inventario_04 ON tincol.movimiento_inventario USING btree (recuperacion_id, tipo) WHERE (recuperacion_id IS NOT NULL);


--
-- Name: ux_notificacion_01; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE UNIQUE INDEX ux_notificacion_01 ON tincol.notificacion USING btree (token_usuario_id, tipo) WHERE (token_usuario_id IS NOT NULL);


--
-- Name: ux_pago_01; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE UNIQUE INDEX ux_pago_01 ON tincol.pago USING btree (pedido_id) WHERE ((estado)::text = ANY (ARRAY[('pendiente'::character varying)::text, ('en_revision'::character varying)::text]));


--
-- Name: ux_pago_02; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE UNIQUE INDEX ux_pago_02 ON tincol.pago USING btree (pedido_id) WHERE ((estado)::text = 'aprobado'::text);


--
-- Name: ux_pago_03; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE UNIQUE INDEX ux_pago_03 ON tincol.pago USING btree (clave_transferencia) WHERE (clave_transferencia IS NOT NULL);


--
-- Name: ux_reembolso_01; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE UNIQUE INDEX ux_reembolso_01 ON tincol.reembolso USING btree (pago_id) WHERE (pago_id IS NOT NULL);


--
-- Name: ux_reembolso_02; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE UNIQUE INDEX ux_reembolso_02 ON tincol.reembolso USING btree (incidencia_pago_id) WHERE (incidencia_pago_id IS NOT NULL);


--
-- Name: ux_reembolso_03; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE UNIQUE INDEX ux_reembolso_03 ON tincol.reembolso USING btree (clave_transferencia) WHERE (clave_transferencia IS NOT NULL);


--
-- Name: ux_solicitud_cancelacion_01; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE UNIQUE INDEX ux_solicitud_cancelacion_01 ON tincol.solicitud_cancelacion USING btree (pedido_id) WHERE ((estado)::text = 'pendiente'::text);


--
-- Name: ux_token_usuario_01; Type: INDEX; Schema: tincol; Owner: tincol_owner
--

CREATE UNIQUE INDEX ux_token_usuario_01 ON tincol.token_usuario USING btree (usuario_id, tipo) WHERE ((fecha_utilizacion IS NULL) AND (fecha_revocacion IS NULL));


--
-- Name: carrito a_proteger; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER a_proteger BEFORE DELETE OR UPDATE ON tincol.carrito FOR EACH ROW EXECUTE FUNCTION tincol.tg_proteger_fila('usuario_id', 'fecha_creacion');


--
-- Name: categoria a_proteger; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER a_proteger BEFORE DELETE OR UPDATE ON tincol.categoria FOR EACH ROW EXECUTE FUNCTION tincol.tg_proteger_fila('fecha_creacion');


--
-- Name: detalle_pedido a_proteger; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER a_proteger BEFORE DELETE OR UPDATE ON tincol.detalle_pedido FOR EACH ROW EXECUTE FUNCTION tincol.tg_proteger_fila('*');


--
-- Name: direccion_envio a_proteger; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER a_proteger BEFORE DELETE OR UPDATE ON tincol.direccion_envio FOR EACH ROW EXECUTE FUNCTION tincol.tg_proteger_fila('usuario_id', 'fecha_creacion');


--
-- Name: envio a_proteger; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER a_proteger BEFORE DELETE OR UPDATE ON tincol.envio FOR EACH ROW EXECUTE FUNCTION tincol.tg_proteger_fila('pedido_id', 'usuario_despacho_id', 'fecha_despacho');


--
-- Name: historial_pedido a_proteger; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER a_proteger BEFORE DELETE OR UPDATE ON tincol.historial_pedido FOR EACH ROW EXECUTE FUNCTION tincol.tg_proteger_fila('*');


--
-- Name: incidencia_envio a_proteger; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER a_proteger BEFORE DELETE OR UPDATE ON tincol.incidencia_envio FOR EACH ROW EXECUTE FUNCTION tincol.tg_proteger_fila('envio_id', 'usuario_registro_id', 'tipo', 'descripcion', 'fecha_incidente', 'fecha_registro');


--
-- Name: incidencia_pago a_proteger; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER a_proteger BEFORE DELETE OR UPDATE ON tincol.incidencia_pago FOR EACH ROW EXECUTE FUNCTION tincol.tg_proteger_fila('pedido_id', 'pago_id', 'metodo_pago_id', 'usuario_registro_id', 'tipo', 'descripcion', 'fecha_registro');


--
-- Name: intento_entrega a_proteger; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER a_proteger BEFORE DELETE OR UPDATE ON tincol.intento_entrega FOR EACH ROW EXECUTE FUNCTION tincol.tg_proteger_fila('pedido_id', 'usuario_inicio_id', 'datos_entrega', 'fecha_inicio');


--
-- Name: intento_reembolso a_proteger; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER a_proteger BEFORE DELETE OR UPDATE ON tincol.intento_reembolso FOR EACH ROW EXECUTE FUNCTION tincol.tg_proteger_fila('reembolso_id', 'usuario_inicio_id', 'datos_operacion', 'fecha_inicio');


--
-- Name: item_carrito a_proteger; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER a_proteger BEFORE DELETE OR UPDATE ON tincol.item_carrito FOR EACH ROW EXECUTE FUNCTION tincol.tg_proteger_fila('carrito_id', 'variante_id');


--
-- Name: metodo_pago a_proteger; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER a_proteger BEFORE DELETE OR UPDATE ON tincol.metodo_pago FOR EACH ROW EXECUTE FUNCTION tincol.tg_proteger_fila('nombre', 'tipo', 'banco', 'titular', 'numero_cuenta', 'imagen_qr', 'instrucciones', 'fecha_creacion');


--
-- Name: movimiento_inventario a_proteger; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER a_proteger BEFORE DELETE OR UPDATE ON tincol.movimiento_inventario FOR EACH ROW EXECUTE FUNCTION tincol.tg_proteger_fila('*');


--
-- Name: notificacion a_proteger; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER a_proteger BEFORE DELETE OR UPDATE ON tincol.notificacion FOR EACH ROW EXECUTE FUNCTION tincol.tg_proteger_fila('usuario_id', 'pedido_id', 'token_usuario_id', 'tipo', 'clave_idempotencia', 'destinatario', 'datos', 'fecha_creacion', 'fecha_expiracion', 'max_intentos');


--
-- Name: pago a_proteger; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER a_proteger BEFORE DELETE OR UPDATE ON tincol.pago FOR EACH ROW EXECUTE FUNCTION tincol.tg_proteger_fila('pedido_id', 'metodo_pago_id', 'monto_esperado', 'fecha_creacion');


--
-- Name: pedido a_proteger; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER a_proteger BEFORE DELETE OR UPDATE ON tincol.pedido FOR EACH ROW EXECUTE FUNCTION tincol.tg_proteger_fila('codigo', 'usuario_id', 'clave_idempotencia', 'hash_solicitud', 'subtotal', 'costo_envio', 'total', 'tipo_entrega', 'direccion_id', 'destinatario_envio', 'telefono_envio', 'departamento_envio', 'ciudad_envio', 'zona_envio', 'direccion_entrega', 'referencia_envio', 'observaciones', 'fecha_pedido');


--
-- Name: producto a_proteger; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER a_proteger BEFORE DELETE OR UPDATE ON tincol.producto FOR EACH ROW EXECUTE FUNCTION tincol.tg_proteger_fila('fecha_creacion');


--
-- Name: producto_imagen a_proteger; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER a_proteger BEFORE DELETE OR UPDATE ON tincol.producto_imagen FOR EACH ROW EXECUTE FUNCTION tincol.tg_proteger_fila('producto_id', 'url_imagen', 'fecha_creacion');


--
-- Name: recuperacion_mercancia a_proteger; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER a_proteger BEFORE DELETE OR UPDATE ON tincol.recuperacion_mercancia FOR EACH ROW EXECUTE FUNCTION tincol.tg_proteger_fila('*');


--
-- Name: reembolso a_proteger; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER a_proteger BEFORE DELETE OR UPDATE ON tincol.reembolso FOR EACH ROW EXECUTE FUNCTION tincol.tg_proteger_fila('pago_id', 'incidencia_pago_id', 'monto', 'motivo', 'usuario_registro_id', 'fecha_creacion');


--
-- Name: sesion_usuario a_proteger; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER a_proteger BEFORE DELETE OR UPDATE ON tincol.sesion_usuario FOR EACH ROW EXECUTE FUNCTION tincol.tg_proteger_fila('usuario_id', 'fecha_creacion', 'fecha_expiracion');


--
-- Name: solicitud_cancelacion a_proteger; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER a_proteger BEFORE DELETE OR UPDATE ON tincol.solicitud_cancelacion FOR EACH ROW EXECUTE FUNCTION tincol.tg_proteger_fila('pedido_id', 'usuario_id', 'motivo', 'fecha_solicitud');


--
-- Name: talla a_proteger; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER a_proteger BEFORE DELETE OR UPDATE ON tincol.talla FOR EACH ROW EXECUTE FUNCTION tincol.tg_proteger_fila('fecha_creacion');


--
-- Name: token_usuario a_proteger; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER a_proteger BEFORE DELETE OR UPDATE ON tincol.token_usuario FOR EACH ROW EXECUTE FUNCTION tincol.tg_proteger_fila('usuario_id', 'tipo', 'token_hash', 'nuevo_email', 'fecha_creacion', 'fecha_expiracion');


--
-- Name: usuario a_proteger; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER a_proteger BEFORE DELETE OR UPDATE ON tincol.usuario FOR EACH ROW EXECUTE FUNCTION tincol.tg_proteger_fila('fecha_registro');


--
-- Name: variante a_proteger; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER a_proteger BEFORE DELETE OR UPDATE ON tincol.variante FOR EACH ROW EXECUTE FUNCTION tincol.tg_proteger_fila('producto_id', 'talla_id', 'sku', 'fecha_creacion');


--
-- Name: envio b_estado; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER b_estado BEFORE INSERT OR UPDATE ON tincol.envio FOR EACH ROW EXECUTE FUNCTION tincol.tg_transicion_estado();


--
-- Name: incidencia_envio b_estado; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER b_estado BEFORE INSERT OR UPDATE ON tincol.incidencia_envio FOR EACH ROW EXECUTE FUNCTION tincol.tg_transicion_estado();


--
-- Name: incidencia_pago b_estado; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER b_estado BEFORE INSERT OR UPDATE ON tincol.incidencia_pago FOR EACH ROW EXECUTE FUNCTION tincol.tg_transicion_estado();


--
-- Name: intento_entrega b_estado; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER b_estado BEFORE INSERT OR UPDATE ON tincol.intento_entrega FOR EACH ROW EXECUTE FUNCTION tincol.tg_transicion_estado();


--
-- Name: intento_reembolso b_estado; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER b_estado BEFORE INSERT OR UPDATE ON tincol.intento_reembolso FOR EACH ROW EXECUTE FUNCTION tincol.tg_transicion_estado();


--
-- Name: notificacion b_estado; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER b_estado BEFORE INSERT OR UPDATE ON tincol.notificacion FOR EACH ROW EXECUTE FUNCTION tincol.tg_transicion_estado();


--
-- Name: pago b_estado; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER b_estado BEFORE INSERT OR UPDATE ON tincol.pago FOR EACH ROW EXECUTE FUNCTION tincol.tg_transicion_estado();


--
-- Name: pedido b_estado; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER b_estado BEFORE INSERT OR UPDATE ON tincol.pedido FOR EACH ROW EXECUTE FUNCTION tincol.tg_transicion_estado();


--
-- Name: reembolso b_estado; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER b_estado BEFORE INSERT OR UPDATE ON tincol.reembolso FOR EACH ROW EXECUTE FUNCTION tincol.tg_transicion_estado();


--
-- Name: solicitud_cancelacion b_estado; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER b_estado BEFORE INSERT OR UPDATE ON tincol.solicitud_cancelacion FOR EACH ROW EXECUTE FUNCTION tincol.tg_transicion_estado();


--
-- Name: variante b_stock_control; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER b_stock_control BEFORE INSERT OR UPDATE OF stock ON tincol.variante FOR EACH ROW EXECUTE FUNCTION tincol.tg_variante_stock();


--
-- Name: usuario b_ultimo_admin; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER b_ultimo_admin BEFORE UPDATE OF rol, activo ON tincol.usuario FOR EACH ROW EXECUTE FUNCTION tincol.tg_ultimo_admin();


--
-- Name: detalle_pedido c_raiz_pedido; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER c_raiz_pedido BEFORE INSERT OR UPDATE ON tincol.detalle_pedido FOR EACH ROW EXECUTE FUNCTION tincol.tg_bloquear_pedido();


--
-- Name: envio c_raiz_pedido; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER c_raiz_pedido BEFORE INSERT OR UPDATE ON tincol.envio FOR EACH ROW EXECUTE FUNCTION tincol.tg_bloquear_pedido();


--
-- Name: historial_pedido c_raiz_pedido; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER c_raiz_pedido BEFORE INSERT OR UPDATE ON tincol.historial_pedido FOR EACH ROW EXECUTE FUNCTION tincol.tg_bloquear_pedido();


--
-- Name: incidencia_envio c_raiz_pedido; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER c_raiz_pedido BEFORE INSERT OR UPDATE ON tincol.incidencia_envio FOR EACH ROW EXECUTE FUNCTION tincol.tg_bloquear_pedido();


--
-- Name: incidencia_pago c_raiz_pedido; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER c_raiz_pedido BEFORE INSERT OR UPDATE ON tincol.incidencia_pago FOR EACH ROW EXECUTE FUNCTION tincol.tg_bloquear_pedido();


--
-- Name: intento_entrega c_raiz_pedido; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER c_raiz_pedido BEFORE INSERT OR UPDATE ON tincol.intento_entrega FOR EACH ROW EXECUTE FUNCTION tincol.tg_bloquear_pedido();


--
-- Name: intento_reembolso c_raiz_pedido; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER c_raiz_pedido BEFORE INSERT OR UPDATE ON tincol.intento_reembolso FOR EACH ROW EXECUTE FUNCTION tincol.tg_bloquear_pedido();


--
-- Name: movimiento_inventario c_raiz_pedido; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER c_raiz_pedido BEFORE INSERT OR UPDATE ON tincol.movimiento_inventario FOR EACH ROW EXECUTE FUNCTION tincol.tg_bloquear_pedido();


--
-- Name: pago c_raiz_pedido; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER c_raiz_pedido BEFORE INSERT OR UPDATE ON tincol.pago FOR EACH ROW EXECUTE FUNCTION tincol.tg_bloquear_pedido();


--
-- Name: recuperacion_mercancia c_raiz_pedido; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER c_raiz_pedido BEFORE INSERT OR UPDATE ON tincol.recuperacion_mercancia FOR EACH ROW EXECUTE FUNCTION tincol.tg_bloquear_pedido();


--
-- Name: reembolso c_raiz_pedido; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER c_raiz_pedido BEFORE INSERT OR UPDATE ON tincol.reembolso FOR EACH ROW EXECUTE FUNCTION tincol.tg_bloquear_pedido();


--
-- Name: solicitud_cancelacion c_raiz_pedido; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER c_raiz_pedido BEFORE INSERT OR UPDATE ON tincol.solicitud_cancelacion FOR EACH ROW EXECUTE FUNCTION tincol.tg_bloquear_pedido();


--
-- Name: envio d_actor_relaciones; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER d_actor_relaciones BEFORE INSERT OR UPDATE ON tincol.envio FOR EACH ROW EXECUTE FUNCTION tincol.tg_actor_relaciones();


--
-- Name: historial_pedido d_actor_relaciones; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER d_actor_relaciones BEFORE INSERT OR UPDATE ON tincol.historial_pedido FOR EACH ROW EXECUTE FUNCTION tincol.tg_actor_relaciones();


--
-- Name: incidencia_envio d_actor_relaciones; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER d_actor_relaciones BEFORE INSERT OR UPDATE ON tincol.incidencia_envio FOR EACH ROW EXECUTE FUNCTION tincol.tg_actor_relaciones();


--
-- Name: incidencia_pago d_actor_relaciones; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER d_actor_relaciones BEFORE INSERT OR UPDATE ON tincol.incidencia_pago FOR EACH ROW EXECUTE FUNCTION tincol.tg_actor_relaciones();


--
-- Name: intento_entrega d_actor_relaciones; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER d_actor_relaciones BEFORE INSERT OR UPDATE ON tincol.intento_entrega FOR EACH ROW EXECUTE FUNCTION tincol.tg_actor_relaciones();


--
-- Name: intento_reembolso d_actor_relaciones; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER d_actor_relaciones BEFORE INSERT OR UPDATE ON tincol.intento_reembolso FOR EACH ROW EXECUTE FUNCTION tincol.tg_actor_relaciones();


--
-- Name: notificacion d_actor_relaciones; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER d_actor_relaciones BEFORE INSERT OR UPDATE ON tincol.notificacion FOR EACH ROW EXECUTE FUNCTION tincol.tg_actor_relaciones();


--
-- Name: pago d_actor_relaciones; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER d_actor_relaciones BEFORE INSERT OR UPDATE ON tincol.pago FOR EACH ROW EXECUTE FUNCTION tincol.tg_actor_relaciones();


--
-- Name: recuperacion_mercancia d_actor_relaciones; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER d_actor_relaciones BEFORE INSERT OR UPDATE ON tincol.recuperacion_mercancia FOR EACH ROW EXECUTE FUNCTION tincol.tg_actor_relaciones();


--
-- Name: reembolso d_actor_relaciones; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER d_actor_relaciones BEFORE INSERT OR UPDATE ON tincol.reembolso FOR EACH ROW EXECUTE FUNCTION tincol.tg_actor_relaciones();


--
-- Name: solicitud_cancelacion d_actor_relaciones; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER d_actor_relaciones BEFORE INSERT OR UPDATE ON tincol.solicitud_cancelacion FOR EACH ROW EXECUTE FUNCTION tincol.tg_actor_relaciones();


--
-- Name: incidencia_pago e_identidad_bancaria; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER e_identidad_bancaria BEFORE INSERT OR UPDATE OF clave_transferencia ON tincol.incidencia_pago FOR EACH ROW EXECUTE FUNCTION tincol.tg_identidad_bancaria();


--
-- Name: intento_reembolso e_identidad_bancaria; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER e_identidad_bancaria BEFORE INSERT OR UPDATE OF clave_transferencia ON tincol.intento_reembolso FOR EACH ROW EXECUTE FUNCTION tincol.tg_identidad_bancaria();


--
-- Name: pago e_identidad_bancaria; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER e_identidad_bancaria BEFORE INSERT OR UPDATE OF clave_transferencia ON tincol.pago FOR EACH ROW EXECUTE FUNCTION tincol.tg_identidad_bancaria();


--
-- Name: reembolso e_identidad_bancaria; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER e_identidad_bancaria BEFORE INSERT OR UPDATE OF clave_transferencia ON tincol.reembolso FOR EACH ROW EXECUTE FUNCTION tincol.tg_identidad_bancaria();


--
-- Name: detalle_pedido f_detalle_nuevo; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER f_detalle_nuevo BEFORE INSERT ON tincol.detalle_pedido FOR EACH ROW EXECUTE FUNCTION tincol.tg_detalle_nuevo();


--
-- Name: notificacion f_evento_identidad; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER f_evento_identidad BEFORE INSERT ON tincol.notificacion FOR EACH ROW EXECUTE FUNCTION tincol.tg_evento_identidad();


--
-- Name: movimiento_inventario f_movimiento; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER f_movimiento BEFORE INSERT ON tincol.movimiento_inventario FOR EACH ROW EXECUTE FUNCTION tincol.tg_movimiento();


--
-- Name: pedido f_pedido_nuevo; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE TRIGGER f_pedido_nuevo BEFORE INSERT ON tincol.pedido FOR EACH ROW EXECUTE FUNCTION tincol.tg_pedido_nuevo();


--
-- Name: categoria z_catalogo_consistente; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE CONSTRAINT TRIGGER z_catalogo_consistente AFTER INSERT OR UPDATE ON tincol.categoria DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION tincol.tg_validar_catalogo();


--
-- Name: producto z_catalogo_consistente; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE CONSTRAINT TRIGGER z_catalogo_consistente AFTER INSERT OR UPDATE ON tincol.producto DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION tincol.tg_validar_catalogo();


--
-- Name: producto_imagen z_catalogo_consistente; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE CONSTRAINT TRIGGER z_catalogo_consistente AFTER INSERT OR DELETE OR UPDATE ON tincol.producto_imagen DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION tincol.tg_validar_catalogo();


--
-- Name: talla z_catalogo_consistente; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE CONSTRAINT TRIGGER z_catalogo_consistente AFTER INSERT OR UPDATE ON tincol.talla DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION tincol.tg_validar_catalogo();


--
-- Name: variante z_catalogo_consistente; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE CONSTRAINT TRIGGER z_catalogo_consistente AFTER INSERT OR UPDATE ON tincol.variante DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION tincol.tg_validar_catalogo();


--
-- Name: token_usuario z_nuevo_token_usuario; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE CONSTRAINT TRIGGER z_nuevo_token_usuario AFTER INSERT ON tincol.token_usuario DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION tincol.tg_nuevo_token();


--
-- Name: usuario z_nuevo_usuario; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE CONSTRAINT TRIGGER z_nuevo_usuario AFTER INSERT ON tincol.usuario DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION tincol.tg_nuevo_usuario();


--
-- Name: detalle_pedido z_pedido_consistente; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE CONSTRAINT TRIGGER z_pedido_consistente AFTER INSERT OR UPDATE ON tincol.detalle_pedido DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION tincol.tg_validar_pedido();


--
-- Name: envio z_pedido_consistente; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE CONSTRAINT TRIGGER z_pedido_consistente AFTER INSERT OR UPDATE ON tincol.envio DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION tincol.tg_validar_pedido();


--
-- Name: historial_pedido z_pedido_consistente; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE CONSTRAINT TRIGGER z_pedido_consistente AFTER INSERT OR UPDATE ON tincol.historial_pedido DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION tincol.tg_validar_pedido();


--
-- Name: incidencia_envio z_pedido_consistente; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE CONSTRAINT TRIGGER z_pedido_consistente AFTER INSERT OR UPDATE ON tincol.incidencia_envio DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION tincol.tg_validar_pedido();


--
-- Name: incidencia_pago z_pedido_consistente; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE CONSTRAINT TRIGGER z_pedido_consistente AFTER INSERT OR UPDATE ON tincol.incidencia_pago DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION tincol.tg_validar_pedido();


--
-- Name: intento_entrega z_pedido_consistente; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE CONSTRAINT TRIGGER z_pedido_consistente AFTER INSERT OR UPDATE ON tincol.intento_entrega DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION tincol.tg_validar_pedido();


--
-- Name: intento_reembolso z_pedido_consistente; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE CONSTRAINT TRIGGER z_pedido_consistente AFTER INSERT OR UPDATE ON tincol.intento_reembolso DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION tincol.tg_validar_pedido();


--
-- Name: movimiento_inventario z_pedido_consistente; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE CONSTRAINT TRIGGER z_pedido_consistente AFTER INSERT OR UPDATE ON tincol.movimiento_inventario DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION tincol.tg_validar_pedido();


--
-- Name: pago z_pedido_consistente; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE CONSTRAINT TRIGGER z_pedido_consistente AFTER INSERT OR UPDATE ON tincol.pago DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION tincol.tg_validar_pedido();


--
-- Name: pedido z_pedido_consistente; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE CONSTRAINT TRIGGER z_pedido_consistente AFTER INSERT OR UPDATE ON tincol.pedido DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION tincol.tg_validar_pedido();


--
-- Name: recuperacion_mercancia z_pedido_consistente; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE CONSTRAINT TRIGGER z_pedido_consistente AFTER INSERT OR UPDATE ON tincol.recuperacion_mercancia DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION tincol.tg_validar_pedido();


--
-- Name: reembolso z_pedido_consistente; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE CONSTRAINT TRIGGER z_pedido_consistente AFTER INSERT OR UPDATE ON tincol.reembolso DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION tincol.tg_validar_pedido();


--
-- Name: solicitud_cancelacion z_pedido_consistente; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE CONSTRAINT TRIGGER z_pedido_consistente AFTER INSERT OR UPDATE ON tincol.solicitud_cancelacion DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION tincol.tg_validar_pedido();


--
-- Name: usuario z_seguridad_cuenta; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE CONSTRAINT TRIGGER z_seguridad_cuenta AFTER UPDATE ON tincol.usuario DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION tincol.tg_seguridad_cuenta();


--
-- Name: movimiento_inventario z_stock_consistente; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE CONSTRAINT TRIGGER z_stock_consistente AFTER INSERT ON tincol.movimiento_inventario DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION tincol.tg_validar_stock();


--
-- Name: variante z_stock_consistente; Type: TRIGGER; Schema: tincol; Owner: tincol_owner
--

CREATE CONSTRAINT TRIGGER z_stock_consistente AFTER INSERT OR UPDATE ON tincol.variante DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION tincol.tg_validar_stock();


--
-- Name: carrito fk_carrito_usuario_id; Type: FK CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.carrito
    ADD CONSTRAINT fk_carrito_usuario_id FOREIGN KEY (usuario_id) REFERENCES tincol.usuario(id) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: detalle_pedido fk_detalle_pedido_categoria_id; Type: FK CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.detalle_pedido
    ADD CONSTRAINT fk_detalle_pedido_categoria_id FOREIGN KEY (categoria_id) REFERENCES tincol.categoria(id) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: detalle_pedido fk_detalle_pedido_pedido_id; Type: FK CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.detalle_pedido
    ADD CONSTRAINT fk_detalle_pedido_pedido_id FOREIGN KEY (pedido_id) REFERENCES tincol.pedido(id) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: detalle_pedido fk_detalle_pedido_variante_id; Type: FK CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.detalle_pedido
    ADD CONSTRAINT fk_detalle_pedido_variante_id FOREIGN KEY (variante_id) REFERENCES tincol.variante(id) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: direccion_envio fk_direccion_envio_usuario_id; Type: FK CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.direccion_envio
    ADD CONSTRAINT fk_direccion_envio_usuario_id FOREIGN KEY (usuario_id) REFERENCES tincol.usuario(id) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: envio fk_envio_pedido_id; Type: FK CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.envio
    ADD CONSTRAINT fk_envio_pedido_id FOREIGN KEY (pedido_id) REFERENCES tincol.pedido(id) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: envio fk_envio_usuario_despacho_id; Type: FK CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.envio
    ADD CONSTRAINT fk_envio_usuario_despacho_id FOREIGN KEY (usuario_despacho_id) REFERENCES tincol.usuario(id) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: envio fk_envio_usuario_entrega_id; Type: FK CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.envio
    ADD CONSTRAINT fk_envio_usuario_entrega_id FOREIGN KEY (usuario_entrega_id) REFERENCES tincol.usuario(id) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: envio fk_envio_usuario_retorno_id; Type: FK CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.envio
    ADD CONSTRAINT fk_envio_usuario_retorno_id FOREIGN KEY (usuario_retorno_id) REFERENCES tincol.usuario(id) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: historial_pedido fk_historial_pedido_pedido_id; Type: FK CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.historial_pedido
    ADD CONSTRAINT fk_historial_pedido_pedido_id FOREIGN KEY (pedido_id) REFERENCES tincol.pedido(id) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: historial_pedido fk_historial_pedido_usuario_id; Type: FK CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.historial_pedido
    ADD CONSTRAINT fk_historial_pedido_usuario_id FOREIGN KEY (usuario_id) REFERENCES tincol.usuario(id) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: incidencia_envio fk_incidencia_envio_envio_id; Type: FK CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.incidencia_envio
    ADD CONSTRAINT fk_incidencia_envio_envio_id FOREIGN KEY (envio_id) REFERENCES tincol.envio(id) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: incidencia_envio fk_incidencia_envio_usuario_registro_id; Type: FK CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.incidencia_envio
    ADD CONSTRAINT fk_incidencia_envio_usuario_registro_id FOREIGN KEY (usuario_registro_id) REFERENCES tincol.usuario(id) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: incidencia_envio fk_incidencia_envio_usuario_resolutor_id; Type: FK CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.incidencia_envio
    ADD CONSTRAINT fk_incidencia_envio_usuario_resolutor_id FOREIGN KEY (usuario_resolutor_id) REFERENCES tincol.usuario(id) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: incidencia_pago fk_incidencia_pago_metodo_pago_id; Type: FK CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.incidencia_pago
    ADD CONSTRAINT fk_incidencia_pago_metodo_pago_id FOREIGN KEY (metodo_pago_id) REFERENCES tincol.metodo_pago(id) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: incidencia_pago fk_incidencia_pago_pago_id; Type: FK CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.incidencia_pago
    ADD CONSTRAINT fk_incidencia_pago_pago_id FOREIGN KEY (pago_id) REFERENCES tincol.pago(id) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: incidencia_pago fk_incidencia_pago_pedido_id; Type: FK CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.incidencia_pago
    ADD CONSTRAINT fk_incidencia_pago_pedido_id FOREIGN KEY (pedido_id) REFERENCES tincol.pedido(id) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: incidencia_pago fk_incidencia_pago_usuario_registro_id; Type: FK CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.incidencia_pago
    ADD CONSTRAINT fk_incidencia_pago_usuario_registro_id FOREIGN KEY (usuario_registro_id) REFERENCES tincol.usuario(id) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: incidencia_pago fk_incidencia_pago_usuario_resolutor_id; Type: FK CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.incidencia_pago
    ADD CONSTRAINT fk_incidencia_pago_usuario_resolutor_id FOREIGN KEY (usuario_resolutor_id) REFERENCES tincol.usuario(id) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: intento_entrega fk_intento_entrega_pedido_id; Type: FK CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.intento_entrega
    ADD CONSTRAINT fk_intento_entrega_pedido_id FOREIGN KEY (pedido_id) REFERENCES tincol.pedido(id) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: intento_entrega fk_intento_entrega_usuario_inicio_id; Type: FK CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.intento_entrega
    ADD CONSTRAINT fk_intento_entrega_usuario_inicio_id FOREIGN KEY (usuario_inicio_id) REFERENCES tincol.usuario(id) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: intento_entrega fk_intento_entrega_usuario_resolutor_id; Type: FK CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.intento_entrega
    ADD CONSTRAINT fk_intento_entrega_usuario_resolutor_id FOREIGN KEY (usuario_resolutor_id) REFERENCES tincol.usuario(id) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: intento_reembolso fk_intento_reembolso_reembolso_id; Type: FK CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.intento_reembolso
    ADD CONSTRAINT fk_intento_reembolso_reembolso_id FOREIGN KEY (reembolso_id) REFERENCES tincol.reembolso(id) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: intento_reembolso fk_intento_reembolso_usuario_inicio_id; Type: FK CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.intento_reembolso
    ADD CONSTRAINT fk_intento_reembolso_usuario_inicio_id FOREIGN KEY (usuario_inicio_id) REFERENCES tincol.usuario(id) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: intento_reembolso fk_intento_reembolso_usuario_resolutor_id; Type: FK CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.intento_reembolso
    ADD CONSTRAINT fk_intento_reembolso_usuario_resolutor_id FOREIGN KEY (usuario_resolutor_id) REFERENCES tincol.usuario(id) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: item_carrito fk_item_carrito_carrito_id; Type: FK CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.item_carrito
    ADD CONSTRAINT fk_item_carrito_carrito_id FOREIGN KEY (carrito_id) REFERENCES tincol.carrito(id) ON UPDATE RESTRICT ON DELETE CASCADE;


--
-- Name: item_carrito fk_item_carrito_variante_id; Type: FK CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.item_carrito
    ADD CONSTRAINT fk_item_carrito_variante_id FOREIGN KEY (variante_id) REFERENCES tincol.variante(id) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: movimiento_inventario fk_movimiento_inventario_pedido_id; Type: FK CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.movimiento_inventario
    ADD CONSTRAINT fk_movimiento_inventario_pedido_id FOREIGN KEY (pedido_id) REFERENCES tincol.pedido(id) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: movimiento_inventario fk_movimiento_inventario_recuperacion_id; Type: FK CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.movimiento_inventario
    ADD CONSTRAINT fk_movimiento_inventario_recuperacion_id FOREIGN KEY (recuperacion_id) REFERENCES tincol.recuperacion_mercancia(id) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: movimiento_inventario fk_movimiento_inventario_usuario_id; Type: FK CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.movimiento_inventario
    ADD CONSTRAINT fk_movimiento_inventario_usuario_id FOREIGN KEY (usuario_id) REFERENCES tincol.usuario(id) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: movimiento_inventario fk_movimiento_inventario_variante_id; Type: FK CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.movimiento_inventario
    ADD CONSTRAINT fk_movimiento_inventario_variante_id FOREIGN KEY (variante_id) REFERENCES tincol.variante(id) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: notificacion fk_notificacion_pedido_id; Type: FK CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.notificacion
    ADD CONSTRAINT fk_notificacion_pedido_id FOREIGN KEY (pedido_id) REFERENCES tincol.pedido(id) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: notificacion fk_notificacion_token_usuario_id; Type: FK CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.notificacion
    ADD CONSTRAINT fk_notificacion_token_usuario_id FOREIGN KEY (token_usuario_id) REFERENCES tincol.token_usuario(id) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: notificacion fk_notificacion_usuario_id; Type: FK CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.notificacion
    ADD CONSTRAINT fk_notificacion_usuario_id FOREIGN KEY (usuario_id) REFERENCES tincol.usuario(id) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: notificacion fk_notificacion_usuario_reactivador_id; Type: FK CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.notificacion
    ADD CONSTRAINT fk_notificacion_usuario_reactivador_id FOREIGN KEY (usuario_reactivador_id) REFERENCES tincol.usuario(id) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: pago fk_pago_metodo_pago_id; Type: FK CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.pago
    ADD CONSTRAINT fk_pago_metodo_pago_id FOREIGN KEY (metodo_pago_id) REFERENCES tincol.metodo_pago(id) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: pago fk_pago_pedido_id; Type: FK CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.pago
    ADD CONSTRAINT fk_pago_pedido_id FOREIGN KEY (pedido_id) REFERENCES tincol.pedido(id) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: pago fk_pago_usuario_verificador_id; Type: FK CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.pago
    ADD CONSTRAINT fk_pago_usuario_verificador_id FOREIGN KEY (usuario_verificador_id) REFERENCES tincol.usuario(id) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: pedido fk_pedido_direccion_id; Type: FK CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.pedido
    ADD CONSTRAINT fk_pedido_direccion_id FOREIGN KEY (direccion_id) REFERENCES tincol.direccion_envio(id) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: pedido fk_pedido_usuario_id; Type: FK CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.pedido
    ADD CONSTRAINT fk_pedido_usuario_id FOREIGN KEY (usuario_id) REFERENCES tincol.usuario(id) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: producto fk_producto_categoria_id; Type: FK CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.producto
    ADD CONSTRAINT fk_producto_categoria_id FOREIGN KEY (categoria_id) REFERENCES tincol.categoria(id) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: producto_imagen fk_producto_imagen_producto_id; Type: FK CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.producto_imagen
    ADD CONSTRAINT fk_producto_imagen_producto_id FOREIGN KEY (producto_id) REFERENCES tincol.producto(id) ON UPDATE RESTRICT ON DELETE CASCADE;


--
-- Name: recuperacion_mercancia fk_recuperacion_mercancia_detalle_pedido_id; Type: FK CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.recuperacion_mercancia
    ADD CONSTRAINT fk_recuperacion_mercancia_detalle_pedido_id FOREIGN KEY (detalle_pedido_id) REFERENCES tincol.detalle_pedido(id) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: recuperacion_mercancia fk_recuperacion_mercancia_usuario_id; Type: FK CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.recuperacion_mercancia
    ADD CONSTRAINT fk_recuperacion_mercancia_usuario_id FOREIGN KEY (usuario_id) REFERENCES tincol.usuario(id) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: reembolso fk_reembolso_incidencia_pago_id; Type: FK CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.reembolso
    ADD CONSTRAINT fk_reembolso_incidencia_pago_id FOREIGN KEY (incidencia_pago_id) REFERENCES tincol.incidencia_pago(id) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: reembolso fk_reembolso_pago_id; Type: FK CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.reembolso
    ADD CONSTRAINT fk_reembolso_pago_id FOREIGN KEY (pago_id) REFERENCES tincol.pago(id) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: reembolso fk_reembolso_usuario_confirmador_id; Type: FK CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.reembolso
    ADD CONSTRAINT fk_reembolso_usuario_confirmador_id FOREIGN KEY (usuario_confirmador_id) REFERENCES tincol.usuario(id) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: reembolso fk_reembolso_usuario_registro_id; Type: FK CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.reembolso
    ADD CONSTRAINT fk_reembolso_usuario_registro_id FOREIGN KEY (usuario_registro_id) REFERENCES tincol.usuario(id) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: sesion_usuario fk_sesion_usuario_usuario_id; Type: FK CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.sesion_usuario
    ADD CONSTRAINT fk_sesion_usuario_usuario_id FOREIGN KEY (usuario_id) REFERENCES tincol.usuario(id) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: solicitud_cancelacion fk_solicitud_cancelacion_pedido_id; Type: FK CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.solicitud_cancelacion
    ADD CONSTRAINT fk_solicitud_cancelacion_pedido_id FOREIGN KEY (pedido_id) REFERENCES tincol.pedido(id) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: solicitud_cancelacion fk_solicitud_cancelacion_usuario_id; Type: FK CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.solicitud_cancelacion
    ADD CONSTRAINT fk_solicitud_cancelacion_usuario_id FOREIGN KEY (usuario_id) REFERENCES tincol.usuario(id) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: solicitud_cancelacion fk_solicitud_cancelacion_usuario_resolutor_id; Type: FK CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.solicitud_cancelacion
    ADD CONSTRAINT fk_solicitud_cancelacion_usuario_resolutor_id FOREIGN KEY (usuario_resolutor_id) REFERENCES tincol.usuario(id) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: token_usuario fk_token_usuario_usuario_id; Type: FK CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.token_usuario
    ADD CONSTRAINT fk_token_usuario_usuario_id FOREIGN KEY (usuario_id) REFERENCES tincol.usuario(id) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: variante fk_variante_producto_id; Type: FK CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.variante
    ADD CONSTRAINT fk_variante_producto_id FOREIGN KEY (producto_id) REFERENCES tincol.producto(id) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: variante fk_variante_talla_id; Type: FK CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.variante
    ADD CONSTRAINT fk_variante_talla_id FOREIGN KEY (talla_id) REFERENCES tincol.talla(id) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: log_acceso log_acceso_usuario_id_fkey; Type: FK CONSTRAINT; Schema: tincol; Owner: tincol_owner
--

ALTER TABLE ONLY tincol.log_acceso
    ADD CONSTRAINT log_acceso_usuario_id_fkey FOREIGN KEY (usuario_id) REFERENCES tincol.usuario(id) ON DELETE RESTRICT;


--
-- Name: SCHEMA tincol; Type: ACL; Schema: -; Owner: tincol_owner
--

GRANT USAGE ON SCHEMA tincol TO tincol_api;
GRANT USAGE ON SCHEMA tincol TO tincol_auth;
GRANT USAGE ON SCHEMA tincol TO tincol_worker;
GRANT USAGE ON SCHEMA tincol TO tincol_reportes;


--
-- Name: FUNCTION api_activar_metodo(p_actor integer, p_sesion uuid, p_id integer, p_activo boolean); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.api_activar_metodo(p_actor integer, p_sesion uuid, p_id integer, p_activo boolean) FROM PUBLIC;
GRANT ALL ON FUNCTION tincol.api_activar_metodo(p_actor integer, p_sesion uuid, p_id integer, p_activo boolean) TO tincol_api;


--
-- Name: FUNCTION api_administrar_usuario(p_actor integer, p_sesion uuid, p_usuario integer, p_rol text, p_activo boolean); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.api_administrar_usuario(p_actor integer, p_sesion uuid, p_usuario integer, p_rol text, p_activo boolean) FROM PUBLIC;
GRANT ALL ON FUNCTION tincol.api_administrar_usuario(p_actor integer, p_sesion uuid, p_usuario integer, p_rol text, p_activo boolean) TO tincol_api;


--
-- Name: FUNCTION api_ajuste_stock(p_actor integer, p_sesion uuid, p_variante integer, p_tipo text, p_cantidad integer, p_motivo text); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.api_ajuste_stock(p_actor integer, p_sesion uuid, p_variante integer, p_tipo text, p_cantidad integer, p_motivo text) FROM PUBLIC;
GRANT ALL ON FUNCTION tincol.api_ajuste_stock(p_actor integer, p_sesion uuid, p_variante integer, p_tipo text, p_cantidad integer, p_motivo text) TO tincol_api;


--
-- Name: FUNCTION api_autorizar_incidencia(p_actor integer, p_sesion uuid, p_id integer, p_monto numeric, p_motivo text); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.api_autorizar_incidencia(p_actor integer, p_sesion uuid, p_id integer, p_monto numeric, p_motivo text) FROM PUBLIC;
GRANT ALL ON FUNCTION tincol.api_autorizar_incidencia(p_actor integer, p_sesion uuid, p_id integer, p_monto numeric, p_motivo text) TO tincol_api;


--
-- Name: FUNCTION api_cancelar_pedido(p_actor integer, p_sesion uuid, p_pedido integer, p_motivo text, p_resultado_logistico text, p_inspeccion jsonb, p_fecha_retorno timestamp with time zone, p_evidencia_retorno text, p_evidencia_perdida text); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.api_cancelar_pedido(p_actor integer, p_sesion uuid, p_pedido integer, p_motivo text, p_resultado_logistico text, p_inspeccion jsonb, p_fecha_retorno timestamp with time zone, p_evidencia_retorno text, p_evidencia_perdida text) FROM PUBLIC;
GRANT ALL ON FUNCTION tincol.api_cancelar_pedido(p_actor integer, p_sesion uuid, p_pedido integer, p_motivo text, p_resultado_logistico text, p_inspeccion jsonb, p_fecha_retorno timestamp with time zone, p_evidencia_retorno text, p_evidencia_perdida text) TO tincol_api;


--
-- Name: FUNCTION api_carrito_cantidad(p_actor integer, p_sesion uuid, p_variante integer, p_cantidad integer); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.api_carrito_cantidad(p_actor integer, p_sesion uuid, p_variante integer, p_cantidad integer) FROM PUBLIC;
GRANT ALL ON FUNCTION tincol.api_carrito_cantidad(p_actor integer, p_sesion uuid, p_variante integer, p_cantidad integer) TO tincol_api;


--
-- Name: FUNCTION api_categoria(p_actor integer, p_sesion uuid, p_id integer, p_nombre text, p_descripcion text, p_activo boolean); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.api_categoria(p_actor integer, p_sesion uuid, p_id integer, p_nombre text, p_descripcion text, p_activo boolean) FROM PUBLIC;
GRANT ALL ON FUNCTION tincol.api_categoria(p_actor integer, p_sesion uuid, p_id integer, p_nombre text, p_descripcion text, p_activo boolean) TO tincol_api;


--
-- Name: FUNCTION api_checkout(p_actor integer, p_sesion uuid, p_clave uuid, p_hash text, p_modalidad text, p_direccion integer, p_lineas jsonb, p_direccion_aceptada jsonb, p_observaciones text); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.api_checkout(p_actor integer, p_sesion uuid, p_clave uuid, p_hash text, p_modalidad text, p_direccion integer, p_lineas jsonb, p_direccion_aceptada jsonb, p_observaciones text) FROM PUBLIC;
GRANT ALL ON FUNCTION tincol.api_checkout(p_actor integer, p_sesion uuid, p_clave uuid, p_hash text, p_modalidad text, p_direccion integer, p_lineas jsonb, p_direccion_aceptada jsonb, p_observaciones text) TO tincol_api;


--
-- Name: FUNCTION api_confirmar_entrega_final(p_actor integer, p_sesion uuid, p_pedido integer, p_fecha timestamp with time zone, p_evidencia text, p_correccion text); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.api_confirmar_entrega_final(p_actor integer, p_sesion uuid, p_pedido integer, p_fecha timestamp with time zone, p_evidencia text, p_correccion text) FROM PUBLIC;
GRANT ALL ON FUNCTION tincol.api_confirmar_entrega_final(p_actor integer, p_sesion uuid, p_pedido integer, p_fecha timestamp with time zone, p_evidencia text, p_correccion text) TO tincol_api;


--
-- Name: FUNCTION api_crear_personal(p_actor integer, p_sesion uuid, p_nombre text, p_email text, p_hash text, p_rol text); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.api_crear_personal(p_actor integer, p_sesion uuid, p_nombre text, p_email text, p_hash text, p_rol text) FROM PUBLIC;
GRANT ALL ON FUNCTION tincol.api_crear_personal(p_actor integer, p_sesion uuid, p_nombre text, p_email text, p_hash text, p_rol text) TO tincol_api;


--
-- Name: FUNCTION api_direccion(p_actor integer, p_sesion uuid, p_id integer, p_datos jsonb, p_activo boolean); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.api_direccion(p_actor integer, p_sesion uuid, p_id integer, p_datos jsonb, p_activo boolean) FROM PUBLIC;
GRANT ALL ON FUNCTION tincol.api_direccion(p_actor integer, p_sesion uuid, p_id integer, p_datos jsonb, p_activo boolean) TO tincol_api;


--
-- Name: FUNCTION api_direccion_predeterminada(p_actor integer, p_sesion uuid, p_id integer); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.api_direccion_predeterminada(p_actor integer, p_sesion uuid, p_id integer) FROM PUBLIC;
GRANT ALL ON FUNCTION tincol.api_direccion_predeterminada(p_actor integer, p_sesion uuid, p_id integer) TO tincol_api;


--
-- Name: FUNCTION api_editar_nombre(p_actor integer, p_sesion uuid, p_nombre text); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.api_editar_nombre(p_actor integer, p_sesion uuid, p_nombre text) FROM PUBLIC;
GRANT ALL ON FUNCTION tincol.api_editar_nombre(p_actor integer, p_sesion uuid, p_nombre text) TO tincol_api;


--
-- Name: FUNCTION api_gestionar_envio(p_actor integer, p_sesion uuid, p_pedido integer, p_estado text, p_transportista text, p_seguimiento text, p_motivo text, p_evidencia text); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.api_gestionar_envio(p_actor integer, p_sesion uuid, p_pedido integer, p_estado text, p_transportista text, p_seguimiento text, p_motivo text, p_evidencia text) FROM PUBLIC;
GRANT ALL ON FUNCTION tincol.api_gestionar_envio(p_actor integer, p_sesion uuid, p_pedido integer, p_estado text, p_transportista text, p_seguimiento text, p_motivo text, p_evidencia text) TO tincol_api;


--
-- Name: FUNCTION api_incidencia_envio(p_actor integer, p_sesion uuid, p_pedido integer, p_id bigint, p_tipo text, p_descripcion text, p_fecha timestamp with time zone, p_reintento timestamp with time zone, p_evidencia text, p_estado text, p_resolucion text); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.api_incidencia_envio(p_actor integer, p_sesion uuid, p_pedido integer, p_id bigint, p_tipo text, p_descripcion text, p_fecha timestamp with time zone, p_reintento timestamp with time zone, p_evidencia text, p_estado text, p_resolucion text) FROM PUBLIC;
GRANT ALL ON FUNCTION tincol.api_incidencia_envio(p_actor integer, p_sesion uuid, p_pedido integer, p_id bigint, p_tipo text, p_descripcion text, p_fecha timestamp with time zone, p_reintento timestamp with time zone, p_evidencia text, p_estado text, p_resolucion text) TO tincol_api;


--
-- Name: FUNCTION api_iniciar_entrega(p_actor integer, p_sesion uuid, p_id uuid, p_pedido integer, p_datos jsonb); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.api_iniciar_entrega(p_actor integer, p_sesion uuid, p_id uuid, p_pedido integer, p_datos jsonb) FROM PUBLIC;
GRANT ALL ON FUNCTION tincol.api_iniciar_entrega(p_actor integer, p_sesion uuid, p_id uuid, p_pedido integer, p_datos jsonb) TO tincol_api;


--
-- Name: FUNCTION api_iniciar_pago(p_actor integer, p_sesion uuid, p_pedido integer, p_metodo integer, p_ultimo_intento integer); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.api_iniciar_pago(p_actor integer, p_sesion uuid, p_pedido integer, p_metodo integer, p_ultimo_intento integer) FROM PUBLIC;
GRANT ALL ON FUNCTION tincol.api_iniciar_pago(p_actor integer, p_sesion uuid, p_pedido integer, p_metodo integer, p_ultimo_intento integer) TO tincol_api;


--
-- Name: FUNCTION api_iniciar_reembolso(p_actor integer, p_sesion uuid, p_id uuid, p_reembolso integer, p_datos jsonb); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.api_iniciar_reembolso(p_actor integer, p_sesion uuid, p_id uuid, p_reembolso integer, p_datos jsonb) FROM PUBLIC;
GRANT ALL ON FUNCTION tincol.api_iniciar_reembolso(p_actor integer, p_sesion uuid, p_id uuid, p_reembolso integer, p_datos jsonb) TO tincol_api;


--
-- Name: FUNCTION api_metodo_pago(p_actor integer, p_sesion uuid, p_tipo text, p_nombre text, p_banco text, p_titular text, p_cuenta text, p_qr text, p_instrucciones text, p_activar boolean); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.api_metodo_pago(p_actor integer, p_sesion uuid, p_tipo text, p_nombre text, p_banco text, p_titular text, p_cuenta text, p_qr text, p_instrucciones text, p_activar boolean) FROM PUBLIC;
GRANT ALL ON FUNCTION tincol.api_metodo_pago(p_actor integer, p_sesion uuid, p_tipo text, p_nombre text, p_banco text, p_titular text, p_cuenta text, p_qr text, p_instrucciones text, p_activar boolean) TO tincol_api;


--
-- Name: FUNCTION api_presentar_pago(p_actor integer, p_sesion uuid, p_pago integer, p_monto numeric, p_comprobante text, p_referencia text); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.api_presentar_pago(p_actor integer, p_sesion uuid, p_pago integer, p_monto numeric, p_comprobante text, p_referencia text) FROM PUBLIC;
GRANT ALL ON FUNCTION tincol.api_presentar_pago(p_actor integer, p_sesion uuid, p_pago integer, p_monto numeric, p_comprobante text, p_referencia text) TO tincol_api;


--
-- Name: FUNCTION api_producto(p_actor integer, p_sesion uuid, p_id integer, p_categoria integer, p_nombre text, p_descripcion text, p_precio numeric, p_oferta numeric, p_nuevo boolean, p_destacado boolean, p_activo boolean, p_imagenes jsonb, p_variantes jsonb); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.api_producto(p_actor integer, p_sesion uuid, p_id integer, p_categoria integer, p_nombre text, p_descripcion text, p_precio numeric, p_oferta numeric, p_nuevo boolean, p_destacado boolean, p_activo boolean, p_imagenes jsonb, p_variantes jsonb) FROM PUBLIC;
GRANT ALL ON FUNCTION tincol.api_producto(p_actor integer, p_sesion uuid, p_id integer, p_categoria integer, p_nombre text, p_descripcion text, p_precio numeric, p_oferta numeric, p_nuevo boolean, p_destacado boolean, p_activo boolean, p_imagenes jsonb, p_variantes jsonb) TO tincol_api;


--
-- Name: FUNCTION api_reactivar_notificacion(p_actor integer, p_sesion uuid, p_id uuid, p_motivo text, p_prueba_no_aceptacion boolean); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.api_reactivar_notificacion(p_actor integer, p_sesion uuid, p_id uuid, p_motivo text, p_prueba_no_aceptacion boolean) FROM PUBLIC;
GRANT ALL ON FUNCTION tincol.api_reactivar_notificacion(p_actor integer, p_sesion uuid, p_id uuid, p_motivo text, p_prueba_no_aceptacion boolean) TO tincol_api;


--
-- Name: FUNCTION api_rechazar_cancelacion(p_actor integer, p_sesion uuid, p_solicitud integer, p_motivo text); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.api_rechazar_cancelacion(p_actor integer, p_sesion uuid, p_solicitud integer, p_motivo text) FROM PUBLIC;
GRANT ALL ON FUNCTION tincol.api_rechazar_cancelacion(p_actor integer, p_sesion uuid, p_solicitud integer, p_motivo text) TO tincol_api;


--
-- Name: FUNCTION api_rechazar_pago(p_actor integer, p_sesion uuid, p_pago integer, p_motivo text); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.api_rechazar_pago(p_actor integer, p_sesion uuid, p_pago integer, p_motivo text) FROM PUBLIC;
GRANT ALL ON FUNCTION tincol.api_rechazar_pago(p_actor integer, p_sesion uuid, p_pago integer, p_motivo text) TO tincol_api;


--
-- Name: FUNCTION api_recuperar_mercancia(p_actor integer, p_sesion uuid, p_id uuid, p_detalle integer, p_clave text, p_hash text, p_recuperada integer, p_danada integer, p_evidencia text, p_motivo text, p_fecha timestamp with time zone); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.api_recuperar_mercancia(p_actor integer, p_sesion uuid, p_id uuid, p_detalle integer, p_clave text, p_hash text, p_recuperada integer, p_danada integer, p_evidencia text, p_motivo text, p_fecha timestamp with time zone) FROM PUBLIC;
GRANT ALL ON FUNCTION tincol.api_recuperar_mercancia(p_actor integer, p_sesion uuid, p_id uuid, p_detalle integer, p_clave text, p_hash text, p_recuperada integer, p_danada integer, p_evidencia text, p_motivo text, p_fecha timestamp with time zone) TO tincol_api;


--
-- Name: FUNCTION api_registrar_incidencia_pago(p_actor integer, p_sesion uuid, p_pedido integer, p_metodo integer, p_tipo text, p_monto numeric, p_clave text, p_fecha_banco timestamp with time zone, p_evidencia text, p_descripcion text); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.api_registrar_incidencia_pago(p_actor integer, p_sesion uuid, p_pedido integer, p_metodo integer, p_tipo text, p_monto numeric, p_clave text, p_fecha_banco timestamp with time zone, p_evidencia text, p_descripcion text) FROM PUBLIC;
GRANT ALL ON FUNCTION tincol.api_registrar_incidencia_pago(p_actor integer, p_sesion uuid, p_pedido integer, p_metodo integer, p_tipo text, p_monto numeric, p_clave text, p_fecha_banco timestamp with time zone, p_evidencia text, p_descripcion text) TO tincol_api;


--
-- Name: FUNCTION api_registrar_incidencia_vinculada(p_actor integer, p_sesion uuid, p_pago integer, p_tipo text, p_descripcion text, p_evidencia text); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.api_registrar_incidencia_vinculada(p_actor integer, p_sesion uuid, p_pago integer, p_tipo text, p_descripcion text, p_evidencia text) FROM PUBLIC;
GRANT ALL ON FUNCTION tincol.api_registrar_incidencia_vinculada(p_actor integer, p_sesion uuid, p_pago integer, p_tipo text, p_descripcion text, p_evidencia text) TO tincol_api;


--
-- Name: FUNCTION api_reordenar_imagenes(p_actor integer, p_sesion uuid, p_producto integer, p_ids integer[]); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.api_reordenar_imagenes(p_actor integer, p_sesion uuid, p_producto integer, p_ids integer[]) FROM PUBLIC;
GRANT ALL ON FUNCTION tincol.api_reordenar_imagenes(p_actor integer, p_sesion uuid, p_producto integer, p_ids integer[]) TO tincol_api;


--
-- Name: FUNCTION api_resolver_entrega(p_actor integer, p_sesion uuid, p_id uuid, p_resultado text, p_motivo text, p_fecha_fisica timestamp with time zone, p_evidencia text, p_custodia_y_retiro boolean); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.api_resolver_entrega(p_actor integer, p_sesion uuid, p_id uuid, p_resultado text, p_motivo text, p_fecha_fisica timestamp with time zone, p_evidencia text, p_custodia_y_retiro boolean) FROM PUBLIC;
GRANT ALL ON FUNCTION tincol.api_resolver_entrega(p_actor integer, p_sesion uuid, p_id uuid, p_resultado text, p_motivo text, p_fecha_fisica timestamp with time zone, p_evidencia text, p_custodia_y_retiro boolean) TO tincol_api;


--
-- Name: FUNCTION api_resolver_reembolso(p_actor integer, p_sesion uuid, p_id uuid, p_resultado text, p_motivo text, p_evidencia text, p_referencia text, p_clave_salida text, p_monto_comprobado numeric, p_destino_ref text, p_autorizacion_retirada boolean); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.api_resolver_reembolso(p_actor integer, p_sesion uuid, p_id uuid, p_resultado text, p_motivo text, p_evidencia text, p_referencia text, p_clave_salida text, p_monto_comprobado numeric, p_destino_ref text, p_autorizacion_retirada boolean) FROM PUBLIC;
GRANT ALL ON FUNCTION tincol.api_resolver_reembolso(p_actor integer, p_sesion uuid, p_id uuid, p_resultado text, p_motivo text, p_evidencia text, p_referencia text, p_clave_salida text, p_monto_comprobado numeric, p_destino_ref text, p_autorizacion_retirada boolean) TO tincol_api;


--
-- Name: FUNCTION api_solicitar_cancelacion(p_actor integer, p_sesion uuid, p_pedido integer, p_motivo text); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.api_solicitar_cancelacion(p_actor integer, p_sesion uuid, p_pedido integer, p_motivo text) FROM PUBLIC;
GRANT ALL ON FUNCTION tincol.api_solicitar_cancelacion(p_actor integer, p_sesion uuid, p_pedido integer, p_motivo text) TO tincol_api;


--
-- Name: FUNCTION api_talla(p_actor integer, p_sesion uuid, p_id integer, p_nombre text, p_orden integer, p_activo boolean); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.api_talla(p_actor integer, p_sesion uuid, p_id integer, p_nombre text, p_orden integer, p_activo boolean) FROM PUBLIC;
GRANT ALL ON FUNCTION tincol.api_talla(p_actor integer, p_sesion uuid, p_id integer, p_nombre text, p_orden integer, p_activo boolean) TO tincol_api;


--
-- Name: FUNCTION api_variante(p_actor integer, p_sesion uuid, p_id integer, p_producto integer, p_talla integer, p_activo boolean, p_stock_inicial integer); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.api_variante(p_actor integer, p_sesion uuid, p_id integer, p_producto integer, p_talla integer, p_activo boolean, p_stock_inicial integer) FROM PUBLIC;
GRANT ALL ON FUNCTION tincol.api_variante(p_actor integer, p_sesion uuid, p_id integer, p_producto integer, p_talla integer, p_activo boolean, p_stock_inicial integer) TO tincol_api;


--
-- Name: FUNCTION api_verificar_incidencia(p_actor integer, p_sesion uuid, p_id integer, p_monto numeric, p_clave text, p_fecha_banco timestamp with time zone, p_evidencia text); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.api_verificar_incidencia(p_actor integer, p_sesion uuid, p_id integer, p_monto numeric, p_clave text, p_fecha_banco timestamp with time zone, p_evidencia text) FROM PUBLIC;
GRANT ALL ON FUNCTION tincol.api_verificar_incidencia(p_actor integer, p_sesion uuid, p_id integer, p_monto numeric, p_clave text, p_fecha_banco timestamp with time zone, p_evidencia text) TO tincol_api;


--
-- Name: FUNCTION api_verificar_pago(p_actor integer, p_sesion uuid, p_pago integer, p_recibido numeric, p_clave text, p_fecha_banco timestamp with time zone, p_motivo text); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.api_verificar_pago(p_actor integer, p_sesion uuid, p_pago integer, p_recibido numeric, p_clave text, p_fecha_banco timestamp with time zone, p_motivo text) FROM PUBLIC;
GRANT ALL ON FUNCTION tincol.api_verificar_pago(p_actor integer, p_sesion uuid, p_pago integer, p_recibido numeric, p_clave text, p_fecha_banco timestamp with time zone, p_motivo text) TO tincol_api;


--
-- Name: COLUMN usuario.id; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT(id) ON TABLE tincol.usuario TO tincol_api;


--
-- Name: COLUMN usuario.nombre; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT(nombre) ON TABLE tincol.usuario TO tincol_api;


--
-- Name: COLUMN usuario.email; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT(email) ON TABLE tincol.usuario TO tincol_api;


--
-- Name: COLUMN usuario.rol; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT(rol) ON TABLE tincol.usuario TO tincol_api;


--
-- Name: COLUMN usuario.activo; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT(activo) ON TABLE tincol.usuario TO tincol_api;


--
-- Name: COLUMN usuario.fecha_registro; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT(fecha_registro) ON TABLE tincol.usuario TO tincol_api;


--
-- Name: COLUMN usuario.fecha_actualizacion; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT(fecha_actualizacion) ON TABLE tincol.usuario TO tincol_api;


--
-- Name: COLUMN usuario.fecha_verificacion_email; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT(fecha_verificacion_email) ON TABLE tincol.usuario TO tincol_api;


--
-- Name: FUNCTION auth_buscar_cuenta(p_email text); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.auth_buscar_cuenta(p_email text) FROM PUBLIC;
GRANT ALL ON FUNCTION tincol.auth_buscar_cuenta(p_email text) TO tincol_auth;


--
-- Name: FUNCTION auth_cambiar_password(p_actor integer, p_sesion uuid, p_hash_previo text, p_hash_nuevo text); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.auth_cambiar_password(p_actor integer, p_sesion uuid, p_hash_previo text, p_hash_nuevo text) FROM PUBLIC;
GRANT ALL ON FUNCTION tincol.auth_cambiar_password(p_actor integer, p_sesion uuid, p_hash_previo text, p_hash_nuevo text) TO tincol_auth;


--
-- Name: FUNCTION auth_cerrar_sesion(p_actor integer, p_sesion uuid); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.auth_cerrar_sesion(p_actor integer, p_sesion uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION tincol.auth_cerrar_sesion(p_actor integer, p_sesion uuid) TO tincol_auth;


--
-- Name: FUNCTION auth_cerrar_sesion_auditada(p_actor integer, p_sesion uuid, p_ip inet, p_navegador text, p_user_agent text); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.auth_cerrar_sesion_auditada(p_actor integer, p_sesion uuid, p_ip inet, p_navegador text, p_user_agent text) FROM PUBLIC;
GRANT ALL ON FUNCTION tincol.auth_cerrar_sesion_auditada(p_actor integer, p_sesion uuid, p_ip inet, p_navegador text, p_user_agent text) TO tincol_auth;


--
-- Name: FUNCTION auth_consumir_token(p_token uuid, p_hash text, p_tipo text, p_nuevo_password_hash text); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.auth_consumir_token(p_token uuid, p_hash text, p_tipo text, p_nuevo_password_hash text) FROM PUBLIC;
GRANT ALL ON FUNCTION tincol.auth_consumir_token(p_token uuid, p_hash text, p_tipo text, p_nuevo_password_hash text) TO tincol_auth;


--
-- Name: FUNCTION auth_contexto(p_usuario integer, p_sesion uuid); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.auth_contexto(p_usuario integer, p_sesion uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION tincol.auth_contexto(p_usuario integer, p_sesion uuid) TO tincol_auth;
GRANT ALL ON FUNCTION tincol.auth_contexto(p_usuario integer, p_sesion uuid) TO tincol_api;


--
-- Name: FUNCTION auth_crear_sesion(p_usuario integer, p_hash_previo text, p_refresh_hash text); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.auth_crear_sesion(p_usuario integer, p_hash_previo text, p_refresh_hash text) FROM PUBLIC;
GRANT ALL ON FUNCTION tincol.auth_crear_sesion(p_usuario integer, p_hash_previo text, p_refresh_hash text) TO tincol_auth;


--
-- Name: FUNCTION auth_emitir_token(p_usuario integer, p_token uuid, p_notificacion uuid, p_tipo text, p_token_hash text, p_cifrado bytea, p_nuevo_email text, p_sesion uuid, p_hash_previo text); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.auth_emitir_token(p_usuario integer, p_token uuid, p_notificacion uuid, p_tipo text, p_token_hash text, p_cifrado bytea, p_nuevo_email text, p_sesion uuid, p_hash_previo text) FROM PUBLIC;
GRANT ALL ON FUNCTION tincol.auth_emitir_token(p_usuario integer, p_token uuid, p_notificacion uuid, p_tipo text, p_token_hash text, p_cifrado bytea, p_nuevo_email text, p_sesion uuid, p_hash_previo text) TO tincol_auth;


--
-- Name: FUNCTION auth_listar_accesos(p_actor integer, p_sesion uuid, p_usuario integer, p_evento text, p_desde timestamp with time zone, p_hasta timestamp with time zone, p_pagina integer, p_limite integer); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.auth_listar_accesos(p_actor integer, p_sesion uuid, p_usuario integer, p_evento text, p_desde timestamp with time zone, p_hasta timestamp with time zone, p_pagina integer, p_limite integer) FROM PUBLIC;
GRANT ALL ON FUNCTION tincol.auth_listar_accesos(p_actor integer, p_sesion uuid, p_usuario integer, p_evento text, p_desde timestamp with time zone, p_hasta timestamp with time zone, p_pagina integer, p_limite integer) TO tincol_auth;


--
-- Name: FUNCTION auth_preparar_login(p_email text); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.auth_preparar_login(p_email text) FROM PUBLIC;
GRANT ALL ON FUNCTION tincol.auth_preparar_login(p_email text) TO tincol_auth;


--
-- Name: FUNCTION auth_registrar_cliente(p_nombre text, p_email text, p_hash text); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.auth_registrar_cliente(p_nombre text, p_email text, p_hash text) FROM PUBLIC;
GRANT ALL ON FUNCTION tincol.auth_registrar_cliente(p_nombre text, p_email text, p_hash text) TO tincol_auth;


--
-- Name: FUNCTION auth_registrar_fallo_login(p_usuario integer); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.auth_registrar_fallo_login(p_usuario integer) FROM PUBLIC;
GRANT ALL ON FUNCTION tincol.auth_registrar_fallo_login(p_usuario integer) TO tincol_auth;


--
-- Name: FUNCTION auth_registrar_ingreso(p_usuario integer, p_sesion uuid, p_ip inet, p_navegador text, p_user_agent text); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.auth_registrar_ingreso(p_usuario integer, p_sesion uuid, p_ip inet, p_navegador text, p_user_agent text) FROM PUBLIC;
GRANT ALL ON FUNCTION tincol.auth_registrar_ingreso(p_usuario integer, p_sesion uuid, p_ip inet, p_navegador text, p_user_agent text) TO tincol_auth;


--
-- Name: FUNCTION auth_reiniciar_intentos_login(p_usuario integer); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.auth_reiniciar_intentos_login(p_usuario integer) FROM PUBLIC;
GRANT ALL ON FUNCTION tincol.auth_reiniciar_intentos_login(p_usuario integer) TO tincol_auth;


--
-- Name: FUNCTION auth_rotar_sesion(p_usuario integer, p_sesion uuid, p_hash_actual text, p_hash_nuevo text); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.auth_rotar_sesion(p_usuario integer, p_sesion uuid, p_hash_actual text, p_hash_nuevo text) FROM PUBLIC;
GRANT ALL ON FUNCTION tincol.auth_rotar_sesion(p_usuario integer, p_sesion uuid, p_hash_actual text, p_hash_nuevo text) TO tincol_auth;


--
-- Name: FUNCTION bloquear_banco(p_clave text, p_salida boolean); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.bloquear_banco(p_clave text, p_salida boolean) FROM PUBLIC;


--
-- Name: FUNCTION cambio_pedido(p_id integer, p_actor integer, p_estado text, p_motivo text); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.cambio_pedido(p_id integer, p_actor integer, p_estado text, p_motivo text) FROM PUBLIC;


--
-- Name: FUNCTION clave_bancaria_valida(p_clave text); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.clave_bancaria_valida(p_clave text) FROM PUBLIC;


--
-- Name: FUNCTION clave_de_reembolso(p_id integer); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.clave_de_reembolso(p_id integer) FROM PUBLIC;


--
-- Name: FUNCTION crear_obligacion(p_pago integer, p_incidencia integer, p_monto numeric, p_actor integer, p_motivo text); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.crear_obligacion(p_pago integer, p_incidencia integer, p_monto numeric, p_actor integer, p_motivo text) FROM PUBLIC;


--
-- Name: FUNCTION dinero_valido(p numeric); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.dinero_valido(p numeric) FROM PUBLIC;


--
-- Name: FUNCTION exigir(p_ok boolean, p_msg text); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.exigir(p_ok boolean, p_msg text) FROM PUBLIC;


--
-- Name: FUNCTION generar_codigo(p_fecha timestamp with time zone); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.generar_codigo(p_fecha timestamp with time zone) FROM PUBLIC;


--
-- Name: FUNCTION generar_sku(); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.generar_sku() FROM PUBLIC;


--
-- Name: FUNCTION identidad_bancaria(p_banco text, p_cuenta text, p_ambito text, p_operacion text); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.identidad_bancaria(p_banco text, p_cuenta text, p_ambito text, p_operacion text) FROM PUBLIC;
GRANT ALL ON FUNCTION tincol.identidad_bancaria(p_banco text, p_cuenta text, p_ambito text, p_operacion text) TO tincol_api;


--
-- Name: FUNCTION instalar_primer_admin(p_nombre text, p_email text, p_hash text); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.instalar_primer_admin(p_nombre text, p_email text, p_hash text) FROM PUBLIC;


--
-- Name: FUNCTION mover(p_variante integer, p_actor integer, p_pedido integer, p_tipo text, p_cantidad integer, p_motivo text, p_recuperacion uuid); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.mover(p_variante integer, p_actor integer, p_pedido integer, p_tipo text, p_cantidad integer, p_motivo text, p_recuperacion uuid) FROM PUBLIC;


--
-- Name: FUNCTION obtener_raiz_pedido(p_tabla text, p_datos jsonb); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.obtener_raiz_pedido(p_tabla text, p_datos jsonb) FROM PUBLIC;


--
-- Name: FUNCTION pedido_de_reembolso(p_id integer); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.pedido_de_reembolso(p_id integer) FROM PUBLIC;


--
-- Name: FUNCTION registrar_evento(p_pedido integer, p_tipo text, p_clave text, p_datos jsonb); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.registrar_evento(p_pedido integer, p_tipo text, p_clave text, p_datos jsonb) FROM PUBLIC;


--
-- Name: FUNCTION revocar_accesos(p_usuario integer, p_motivo text, p_token_conservar uuid); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.revocar_accesos(p_usuario integer, p_motivo text, p_token_conservar uuid) FROM PUBLIC;


--
-- Name: FUNCTION rol_registrado(p_actor integer, p_roles text[]); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.rol_registrado(p_actor integer, p_roles text[]) FROM PUBLIC;


--
-- Name: FUNCTION tg_actor_relaciones(); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.tg_actor_relaciones() FROM PUBLIC;


--
-- Name: FUNCTION tg_bloquear_pedido(); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.tg_bloquear_pedido() FROM PUBLIC;


--
-- Name: FUNCTION tg_detalle_nuevo(); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.tg_detalle_nuevo() FROM PUBLIC;


--
-- Name: FUNCTION tg_evento_identidad(); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.tg_evento_identidad() FROM PUBLIC;


--
-- Name: FUNCTION tg_identidad_bancaria(); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.tg_identidad_bancaria() FROM PUBLIC;


--
-- Name: FUNCTION tg_movimiento(); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.tg_movimiento() FROM PUBLIC;


--
-- Name: FUNCTION tg_nuevo_token(); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.tg_nuevo_token() FROM PUBLIC;


--
-- Name: FUNCTION tg_nuevo_usuario(); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.tg_nuevo_usuario() FROM PUBLIC;


--
-- Name: FUNCTION tg_pedido_nuevo(); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.tg_pedido_nuevo() FROM PUBLIC;


--
-- Name: FUNCTION tg_proteger_fila(); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.tg_proteger_fila() FROM PUBLIC;


--
-- Name: FUNCTION tg_seguridad_cuenta(); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.tg_seguridad_cuenta() FROM PUBLIC;


--
-- Name: FUNCTION tg_transicion_estado(); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.tg_transicion_estado() FROM PUBLIC;


--
-- Name: FUNCTION tg_ultimo_admin(); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.tg_ultimo_admin() FROM PUBLIC;


--
-- Name: FUNCTION tg_validar_catalogo(); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.tg_validar_catalogo() FROM PUBLIC;


--
-- Name: FUNCTION tg_validar_pedido(); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.tg_validar_pedido() FROM PUBLIC;


--
-- Name: FUNCTION tg_validar_stock(); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.tg_validar_stock() FROM PUBLIC;


--
-- Name: FUNCTION tg_variante_stock(); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.tg_variante_stock() FROM PUBLIC;


--
-- Name: FUNCTION validar_actor(p_actor integer, p_sesion uuid, p_roles text[]); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.validar_actor(p_actor integer, p_sesion uuid, p_roles text[]) FROM PUBLIC;


--
-- Name: FUNCTION validar_manifiesto(p_pedido integer, p_doc jsonb, p_estado text); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.validar_manifiesto(p_pedido integer, p_doc jsonb, p_estado text) FROM PUBLIC;


--
-- Name: FUNCTION verificar_finanzas(p_pedido integer); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.verificar_finanzas(p_pedido integer) FROM PUBLIC;


--
-- Name: FUNCTION verificar_pedido(p_id integer); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.verificar_pedido(p_id integer) FROM PUBLIC;


--
-- Name: FUNCTION verificar_producto(p_id integer); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.verificar_producto(p_id integer) FROM PUBLIC;


--
-- Name: FUNCTION verificar_recuperacion(p_id uuid); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.verificar_recuperacion(p_id uuid) FROM PUBLIC;


--
-- Name: FUNCTION verificar_stock(p_variante integer); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.verificar_stock(p_variante integer) FROM PUBLIC;


--
-- Name: FUNCTION worker_conciliar_aceptacion(p_id uuid, p_proveedor_id text, p_fecha_aceptacion timestamp with time zone); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.worker_conciliar_aceptacion(p_id uuid, p_proveedor_id text, p_fecha_aceptacion timestamp with time zone) FROM PUBLIC;
GRANT ALL ON FUNCTION tincol.worker_conciliar_aceptacion(p_id uuid, p_proveedor_id text, p_fecha_aceptacion timestamp with time zone) TO tincol_worker;


--
-- Name: FUNCTION worker_preparar(p_id uuid, p_bloqueo uuid); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.worker_preparar(p_id uuid, p_bloqueo uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION tincol.worker_preparar(p_id uuid, p_bloqueo uuid) TO tincol_worker;


--
-- Name: COLUMN notificacion.id; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT(id) ON TABLE tincol.notificacion TO tincol_api;


--
-- Name: COLUMN notificacion.usuario_id; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT(usuario_id) ON TABLE tincol.notificacion TO tincol_api;


--
-- Name: COLUMN notificacion.pedido_id; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT(pedido_id) ON TABLE tincol.notificacion TO tincol_api;


--
-- Name: COLUMN notificacion.tipo; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT(tipo) ON TABLE tincol.notificacion TO tincol_api;


--
-- Name: COLUMN notificacion.estado; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT(estado) ON TABLE tincol.notificacion TO tincol_api;


--
-- Name: COLUMN notificacion.intentos; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT(intentos) ON TABLE tincol.notificacion TO tincol_api;


--
-- Name: COLUMN notificacion.max_intentos; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT(max_intentos) ON TABLE tincol.notificacion TO tincol_api;


--
-- Name: COLUMN notificacion.intentos_ciclo; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT(intentos_ciclo) ON TABLE tincol.notificacion TO tincol_api;


--
-- Name: COLUMN notificacion.ultimo_error; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT(ultimo_error) ON TABLE tincol.notificacion TO tincol_api;


--
-- Name: COLUMN notificacion.fecha_creacion; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT(fecha_creacion) ON TABLE tincol.notificacion TO tincol_api;


--
-- Name: COLUMN notificacion.fecha_disponible; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT(fecha_disponible) ON TABLE tincol.notificacion TO tincol_api;


--
-- Name: COLUMN notificacion.fecha_expiracion; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT(fecha_expiracion) ON TABLE tincol.notificacion TO tincol_api;


--
-- Name: COLUMN notificacion.fecha_ultimo_intento; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT(fecha_ultimo_intento) ON TABLE tincol.notificacion TO tincol_api;


--
-- Name: COLUMN notificacion.fecha_envio; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT(fecha_envio) ON TABLE tincol.notificacion TO tincol_api;


--
-- Name: COLUMN notificacion.fecha_actualizacion; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT(fecha_actualizacion) ON TABLE tincol.notificacion TO tincol_api;


--
-- Name: COLUMN notificacion.reactivaciones; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT(reactivaciones) ON TABLE tincol.notificacion TO tincol_api;


--
-- Name: COLUMN notificacion.usuario_reactivador_id; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT(usuario_reactivador_id) ON TABLE tincol.notificacion TO tincol_api;


--
-- Name: COLUMN notificacion.fecha_reactivacion; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT(fecha_reactivacion) ON TABLE tincol.notificacion TO tincol_api;


--
-- Name: COLUMN notificacion.motivo_reactivacion; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT(motivo_reactivacion) ON TABLE tincol.notificacion TO tincol_api;


--
-- Name: FUNCTION worker_reclamar(p_limite integer, p_seguridad boolean); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.worker_reclamar(p_limite integer, p_seguridad boolean) FROM PUBLIC;
GRANT ALL ON FUNCTION tincol.worker_reclamar(p_limite integer, p_seguridad boolean) TO tincol_worker;


--
-- Name: FUNCTION worker_resultado(p_id uuid, p_bloqueo uuid, p_resultado text, p_error text, p_proveedor_id text, p_reintentar_despues timestamp with time zone); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.worker_resultado(p_id uuid, p_bloqueo uuid, p_resultado text, p_error text, p_proveedor_id text, p_reintentar_despues timestamp with time zone) FROM PUBLIC;
GRANT ALL ON FUNCTION tincol.worker_resultado(p_id uuid, p_bloqueo uuid, p_resultado text, p_error text, p_proveedor_id text, p_reintentar_despues timestamp with time zone) TO tincol_worker;


--
-- Name: FUNCTION worker_vencimientos(p_limite integer); Type: ACL; Schema: tincol; Owner: tincol_owner
--

REVOKE ALL ON FUNCTION tincol.worker_vencimientos(p_limite integer) FROM PUBLIC;
GRANT ALL ON FUNCTION tincol.worker_vencimientos(p_limite integer) TO tincol_worker;


--
-- Name: TABLE carrito; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT ON TABLE tincol.carrito TO tincol_api;


--
-- Name: TABLE categoria; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT ON TABLE tincol.categoria TO tincol_api;


--
-- Name: TABLE detalle_pedido; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT ON TABLE tincol.detalle_pedido TO tincol_api;


--
-- Name: TABLE direccion_envio; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT ON TABLE tincol.direccion_envio TO tincol_api;


--
-- Name: TABLE envio; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT ON TABLE tincol.envio TO tincol_api;


--
-- Name: TABLE historial_pedido; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT ON TABLE tincol.historial_pedido TO tincol_api;


--
-- Name: TABLE incidencia_envio; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT ON TABLE tincol.incidencia_envio TO tincol_api;


--
-- Name: TABLE incidencia_pago; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT ON TABLE tincol.incidencia_pago TO tincol_api;


--
-- Name: TABLE intento_entrega; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT ON TABLE tincol.intento_entrega TO tincol_api;


--
-- Name: TABLE intento_reembolso; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT ON TABLE tincol.intento_reembolso TO tincol_api;


--
-- Name: TABLE item_carrito; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT ON TABLE tincol.item_carrito TO tincol_api;


--
-- Name: TABLE metodo_pago; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT ON TABLE tincol.metodo_pago TO tincol_api;


--
-- Name: TABLE movimiento_inventario; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT ON TABLE tincol.movimiento_inventario TO tincol_api;


--
-- Name: TABLE pago; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT ON TABLE tincol.pago TO tincol_api;


--
-- Name: TABLE pedido; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT ON TABLE tincol.pedido TO tincol_api;


--
-- Name: TABLE producto; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT ON TABLE tincol.producto TO tincol_api;


--
-- Name: TABLE producto_imagen; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT ON TABLE tincol.producto_imagen TO tincol_api;


--
-- Name: TABLE recuperacion_mercancia; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT ON TABLE tincol.recuperacion_mercancia TO tincol_api;


--
-- Name: TABLE reembolso; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT ON TABLE tincol.reembolso TO tincol_api;


--
-- Name: TABLE solicitud_cancelacion; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT ON TABLE tincol.solicitud_cancelacion TO tincol_api;


--
-- Name: TABLE talla; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT ON TABLE tincol.talla TO tincol_api;


--
-- Name: TABLE variante; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT ON TABLE tincol.variante TO tincol_api;


--
-- Name: TABLE v_catalogo_variantes; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT ON TABLE tincol.v_catalogo_variantes TO tincol_api;
GRANT SELECT ON TABLE tincol.v_catalogo_variantes TO tincol_reportes;


--
-- Name: TABLE v_ingresos_verificados; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT ON TABLE tincol.v_ingresos_verificados TO tincol_api;


--
-- Name: COLUMN v_ingresos_verificados.origen; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT(origen) ON TABLE tincol.v_ingresos_verificados TO tincol_reportes;


--
-- Name: COLUMN v_ingresos_verificados.origen_id; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT(origen_id) ON TABLE tincol.v_ingresos_verificados TO tincol_reportes;


--
-- Name: COLUMN v_ingresos_verificados.pedido_id; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT(pedido_id) ON TABLE tincol.v_ingresos_verificados TO tincol_reportes;


--
-- Name: COLUMN v_ingresos_verificados.monto; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT(monto) ON TABLE tincol.v_ingresos_verificados TO tincol_reportes;


--
-- Name: COLUMN v_ingresos_verificados.fecha_verificacion; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT(fecha_verificacion) ON TABLE tincol.v_ingresos_verificados TO tincol_reportes;


--
-- Name: COLUMN v_ingresos_verificados.fecha_transaccion; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT(fecha_transaccion) ON TABLE tincol.v_ingresos_verificados TO tincol_reportes;


--
-- Name: TABLE v_pedidos_antiguos; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT ON TABLE tincol.v_pedidos_antiguos TO tincol_api;
GRANT SELECT ON TABLE tincol.v_pedidos_antiguos TO tincol_reportes;


--
-- Name: TABLE v_reembolsos; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT ON TABLE tincol.v_reembolsos TO tincol_api;
GRANT SELECT ON TABLE tincol.v_reembolsos TO tincol_reportes;


--
-- Name: TABLE v_reporte_movimientos; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT ON TABLE tincol.v_reporte_movimientos TO tincol_api;
GRANT SELECT ON TABLE tincol.v_reporte_movimientos TO tincol_reportes;


--
-- Name: TABLE v_reporte_pagos; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT ON TABLE tincol.v_reporte_pagos TO tincol_api;
GRANT SELECT ON TABLE tincol.v_reporte_pagos TO tincol_reportes;


--
-- Name: TABLE v_reporte_pedidos; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT ON TABLE tincol.v_reporte_pedidos TO tincol_api;
GRANT SELECT ON TABLE tincol.v_reporte_pedidos TO tincol_reportes;


--
-- Name: TABLE v_stock_bajo; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT ON TABLE tincol.v_stock_bajo TO tincol_api;
GRANT SELECT ON TABLE tincol.v_stock_bajo TO tincol_reportes;


--
-- Name: TABLE v_ventas_validas; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT ON TABLE tincol.v_ventas_validas TO tincol_api;
GRANT SELECT ON TABLE tincol.v_ventas_validas TO tincol_reportes;


--
-- Name: TABLE v_ventas_detalle; Type: ACL; Schema: tincol; Owner: tincol_owner
--

GRANT SELECT ON TABLE tincol.v_ventas_detalle TO tincol_api;
GRANT SELECT ON TABLE tincol.v_ventas_detalle TO tincol_reportes;


--
-- Name: DEFAULT PRIVILEGES FOR FUNCTIONS; Type: DEFAULT ACL; Schema: -; Owner: tincol_owner
--

ALTER DEFAULT PRIVILEGES FOR ROLE tincol_owner REVOKE ALL ON FUNCTIONS FROM PUBLIC;


--
-- PostgreSQL database dump complete
--

\unrestrict 0ojl0ZXa91FqT5oY3bRBIBN9WxgVsSWfsUCMIZpTe9W68PbsaDznTqo5BCVW5mu

