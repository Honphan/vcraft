import { IntersectionType, OmitType, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsDate,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto.js';
import { RfqStatus } from '../../../generated/prisma/enums.js';

/** Ví dụ: "Cần 5.000 bức tranh Gà mái in logo trường trong 1 tháng" */
export class CreateRfqDto {
  @IsString()
  @MinLength(5)
  @MaxLength(240)
  title: string;

  @IsOptional()
  @IsString()
  description?: string;

  /** Mẫu tranh tham chiếu (tùy chọn) */
  @IsOptional()
  @IsUUID()
  artworkId?: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  quantity: number;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  requiredDate?: Date;

  @IsOptional()
  @IsString()
  @MaxLength(400)
  deliveryAddress?: string;

  @IsOptional()
  @IsUrl({ require_tld: false })
  referenceImageUrl?: string;
}

/** Mọi thao tác đổi trạng thái đều gửi kèm version đang thấy (optimistic lock). */
export class VersionedDto {
  @IsInt()
  @Min(0)
  version: number;
}

export class UpdateRfqDto extends IntersectionType(
  PartialType(OmitType(CreateRfqDto, ['referenceImageUrl'] as const)),
  VersionedDto,
) {}

export class SendRfqDto extends VersionedDto {
  /** Chỉ tự chọn khi không truyền workshopIds. */
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique((id: unknown) =>
    typeof id === 'string' ? id.toLowerCase() : id,
  )
  @IsUUID('all', { each: true })
  workshopIds?: string[];
}

export class ChangeRfqStatusDto extends VersionedDto {
  @IsIn([RfqStatus.IN_PRODUCTION, RfqStatus.DELIVERED, RfqStatus.CANCELLED])
  status: RfqStatus;
}

export class ListRfqsQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsEnum(RfqStatus)
  status?: RfqStatus;
}
