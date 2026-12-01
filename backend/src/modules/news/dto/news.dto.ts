import { PartialType } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

/** Tin cộng đồng: giá nguyên vật liệu, lịch cúp điện, chính sách hỗ trợ... */
export class CreateNewsDto {
  @IsString()
  @MinLength(5)
  @MaxLength(240)
  title: string;

  @IsString()
  body: string;

  @IsOptional()
  @IsBoolean()
  isPublished?: boolean;
}

export class UpdateNewsDto extends PartialType(CreateNewsDto) {}
