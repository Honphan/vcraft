import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import {
  IsVietnamesePhone,
  normalizePhone,
} from '../../../common/decorators/validation.decorator.js';
import { PaymentMethod } from '../../../generated/prisma/enums.js';

export class CreateOrderItemDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.toLowerCase() : value,
  )
  @IsUUID()
  artworkId: string;

  @IsInt()
  @Min(1)
  @Max(1000)
  quantity: number;
}

/** Chỉ chứa dữ liệu khách được phép nhập; danh tính, giá và trạng thái do server quyết định. */
export class CreateOrderDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  receiverName: string;

  @Transform(({ value }: { value: unknown }) => normalizePhone(value))
  @IsVietnamesePhone()
  receiverPhone: string;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(400)
  deliveryAddress: string;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() || null : value,
  )
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note: string | null = null;

  @IsEnum(PaymentMethod)
  paymentMethod: PaymentMethod;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @ArrayUnique(
    (item: CreateOrderItemDto | null | undefined) => item?.artworkId,
    {
      message: 'Mỗi tác phẩm chỉ được xuất hiện một lần trong đơn hàng',
    },
  )
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => CreateOrderItemDto)
  items: CreateOrderItemDto[];
}
