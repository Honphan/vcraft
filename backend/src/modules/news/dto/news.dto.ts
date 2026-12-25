import { PartialType } from '@nestjs/swagger';
import { IsOmittable } from '../../../common/decorators/validation.decorator.js';
import { IsBoolean, IsString, MaxLength, MinLength } from 'class-validator';

/** Tin cộng đồng: giá nguyên vật liệu, lịch cúp điện, chính sách hỗ trợ... */
export class CreateNewsDto {
  @IsString()
  @MinLength(5)
  @MaxLength(240)
  title: string;

  @IsString()
  body: string;

  @IsOmittable()
  @IsBoolean()
  isPublished?: boolean;
}

export class UpdateNewsDto extends PartialType(CreateNewsDto, {
  skipNullProperties: false,
}) {}
