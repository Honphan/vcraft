import { PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  NotEquals,
} from 'class-validator';
import { IsOmittable } from '../../../common/decorators/validation.decorator.js';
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
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && value.trim() !== '' ? Number(value) : value,
  )
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(999999999999.99)
  displayPrice?: number | null;

  /** Bật bán trực tiếp; tồn kho được điều chỉnh bằng endpoint inventory riêng. */
  @IsOmittable()
  @IsBoolean()
  saleEnabled?: boolean;

  @IsOmittable()
  @IsEnum(ArtworkStatus)
  status?: ArtworkStatus;
}

export class ListMyArtworksQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsEnum(ArtworkStatus)
  status?: ArtworkStatus;
}

export class UpdateArtworkDto extends PartialType(CreateArtworkDto, {
  skipNullProperties: false,
}) {}

export class AdjustArtworkInventoryDto {
  /** Số lượng nhập thêm (>0) hoặc xuất bớt (<0), không nhận tồn tuyệt đối. */
  @IsInt()
  @Min(-2147483647)
  @Max(2147483647)
  @NotEquals(0)
  delta: number;
}

export class ListArtworksQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsUUID()
  workshopId?: string;

  @IsOptional()
  @IsString()
  theme?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) => {
    if (Array.isArray(value)) {
      return value
        .flatMap((entry) => String(entry).split(','))
        .map((s) => s.trim())
        .filter(Boolean);
    }
    if (typeof value === 'string') {
      return value
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    }
    return undefined;
  })
  @IsArray()
  @ArrayMaxSize(50)
  @IsUUID('all', { each: true })
  ids?: string[];
}
