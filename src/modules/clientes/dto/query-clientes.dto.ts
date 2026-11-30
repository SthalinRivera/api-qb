import { Matches } from 'class-validator';
import { IsOptional, IsString, IsInt, Min, Max, IsIn } from 'class-validator';
import { Type } from 'class-transformer';

export class QueryClientesDto {
    @IsOptional() @Matches(/^\d{6}$/) id_ubigeo?: string;
    @IsOptional()
    @IsInt()
    @Min(1)
    @Type(() => Number)
    page?: number = 1;

    @IsOptional()
    @IsInt()
    @Min(1)
    @Type(() => Number)
    @Max(100)
    limit?: number = 10;

    @IsOptional()
    @IsString()
    buscar?: string;

    @IsOptional()
    @IsIn(['true', 'false', 'todos'])
    estado?: string = 'todos';
    @IsOptional()
    @IsIn(['emisor', 'receptor', 'ambos', 'todos'])
    tipo_relacion?: string = 'todos';
}