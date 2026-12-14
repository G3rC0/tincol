import { BadRequestException } from '@nestjs/common';

import type { FiltroReporteDto } from '../dto/filtro-reporte.dto';
import type { Periodo } from '../interfaces/periodo.interface';

function fechaISO(fecha: Date): string {
  return fecha.toISOString().slice(0, 10);
}

function sumarDias(fecha: Date, dias: number): Date {
  const resultado = new Date(fecha);
  resultado.setUTCDate(resultado.getUTCDate() + dias);
  return resultado;
}

function interpretarFecha(valor: string): Date {
  const fecha = new Date(`${valor}T00:00:00.000Z`);

  if (
    Number.isNaN(fecha.getTime()) ||
    fechaISO(fecha) !== valor ||
    valor < '1900-01-01'
  ) {
    throw new BadRequestException('Fecha invalida');
  }

  return fecha;
}

export function obtenerPeriodo(filtro: FiltroReporteDto): Periodo {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/La_Paz',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());

  const anio = Number(partes.find((p) => p.type === 'year')?.value);
  const mes = Number(partes.find((p) => p.type === 'month')?.value);
  const dia = Number(partes.find((p) => p.type === 'day')?.value);

  const hoy = new Date(Date.UTC(anio, mes - 1, dia));

  const id = filtro.periodo ?? (filtro.desde || filtro.hasta ? 'rango' : 'mes');

  let desde = hoy;
  let hasta = hoy;
  let label: string;

  if (id !== 'rango' && (filtro.desde || filtro.hasta)) {
    throw new BadRequestException(
      'Las fechas personalizadas requieren el periodo rango',
    );
  }

  switch (id) {
    case 'hoy':
      label = 'Hoy';
      break;

    case 'semana':
      desde = sumarDias(hoy, -((hoy.getUTCDay() + 6) % 7));
      label = 'Esta semana';
      break;

    case '7d':
      desde = sumarDias(hoy, -6);
      label = 'Ultimos 7 dias';
      break;

    case '30d':
      desde = sumarDias(hoy, -29);
      label = 'Ultimos 30 dias';
      break;

    case 'mes':
      desde = new Date(Date.UTC(anio, mes - 1, 1));
      label = 'Este mes';
      break;

    case 'anio':
      desde = new Date(Date.UTC(anio, 0, 1));
      label = 'Este anio';
      break;

    case 'rango':
      if (!filtro.desde || !filtro.hasta) {
        throw new BadRequestException(
          'El rango requiere las fechas desde y hasta',
        );
      }

      desde = interpretarFecha(filtro.desde);
      hasta = interpretarFecha(filtro.hasta);
      label = 'Rango personalizado';
      break;

    default:
      throw new BadRequestException('Periodo invalido');
  }

  if (desde.getTime() > hasta.getTime()) {
    throw new BadRequestException(
      'La fecha inicial no puede superar la fecha final',
    );
  }

  if ((hasta.getTime() - desde.getTime()) / 86400000 > 365) {
    throw new BadRequestException('El periodo no puede superar los 366 dias');
  }

  return {
    id,
    label,
    desde: fechaISO(desde),
    hasta: fechaISO(hasta),
  };
}
