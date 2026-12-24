import { ApiPropertyOptional, PickType } from '@nestjs/swagger';
import { IsEnum, IsInt, IsOptional, Max, Min } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto.js';
import { OrderStatus } from '../../../generated/prisma/enums.js';

export class ListOrdersQueryDto extends PickType(PaginationQueryDto, [
  'page',
  'limit',
] as const) {
  @IsInt()
  @Min(1)
  @Max(Number.MAX_SAFE_INTEGER)
  override page = 1;

  @ApiPropertyOptional({ enum: OrderStatus })
  @IsOptional()
  @IsEnum(OrderStatus)
  status?: OrderStatus;
}
