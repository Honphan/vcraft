import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  Length,
  Matches,
} from 'class-validator';
import { trim } from '../../../common/decorators/validation.decorator.js';
import { foldVietnamese } from '../../../common/utils/search.js';
import { BANK_BINS } from '../../workshops/banks.js';

/** "Nguyễn Văn Đức" -> "NGUYEN VAN DUC", đúng cách ngân hàng ghi tên. */
const accountName = ({ value }: { value: unknown }) =>
  typeof value === 'string'
    ? foldVietnamese(value).toUpperCase().replace(/\s+/g, ' ')
    : value;

/** Chuẩn hoá ghi chú tuỳ chọn (trống hoặc chỉ khoảng trắng -> undefined). */
const optionalNote = ({ value }: { value: unknown }) => {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed.length ? trimmed : undefined;
};

/** Multipart gửi boolean dạng chuỗi "true"/"false"; JSON gửi boolean nguyên bản. */
const multipartBoolean = ({ value }: { value: unknown }) => {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value === 'boolean') return value;
  if (value === 'true') return true;
  if (value === 'false') return false;
  return value;
};

export class RequestRefundDto {
  @Transform(trim)
  @IsString()
  @Length(1, 500, { message: 'Vui lòng nhập lý do hoàn tiền (tối đa 500 ký tự)' })
  reason: string;

  /** Mã NAPAS của ngân hàng nhận hoàn tiền, lấy từ GET /workshops/banks */
  @IsIn(BANK_BINS, { message: 'Chọn ngân hàng nhận tiền trong danh sách' })
  bankBin: string;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string'
      ? value.replace(/[\s.-]/g, '').toUpperCase()
      : value,
  )
  @Matches(/^[0-9A-Z]{6,19}$/, {
    message: 'Số tài khoản gồm 6 đến 19 chữ số hoặc chữ cái',
  })
  bankAccountNumber: string;

  @Transform(accountName)
  @Matches(/^[A-Z0-9][A-Z0-9 .,&'()/-]{1,99}$/, {
    message: 'Tên chủ tài khoản từ 2 đến 100 ký tự, chỉ gồm chữ và số',
  })
  bankAccountHolder: string;
}

export class ForwardRefundDto {
  @IsOptional()
  @Transform(optionalNote)
  @IsString()
  @Length(1, 500)
  note?: string;
}

export class SubmitWorkshopRefundDto {
  @Transform(trim)
  @IsString()
  @Length(1, 160, { message: 'Cần nhập mã giao dịch hoàn tiền (tối đa 160 ký tự)' })
  reference: string;

  @IsOptional()
  @Transform(optionalNote)
  @IsString()
  @Length(1, 500)
  note?: string;

  @IsOptional()
  @Transform(multipartBoolean)
  @IsBoolean()
  goodsReturned?: boolean;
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

  /** Mặc định giữ mã giao dịch xưởng đã gửi; BQL có thể xác nhận lại nếu cần. */
  @IsOptional()
  @Transform(optionalNote)
  @IsString()
  @Length(1, 160)
  reference?: string;

  @IsOptional()
  @IsBoolean()
  goodsReturned?: boolean;
}
