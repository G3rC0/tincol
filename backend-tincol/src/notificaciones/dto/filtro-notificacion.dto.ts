import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';

export class FiltroNotificacionDto {
  @ApiProperty({
    description: 'Estado',
    required: false,
    enum: [
      'pendiente',
      'procesando',
      'enviada',
      'fallida',
      'expirada',
      'cancelada',
    ],
  })
  @IsOptional()
  @IsIn([
    'pendiente',
    'procesando',
    'enviada',
    'fallida',
    'expirada',
    'cancelada',
  ])
  estado?: string;

  @ApiProperty({
    description: 'Tipo',
    required: false,
    enum: [
      'PEDIDO_CREADO',
      'PAGO_APROBADO',
      'PAGO_RECHAZADO',
      'PEDIDO_CANCELADO',
      'REEMBOLSO_COMPLETADO',
      'PEDIDO_ENVIADO',
      'PEDIDO_ENTREGADO',
      'RECUPERACION_PASSWORD',
      'CAMBIO_EMAIL',
      'VERIFICACION_EMAIL',
      'EMAIL_CAMBIADO_AVISO',
    ],
  })
  @IsOptional()
  @IsIn([
    'PEDIDO_CREADO',
    'PAGO_APROBADO',
    'PAGO_RECHAZADO',
    'PEDIDO_CANCELADO',
    'REEMBOLSO_COMPLETADO',
    'PEDIDO_ENVIADO',
    'PEDIDO_ENTREGADO',
    'RECUPERACION_PASSWORD',
    'CAMBIO_EMAIL',
    'VERIFICACION_EMAIL',
    'EMAIL_CAMBIADO_AVISO',
  ])
  tipo?: string;

  @ApiProperty({
    description: 'Identificador de pedido',
    required: false,
    minimum: 1,
    maximum: 2147483647,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  pedido_id?: number;

  @ApiProperty({
    description: 'Cantidad máxima de registros',
    required: false,
    minimum: 1,
    maximum: 200,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  limite?: number;

  @ApiProperty({
    description: 'Cantidad de registros que se omiten',
    required: false,
    minimum: 0,
    maximum: 10000000,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(10000000)
  offset?: number;
}
