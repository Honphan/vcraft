import { Transform } from 'class-transformer';
import { IsString, Length, Matches, ValidateIf } from 'class-validator';

export class ConfirmPaymentDto {
  @IsString()
  @Matches(/^(0|[1-9][0-9]{0,11})\.[0-9]{2}$/)
  receivedAmount: string;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsString()
  @Length(1, 160)
  reference?: string;
}
