import {
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

/** Xưởng chào giá cho một RFQ (mỗi xưởng tối đa một bid / RFQ). */
export class CreateBidDto {
  @IsNumber({ maxDecimalPlaces: 2 })
  @Max(999_999_999_999.99)
  @Min(0)
  unitPrice: number;

  /** Số lượng xưởng nhận làm (có thể ít hơn tổng RFQ) */
  @IsInt()
  @Max(2_147_483_647)
  @Min(1)
  offeredQuantity: number;

  /** Số ngày cần để hoàn thành */
  @IsInt()
  @Max(2_147_483_647)
  @Min(1)
  leadDays: number;

  @IsOptional()
  @IsString()
  message?: string;
}
