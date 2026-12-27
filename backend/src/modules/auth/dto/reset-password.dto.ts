import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { MaxBytes } from '../../../common/decorators/validation.decorator.js';

export class ResetPasswordDto {
  @ApiProperty({ description: 'Mã đặt lại mật khẩu nhận qua email' })
  @IsString()
  @MinLength(16)
  @MaxLength(256)
  token: string;

  @ApiProperty({ minLength: 8 })
  @IsString()
  @MinLength(8)
  @MaxBytes(72)
  newPassword: string;
}
