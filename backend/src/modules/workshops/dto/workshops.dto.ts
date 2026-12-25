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
  MaxDate,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';
import {
  IsOmittable,
  trim,
} from '../../../common/decorators/validation.decorator.js';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto.js';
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
}

export class UpdateWorkshopDto extends PartialType(CreateWorkshopDto, {
  skipNullProperties: false,
}) {}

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
