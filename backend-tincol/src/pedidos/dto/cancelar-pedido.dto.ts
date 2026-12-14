import { ApiProperty } from '@nestjs/swagger';
import { ApiSchema } from '@nestjs/swagger';
import { IsString, Matches } from 'class-validator';

@ApiSchema({ name: 'CancelarPedidoAdministrativoDto' })
export class CancelarPedidoDto {
  @ApiProperty({ description: 'Motivo de la operación', required: true })
  @IsString()
  @Matches(/\S/)
  motivo!: string;
}
