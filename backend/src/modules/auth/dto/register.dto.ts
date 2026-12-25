import { IsEmail, IsIn, IsString, MaxLength, MinLength } from 'class-validator';
import { MaxBytes } from '../../../common/decorators/validation.decorator.js';
import { UserRole } from '../../../generated/prisma/enums.js';

/** Tự đăng ký: chỉ BUYER hoặc ARTISAN (ARTISAN chờ BQL duyệt). */
export class RegisterDto {
  @IsEmail()
  @MaxLength(255)
  email: string;

  @IsString()
  @MinLength(8)
  @MaxBytes(72)
  password: string;

  @IsString()
  @MinLength(2)
  @MaxLength(160)
  fullName: string;

  @IsIn([UserRole.BUYER, UserRole.ARTISAN])
  role: UserRole;
}
