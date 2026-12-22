import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsOptional,
  IsString,
  Length,
  Matches,
} from 'class-validator';

function trim({ value }: { value: unknown }) {
  return typeof value === 'string' ? value.trim() : value;
}

export class RefundReasonDto {
  @Transform(trim)
  @IsString()
  @Length(1, 500)
  reason: string;
}

export class ConfirmRefundDto {
  @IsString()
  @Matches(/^(0|[1-9][0-9]{0,11})\.[0-9]{2}$/)
  refundedAmount: string;

  @Transform(trim)
  @IsString()
  @Length(1, 160)
  reference: string;

  @IsOptional()
  @IsBoolean()
  goodsReturned?: boolean;
}
