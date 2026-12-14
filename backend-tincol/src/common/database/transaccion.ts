import type { Pool, PoolClient } from 'pg';

import { procesarErrorPostgres } from './postgres-error';

export async function ejecutarTransaccion<T>(
  pool: Pool,
  operacion: (db: PoolClient) => Promise<T>,
): Promise<T> {
  const db = await pool.connect();

  try {
    await db.query('BEGIN ISOLATION LEVEL READ COMMITTED');

    const resultado = await operacion(db);

    await db.query('COMMIT');

    return resultado;
  } catch (error: unknown) {
    await db.query('ROLLBACK');

    procesarErrorPostgres(error);
  } finally {
    db.release();
  }
}
