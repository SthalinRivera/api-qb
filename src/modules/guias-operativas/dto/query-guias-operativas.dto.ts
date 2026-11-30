import { IsOptional, IsInt, IsString, IsDateString, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';

export class QueryGuiasOperativasDto extends PaginationQueryDto {
    @IsOptional()
    @IsString()
    estado?: string;

    @IsOptional()
    @IsDateString()
    fecha_emision?: string;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    id_repartidor?: number;

}
