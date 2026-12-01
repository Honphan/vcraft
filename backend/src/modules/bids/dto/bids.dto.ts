import { Type } from 'class-transformer';
import { IsInt, IsNumber, IsOptional, IsString, Min } from 'class-validator';

/** Xưởng chào giá cho một RFQ (mỗi xưởng tối đa một bid / RFQ). */
export class CreateBidDto {
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  unitPrice: number;

  /** Số lượng xưởng nhận làm (có thể ít hơn tổng RFQ) */
  @Type(() => Number)
  @IsInt()
  @Min(1)
  offeredQuantity: number;

  /** Số ngày cần để hoàn thành */
  @Type(() => Number)
  @IsInt()
  @Min(1)
  leadDays: number;

  @IsOptional()
  @IsString()
  message?: string;
}
