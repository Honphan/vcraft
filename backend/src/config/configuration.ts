/**
 * Gom biến môi trường thành object có kiểu, đọc qua ConfigService:
 *   config.get('jwt.accessSecret', { infer: true })
 */
export const configuration = () => ({
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: Number(process.env.PORT ?? 3000),
  databaseUrl: process.env.DATABASE_URL!,
  corsOrigins: (process.env.CORS_ORIGIN ?? 'http://localhost:5173')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),
  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET!,
    accessTtl: process.env.JWT_ACCESS_TTL ?? '15m',
    refreshSecret: process.env.JWT_REFRESH_SECRET!,
    refreshTtlDays: Number(process.env.JWT_REFRESH_TTL_DAYS ?? 7),
  },
  bank: {
    name: process.env.BANK_NAME?.trim(),
    accountNumber: process.env.BANK_ACCOUNT_NUMBER?.trim(),
    accountHolder: process.env.BANK_ACCOUNT_HOLDER?.trim(),
  },
  upload: {
    dir: process.env.UPLOAD_DIR ?? 'uploads',
    maxMb: Math.min(10, Math.max(1, Number(process.env.MAX_UPLOAD_MB) || 10)),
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
  frontendUrl: process.env.FRONTEND_URL ?? 'http://localhost:5173',
});

export type AppConfig = ReturnType<typeof configuration>;
