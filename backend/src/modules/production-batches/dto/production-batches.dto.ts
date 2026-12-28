import { PartialType, PickType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDate,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import {
  IsOmittable,
  MAX_INT,
  MAX_QUANTITY,
} from '../../../common/decorators/validation.decorator.js';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto.js';
import { BatchStatus, StepKind } from '../../../generated/prisma/enums.js';

export class CreateBatchDto {
  @IsUUID()
  artworkId: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_QUANTITY)
  quantity: number;

  /** Để trống thì hệ thống tự sinh, ví dụ "DH-20261201-7F3A" */
  @IsOptional()
  @IsString()
  @MaxLength(50)
  @Matches(/^[A-Z0-9-]+$/, { message: 'batchCode chỉ gồm A-Z, 0-9 và dấu -' })
  batchCode?: string;

  @IsOmittable()
  @IsBoolean()
  publicVisible?: boolean;
}

export class ListBatchesQueryDto extends PickType(PaginationQueryDto, [
  'page',
  'limit',
] as const) {
  @IsOptional()
  @IsEnum(BatchStatus)
  status?: BatchStatus;

  @IsOptional()
  @IsUUID()
  artworkId?: string;
}

export class UpdateBatchDto {
  @IsOmittable()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_QUANTITY)
  quantity?: number;

  /** Chỉ đi tới: PLANNED, IN_PROGRESS, COMPLETED */
  @IsOmittable()
  @IsEnum(BatchStatus)
  status?: BatchStatus;

  @IsOmittable()
  @IsBoolean()
  publicVisible?: boolean;
}

/** Một mốc trong nhật ký sản xuất (khắc ván, quét điệp, in, phơi...). */
export class CreateStepDto {
  @IsEnum(StepKind)
  kind: StepKind;

  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title: string;

  @IsOptional()
  @IsString()
  description?: string;

  @Type(() => Date)
  @IsDate()
  occurredAt: Date;

  @IsOmittable()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(MAX_INT)
  sortOrder?: number;
}

export class UpdateStepDto extends PartialType(CreateStepDto, {
  skipNullProperties: false,
}) {}
