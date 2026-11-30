import { IsOptional, IsIn, IsDateString } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';
import { ESTADOS_OPERACION } from '../estados-operacion';
export class QueryOperacionesCargaDto extends PaginationQueryDto {
  @IsOptional() @IsIn(ESTADOS_OPERACION) estado?: string;
  @IsOptional() @IsDateString() fecha?: string;
}
