import { PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsIn,
  IsLatitude,
  IsLongitude,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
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
  @IsOptional()
  @IsBoolean()
  visitingEnabled?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  visitingHours?: string;
}

export class UpdateWorkshopDto extends PartialType(CreateWorkshopDto) {}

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
}
