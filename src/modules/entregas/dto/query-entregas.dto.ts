import {
  IsOptional,
  IsInt,
  IsString,
  IsDateString,
} from 'class-validator';
import { Type } from 'class-transformer';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';

export class QueryEntregasDto extends PaginationQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  id_operacion?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  id_calidad?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  id_guia?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  id_item_reparto?: number;

  @IsOptional()
  @IsDateString()
  fecha_entrega?: string;

  @IsOptional()
  @IsDateString()
  fecha_carga?: string;

  @IsOptional()
  @IsString()
  estado_entrega?: string;

}
