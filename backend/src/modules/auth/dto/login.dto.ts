import { IsEmail, IsOptional, IsString, MaxLength } from 'class-validator';

export class LoginDto {
  @IsEmail()
  email: string;

  @IsString()
  password: string;

  /** Tên thiết bị hiển thị trong danh sách phiên, ví dụ "Chrome trên Windows" */
  @IsOptional()
  @IsString()
  @MaxLength(160)
  deviceLabel?: string;
}
