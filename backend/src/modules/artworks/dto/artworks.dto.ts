import { PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto.js';
import { ArtworkStatus } from '../../../generated/prisma/enums.js';

/** Một mẫu tranh Đông Hồ (ví dụ: "Đám cưới chuột", "Lợn đàn"). */
export class CreateArtworkDto {
  @IsString()
  @MinLength(2)
  @MaxLength(240)
  title: string;

  /** Chủ đề: tranh chúc tụng, sinh hoạt, lịch sử, thờ... */
  @IsOptional()
  @IsString()
  @MaxLength(120)
  theme?: string;

  @IsOptional()
  @IsString()
  story?: string;

  /** Loại giấy, ví dụ "giấy dó quét điệp" */
  @IsOptional()
  @IsString()
  @MaxLength(120)
  paperType?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  technique?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  displayPrice?: number;

  @IsOptional()
  @IsEnum(ArtworkStatus)
  status?: ArtworkStatus;
}

export class UpdateArtworkDto extends PartialType(CreateArtworkDto) {}

export class ListArtworksQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsUUID()
  workshopId?: string;

  @IsOptional()
  @IsString()
  theme?: string;
}
