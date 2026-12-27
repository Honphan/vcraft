import { securityConfig } from './security.js';
/**
 * Gom biến môi trường thành object có kiểu, đọc qua ConfigService:
 *   config.get('jwt.accessSecret', { infer: true })
 */
export const configuration = () => {
  const security = securityConfig(process.env);
  const smtpPort = Number(process.env.SMTP_PORT || 587);
  const smtpUser = process.env.SMTP_USER?.trim() || '';
  const smtpSecureRaw = process.env.SMTP_SECURE?.trim().toLowerCase();
  const smtpSecure =
    smtpSecureRaw === 'true'
      ? true
      : smtpSecureRaw === 'false'
        ? false
        : smtpPort === 465;
  const resetTtlMinutes = Number(process.env.PASSWORD_RESET_TTL_MINUTES || 15);
  return {
    security,
    nodeEnv: process.env.NODE_ENV ?? 'development',
    port: Number(process.env.PORT ?? 3000),
    databaseUrl: process.env.DATABASE_URL!,
    jwt: {
      accessSecret: process.env.JWT_ACCESS_SECRET!,
      accessTtl: process.env.JWT_ACCESS_TTL ?? '15m',
      refreshSecret: process.env.JWT_REFRESH_SECRET!,
      refreshTtlDays: security.refreshDays,
    },
    upload: {
      dir: process.env.UPLOAD_DIR ?? 'uploads',
      privateDir: process.env.PRIVATE_UPLOAD_DIR?.trim() || 'private-uploads',
      maxMb: security.uploadMb,
      publicBaseUrl: process.env.PUBLIC_BASE_URL ?? 'http://localhost:3000',
    },
    storage: {
      driver:
        process.env.STORAGE_DRIVER?.trim() ||
        (process.env.CLOUDINARY_CLOUD_NAME &&
        process.env.CLOUDINARY_API_KEY &&
        process.env.CLOUDINARY_API_SECRET
          ? 'cloudinary'
          : 'local'),
      cloudinary: {
        cloudName: process.env.CLOUDINARY_CLOUD_NAME ?? '',
        apiKey: process.env.CLOUDINARY_API_KEY ?? '',
        apiSecret: process.env.CLOUDINARY_API_SECRET ?? '',
        folder: process.env.CLOUDINARY_FOLDER ?? 'vcraft',
      },
    },
    mail: {
      host: process.env.SMTP_HOST?.trim() || '',
      port: smtpPort,
      secure: smtpSecure,
      user: smtpUser,
      pass:
        (process.env.SMTP_HOST?.trim().toLowerCase() === 'smtp.gmail.com'
          ? (process.env.SMTP_PASS ?? '').replace(/\s+/g, '')
          : process.env.SMTP_PASS) ?? '',
      from:
        process.env.MAIL_FROM?.trim() ||
        (smtpUser
          ? `vCraft Đông Hồ <${smtpUser}>`
          : 'vCraft Đông Hồ <no-reply@vcraft.vn>'),
      resetTtlMinutes,
      allowDevPreview:
        (process.env.NODE_ENV === 'development' ||
          process.env.NODE_ENV === 'test') &&
        process.env.PASSWORD_RESET_PREVIEW === 'true',
    },
    frontendUrl: process.env.FRONTEND_URL ?? 'http://localhost:5173',
  };
};

export type AppConfig = ReturnType<typeof configuration>;
