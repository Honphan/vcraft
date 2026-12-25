import {
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { MaxBytes } from '../../../common/decorators/validation.decorator.js';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto.js';
import { UserRole, UserStatus } from '../../../generated/prisma/enums.js';

export class ListUsersQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsEnum(UserRole)
  role?: UserRole;

  @IsOptional()
  @IsEnum(UserStatus)
  status?: UserStatus;
}

/** Admin cấp tài khoản cho hộ gia đình (đăng nhập lần đầu phải đổi mật khẩu). */
export class CreateUserDto {
  @IsEmail()
  @MaxLength(255)
  email: string;

  @IsString()
  @MinLength(2)
  @MaxLength(160)
  fullName: string;

  @IsEnum(UserRole)
  role: UserRole;

  @IsString()
  @MinLength(8)
  @MaxBytes(72)
  temporaryPassword: string;
}

export class UpdateUserStatusDto {
  @IsEnum(UserStatus)
  status: UserStatus;
}
