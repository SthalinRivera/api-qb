import { IsIn, IsOptional, IsString } from 'class-validator';
import { PaginationQueryDto } from './pagination-query.dto';

export class ListQueryDto extends PaginationQueryDto {
  @IsOptional() @IsIn(['true', 'false', 'todos']) estado?: string;
  @IsOptional() @IsString() buscar?: string;
}
