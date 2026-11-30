import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';
import { IsOptional, IsString, IsDateString } from 'class-validator';

export class QueryIncidenciasDto extends PaginationQueryDto {
    @IsOptional()
    @IsString()
    estado?: string;

    @IsOptional()
    @IsDateString()
    fecha_desde?: string;

    @IsOptional()
    @IsDateString()
    fecha_hasta?: string;

    @IsOptional()
    @IsString()
    tipo_incidencia?: string;
}
