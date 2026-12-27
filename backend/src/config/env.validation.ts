import { isPublicDeployment, securityConfig } from './security.js';
import { plainToInstance } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  Max,
  Min,
  MinLength,
  validateSync,
} from 'class-validator';

class EnvironmentVariables {
  @IsOptional()
  @IsIn(['development', 'production', 'test'])
  NODE_ENV?: string;

  @IsOptional()
  @IsInt()
  PORT?: number;

  @IsString()
  DATABASE_URL: string;

  @IsString()
  @MinLength(32)
  JWT_ACCESS_SECRET: string;

  @IsString()
  @MinLength(32)
  JWT_REFRESH_SECRET: string;

  @IsOptional()
  @IsString()
  JWT_ACCESS_TTL?: string;

  @IsOptional()
  @IsInt()
  JWT_REFRESH_TTL_DAYS?: number;

  @IsOptional()
  @IsUrl({ require_tld: false })
  PUBLIC_BASE_URL?: string;

  @IsOptional()
  @IsUrl({ require_tld: false })
  FRONTEND_URL?: string;

  @IsOptional()
  @IsIn(['local', 'cloudinary'])
  STORAGE_DRIVER?: 'local' | 'cloudinary';

  @IsOptional()
  @IsString()
  CLOUDINARY_CLOUD_NAME?: string;

  @IsOptional()
  @IsString()
  CLOUDINARY_API_KEY?: string;

  @IsOptional()
  @IsString()
  CLOUDINARY_API_SECRET?: string;

  @IsOptional()
  @IsString()
  CLOUDINARY_FOLDER?: string;

  @IsOptional()
  @IsString()
  SMTP_HOST?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(65535)
  SMTP_PORT?: number;

  @IsOptional()
  @IsIn(['true', 'false'])
  SMTP_SECURE?: string;

  @IsOptional()
  @IsString()
  SMTP_USER?: string;

  @IsOptional()
  @IsString()
  SMTP_PASS?: string;

  @IsOptional()
  @IsString()
  MAIL_FROM?: string;

  @IsOptional()
  @IsInt()
  @Min(5)
  @Max(120)
  PASSWORD_RESET_TTL_MINUTES?: number;
}

/** Dừng app ngay khi khởi động nếu .env thiếu hoặc sai. */
export function validateEnv(config: Record<string, unknown>) {
  const emptyAsUndefined = (v: unknown) => (v === '' ? undefined : v);
  const validated = plainToInstance(
    EnvironmentVariables,
    {
      ...config,
      STORAGE_DRIVER: emptyAsUndefined(config.STORAGE_DRIVER),
      SMTP_PORT: emptyAsUndefined(config.SMTP_PORT),
      SMTP_SECURE: emptyAsUndefined(config.SMTP_SECURE),
      PASSWORD_RESET_TTL_MINUTES: emptyAsUndefined(
        config.PASSWORD_RESET_TTL_MINUTES,
      ),
    },
    {
      enableImplicitConversion: true,
    },
  );
  const errors = validateSync(validated, { skipMissingProperties: false });
  if (errors.length > 0) {
    const details = errors
      .map(
        (e) =>
          `${e.property}: ${Object.values(e.constraints ?? {}).join(', ')}`,
      )
      .join('\n  ');
    throw new Error(`Biến môi trường không hợp lệ:\n  ${details}`);
  }
  if (config.NODE_ENV === 'production' && !validated.SMTP_HOST?.trim())
    throw new Error('Production cần cấu hình SMTP_HOST để khôi phục mật khẩu');
  if (isPublicDeployment(config)) {
    const secrets = [validated.JWT_ACCESS_SECRET, validated.JWT_REFRESH_SECRET];
    if (secrets.some((s) => /change-me/i.test(s)) || secrets[0] === secrets[1])
      throw new Error(
        'Triển khai thật cần đặt JWT_ACCESS_SECRET và JWT_REFRESH_SECRET riêng, khác nhau và khác giá trị mẫu',
      );
  }
  if (validated.STORAGE_DRIVER === 'cloudinary') {
    const missing = [
      !validated.CLOUDINARY_CLOUD_NAME?.trim() && 'CLOUDINARY_CLOUD_NAME',
      !validated.CLOUDINARY_API_KEY?.trim() && 'CLOUDINARY_API_KEY',
      !validated.CLOUDINARY_API_SECRET?.trim() && 'CLOUDINARY_API_SECRET',
    ].filter(Boolean);
    if (missing.length > 0) {
      throw new Error(
        `STORAGE_DRIVER=cloudinary nhưng thiếu biến môi trường: ${missing.join(', ')}`,
      );
    }
  }
  securityConfig(config);
  return config;
}
