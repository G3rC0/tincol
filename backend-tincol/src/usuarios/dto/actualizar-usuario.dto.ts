import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsIn } from 'class-validator';
import type { RolUsuario } from '../../auth/interfaces/auth-user.interface';

export class ActualizarUsuarioDto {
  @ApiProperty({
    description: 'Rol',
    required: true,
    enum: ['admin', 'vendedor', 'cliente'],
  })
  @IsIn(['admin', 'vendedor', 'cliente'])
  rol!: RolUsuario;

  @ApiProperty({
    description: 'Indica si el registro se encuentra activo',
    required: true,
  })
  @IsBoolean()
  activo!: boolean;
}
