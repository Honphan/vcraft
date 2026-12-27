import 'reflect-metadata';
import { validateEnv } from './env.validation.js';

describe('validateEnv khi triển khai thật', () => {
  const sample = {
    NODE_ENV: 'production',
    SMTP_HOST: 'smtp.example.com',
    DATABASE_URL: 'postgresql://localhost/test',
    JWT_ACCESS_SECRET: 'dev-access-secret-change-me-when-deploying',
    JWT_REFRESH_SECRET: 'dev-refresh-secret-change-me-when-deploying',
  };
  const own = {
    JWT_ACCESS_SECRET: 'a'.repeat(40),
    JWT_REFRESH_SECRET: 'b'.repeat(40),
  };

  it('yêu cầu SMTP khi production dùng localhost', () => {
    expect(() =>
      validateEnv({
        ...sample,
        SMTP_HOST: '',
        CORS_ORIGIN: 'http://localhost:8080',
      }),
    ).toThrow('SMTP_HOST');
  });

  it('cho chạy thử trên localhost với secret mẫu', () => {
    expect(() =>
      validateEnv({ ...sample, CORS_ORIGIN: 'http://localhost:8080' }),
    ).not.toThrow();
  });

  it('từ chối secret mẫu hoặc hai secret giống nhau trên tên miền thật', () => {
    const env = { ...sample, CORS_ORIGIN: 'https://vcraft.example.com' };
    expect(() => validateEnv(env)).toThrow('JWT_ACCESS_SECRET');
    expect(() =>
      validateEnv({
        ...env,
        ...own,
        JWT_REFRESH_SECRET: own.JWT_ACCESS_SECRET,
      }),
    ).toThrow('JWT_ACCESS_SECRET');
    expect(() => validateEnv({ ...env, ...own })).not.toThrow();
  });
});
