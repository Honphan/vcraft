import { IsString, MaxLength, MinLength } from 'class-validator';
import { MaxBytes } from '../../../common/decorators/validation.decorator.js';

export class ChangePasswordDto {
  @IsString()
  @MaxLength(1000)
  currentPassword: string;

  @IsString()
  @MinLength(8)
  @MaxBytes(72)
  newPassword: string;
}
