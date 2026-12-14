import { ApiProperty } from '@nestjs/swagger';
import {
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class CategoriaDto {
  @ApiProperty({
    description: 'Nombre del registro',
    required: true,
    maxLength: 60,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  nombre!: string;

  @ApiProperty({
    description: 'Descripción del registro',
    required: false,
    nullable: true,
    type: String,
    maxLength: 255,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  descripcion?: string | null;

  @ApiProperty({
    description: 'Indica si el registro se encuentra activo',
    required: true,
  })
  @IsBoolean()
  activo!: boolean;
}
