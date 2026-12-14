import type { PoolClient } from 'pg';

import type { IdentidadBancariaDto } from '../dto/identidad-bancaria.dto';

interface IdentidadRow {
  clave: string;
}

export async function generarIdentidadBancaria(
  db: PoolClient,
  datos: IdentidadBancariaDto,
): Promise<string> {
  const resultado = await db.query<IdentidadRow>(
    `
    SELECT tincol.identidad_bancaria(
      $1::text,
      $2::text,
      $3::text,
      $4::text
    ) AS clave
    `,
    [
      datos.banco_codigo,
      datos.cuenta_ref,
      datos.ambito_operacion,
      datos.numero_operacion,
    ],
  );

  return resultado.rows[0].clave;
}
