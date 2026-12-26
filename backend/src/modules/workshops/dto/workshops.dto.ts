import { PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsDate,
  IsEnum,
  IsIn,
  IsLatitude,
  IsLongitude,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxDate,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';
import {
  IsOmittable,
  IsVietnamesePhone,
  normalizePhone,
  trim,
} from '../../../common/decorators/validation.decorator.js';
import { foldVietnamese } from '../../../common/utils/search.js';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto.js';
import { BANK_BINS } from '../banks.js';
import { WorkshopApproval } from '../../../generated/prisma/enums.js';

export class CreateWorkshopDto {
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  name: string;

  /** Lịch sử gia đình, câu chuyện làm nghề */
  @IsOptional()
  @IsString()
  story?: string;

  @IsOptional()
  @IsString()
  @MaxLength(400)
  address?: string;

  @IsOptional()
  @Type(() => Number)
  @IsLatitude()
  latitude?: number;

  @IsOptional()
  @Type(() => Number)
  @IsLongitude()
  longitude?: number;

  /** Xưởng có mở cửa đón khách tham quan/trải nghiệm không */
  @IsOmittable()
  @IsBoolean()
  visitingEnabled?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  visitingHours?: string;

  /** Chỉ khách có đơn hoặc đã chốt báo giá với xưởng mới thấy */
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => normalizePhone(value))
  @IsVietnamesePhone()
  contactPhone?: string;
}

export class UpdateWorkshopDto extends PartialType(CreateWorkshopDto, {
  skipNullProperties: false,
}) {}

/** "Nguyễn Văn Đức" -> "NGUYEN VAN DUC", đúng cách ngân hàng ghi tên. */
const accountName = ({ value }: { value: unknown }) =>
  typeof value === 'string'
    ? foldVietnamese(value).toUpperCase().replace(/\s+/g, ' ')
    : value;

export class BankAccountDto {
  /** Mã NAPAS của ngân hàng, lấy từ GET /workshops/banks */
  @IsIn(BANK_BINS, { message: 'Chọn ngân hàng trong danh sách' })
  bankBin: string;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string'
      ? value.replace(/[\s.-]/g, '').toUpperCase()
      : value,
  )
  @Matches(/^[0-9A-Z]{6,19}$/, {
    message: 'Số tài khoản gồm 6 đến 19 chữ số hoặc chữ cái',
  })
  accountNumber: string;

  @Transform(accountName)
  @Matches(/^[A-Z0-9][A-Z0-9 .,&'()/-]{1,99}$/, {
    message: 'Tên chủ tài khoản từ 2 đến 100 ký tự, chỉ gồm chữ và số',
  })
  accountHolder: string;
}

/** Chứng nhận chất lượng, ví dụ "Nghệ nhân ưu tú" hoặc "OCOP 4 sao". */
export class CreateCertificateDto {
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  name: string;

  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  issuer: string;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  @MaxDate(() => new Date(), { message: 'Ngày cấp không được ở tương lai' })
  issuedOn?: Date;
}

export class VerifyCertificateDto {
  @IsBoolean()
  verified: boolean;
}

export class ListWorkshopsQueryDto extends PaginationQueryDto {
  /** Chỉ lấy xưởng đang mở cửa đón khách */
  @IsOptional()
  @IsIn(['true', 'false'])
  visiting?: 'true' | 'false';
}

export class AdminListWorkshopsQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsEnum(WorkshopApproval)
  approvalStatus?: WorkshopApproval;
}

export class ReviewWorkshopDto {
  @IsIn([WorkshopApproval.APPROVED, WorkshopApproval.REJECTED])
  approvalStatus: WorkshopApproval;

  /** Lý do từ chối, hiển thị cho chủ xưởng */
  @ValidateIf(
    (dto: ReviewWorkshopDto) =>
      dto.approvalStatus === WorkshopApproval.REJECTED ||
      dto.note !== undefined,
  )
  @Transform(trim)
  @IsString()
  @Length(1, 500, { message: 'Cần ghi lý do từ chối, tối đa 500 ký tự' })
  note?: string;
}
