import { PartialType } from '@nestjs/swagger';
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
  MaxLength,
  Min,
} from 'class-validator';
import { BatchStatus, StepKind } from '../../../generated/prisma/enums.js';

export class CreateBatchDto {
  @IsUUID()
  artworkId: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  quantity: number;

  /** Để trống thì hệ thống tự sinh, ví dụ "DH-20261201-7F3A" */
  @IsOptional()
  @IsString()
  @MaxLength(50)
  @Matches(/^[A-Z0-9-]+$/, { message: 'batchCode chỉ gồm A-Z, 0-9 và dấu -' })
  batchCode?: string;

  @IsOptional()
  @IsBoolean()
  publicVisible?: boolean;
}

export class UpdateBatchDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  quantity?: number;

  @IsOptional()
  @IsEnum(BatchStatus)
  status?: BatchStatus;

  @IsOptional()
  @IsBoolean()
  publicVisible?: boolean;
}

/** Một mốc trong nhật ký sản xuất (khắc ván, quét điệp, in, phơi...). */
export class CreateStepDto {
  @IsEnum(StepKind)
  kind: StepKind;

  @IsString()
  @MaxLength(200)
  title: string;

  @IsOptional()
  @IsString()
  description?: string;

  @Type(() => Date)
  @IsDate()
  occurredAt: Date;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  sortOrder?: number;
}

export class UpdateStepDto extends PartialType(CreateStepDto) {}
