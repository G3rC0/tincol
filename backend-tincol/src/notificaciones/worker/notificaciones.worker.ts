import { obtenerClaveTokens } from '../../common/security/token-seguro';
import { Pool } from 'pg';
import { setTimeout as esperar } from 'node:timers/promises';

import { Correo, variableRequerida } from './correo';

import type {
  ResultadoEnvio,
  TareaNotificacion,
} from '../interfaces/tarea-notificacion.interface';

interface ResultadoPreparacion {
  preparada: boolean;
}

interface ResultadoRegistro {
  registrado: boolean;
}

interface ResultadoVencimientos {
  cantidad: number;
}

async function registrarResultado(
  pool: Pool,
  tarea: TareaNotificacion,
  resultado: ResultadoEnvio,
): Promise<void> {
  const consulta = await pool.query<ResultadoRegistro>(
    `
    SELECT tincol.worker_resultado(
      $1::uuid,
      $2::uuid,
      $3::text,
      $4::text,
      $5::text,
      NULL::timestamptz
    ) AS registrado
    `,
    [
      tarea.id,
      tarea.bloqueo_id,
      resultado.estado,
      resultado.error,
      resultado.proveedor_id,
    ],
  );

  if (!consulta.rows[0]?.registrado) {
    console.warn(`[WORKER] Bloqueo perdido: ${tarea.id}`);
  }
}

async function procesar(
  pool: Pool,
  correo: Correo,
  tarea: TareaNotificacion,
): Promise<void> {
  const preparacion = await pool.query<ResultadoPreparacion>(
    `
      SELECT tincol.worker_preparar(
        $1::uuid,
        $2::uuid
      ) AS preparada
      `,
    [tarea.id, tarea.bloqueo_id],
  );

  if (!preparacion.rows[0]?.preparada) {
    console.info(`[WORKER] Tarea no elegible: ${tarea.id}`);

    return;
  }

  const resultado = await correo.enviar(tarea);

  await registrarResultado(pool, tarea, resultado);

  console.info(`[WORKER] ${tarea.id}: ${resultado.estado}`);
}

async function iniciar(): Promise<void> {
  if (process.env.NOTIFICACIONES_WORKER_ENABLED !== 'true') {
    console.info('[WORKER] Deshabilitado');
    return;
  }

  const seguridadHabilitada =
    process.env.NOTIFICACIONES_SEGURIDAD_ENABLED === 'true';

  if (seguridadHabilitada) {
    obtenerClaveTokens();
    variableRequerida('FRONTEND_URL');
  }

  const soloSeguridad = process.env.NOTIFICACIONES_SOLO_SEGURIDAD === 'true';

  if (soloSeguridad && !seguridadHabilitada) {
    throw new Error('Modo de seguridad mal configurado');
  }

  let turnoSeguridad = false;

  const correo = new Correo();

  const pool = new Pool({
    connectionString: variableRequerida('DATABASE_WORKER_URL'),
    max: 2,
    connectionTimeoutMillis: 10000,
    idleTimeoutMillis: 30000,
    application_name: 'tincol-notificaciones-worker',
  });

  let detener = false;

  const solicitarDetencion = (): void => {
    detener = true;
  };

  process.once('SIGINT', solicitarDetencion);
  process.once('SIGTERM', solicitarDetencion);

  pool.on('error', () => {
    console.error('[WORKER] Error de conexion PostgreSQL');
  });

  try {
    await pool.query('SELECT 1');

    await correo.verificar();

    console.info('[WORKER] Iniciado correctamente');

    while (!detener) {
      try {
        const vencimientos = await pool.query<ResultadoVencimientos>(
          `
            SELECT tincol.worker_vencimientos(
              100
            ) AS cantidad
            `,
        );

        const cantidad = vencimientos.rows[0]?.cantidad ?? 0;

        if (cantidad > 0) {
          console.info(`[WORKER] Vencimientos procesados: ${cantidad}`);
        }

        if (detener) {
          break;
        }

        const seguridad =
          soloSeguridad || (seguridadHabilitada && turnoSeguridad);

        turnoSeguridad = !turnoSeguridad;

        const reclamar = async (procesarSeguridad: boolean) =>
          pool.query<TareaNotificacion>(
            `
            SELECT
              id,
              usuario_id,
              token_usuario_id,
              contenido_secreto_cifrado,
              tipo,
              destinatario,
              datos,
              bloqueo_id,
              clave_idempotencia,
              intentos_ciclo,
              fecha_expiracion
            FROM tincol.worker_reclamar(
              1,
              $1::boolean
            )
            `,
            [procesarSeguridad],
          );

        let consulta = await reclamar(seguridad);

        if (
          !soloSeguridad &&
          seguridadHabilitada &&
          consulta.rows.length === 0
        ) {
          consulta = await reclamar(!seguridad);
        }

        const tarea = consulta.rows[0];

        if (!tarea) {
          await esperar(5000);
          continue;
        }

        await procesar(pool, correo, tarea);
      } catch {
        console.error('[WORKER] Error durante el procesamiento');

        await esperar(10000);
      }
    }
  } finally {
    correo.cerrar();

    await pool.end();

    process.removeListener('SIGINT', solicitarDetencion);
    process.removeListener('SIGTERM', solicitarDetencion);

    console.info('[WORKER] Detenido');
  }
}

void iniciar().catch(() => {
  console.error('[WORKER] No se pudo iniciar');
  process.exitCode = 1;
});
