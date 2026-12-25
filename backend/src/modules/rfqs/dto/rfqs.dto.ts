import { IntersectionType, PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsDate,
  IsEnum,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  MaxLength,
  Min,
  MinDate,
  MinLength,
  ValidateNested,
} from 'class-validator';
import {
  IsOmittable,
  MAX_INT,
  MAX_QUANTITY,
  trim,
} from '../../../common/decorators/validation.decorator.js';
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
  @Max(MAX_QUANTITY)
  quantity: number;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  @MinDate(() => new Date(), { message: 'Ngày cần hàng phải ở tương lai' })
  requiredDate?: Date;

  @IsOptional()
  @IsString()
  @MaxLength(400)
  deliveryAddress?: string;
}

/** Mọi thao tác đổi trạng thái đều gửi kèm version đang thấy (optimistic lock). */
export class VersionedDto {
  @IsInt()
  @Min(0)
  @Max(MAX_INT)
  version: number;
}

export class UpdateRfqDto extends IntersectionType(
  PartialType(CreateRfqDto, { skipNullProperties: false }),
  VersionedDto,
) {}

/** Tách giỏ hàng thành nhiều yêu cầu, tạo tất cả hoặc không tạo gì. */
export class CreateRfqsDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => CreateRfqDto)
  items: CreateRfqDto[];
}

export class SendRfqDto extends VersionedDto {
  /** Chỉ tự chọn khi không truyền workshopIds. */
  @IsOmittable()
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

  /** Lý do hủy. BQL bắt buộc ghi khi hủy yêu cầu đang sản xuất. */
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(1, 500)
  reason?: string;
}

/** BQL mời thêm xưởng vào một yêu cầu đang nhận báo giá. */
export class InviteWorkshopsDto extends VersionedDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @IsUUID('all', { each: true })
  workshopIds: string[];
}

export class ListRfqsQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsEnum(RfqStatus)
  status?: RfqStatus;
}
