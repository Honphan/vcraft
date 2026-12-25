export function securityConfig(env: Record<string, unknown>) {
  const production = env.NODE_ENV === 'production';
  const raw = env.CORS_ORIGIN ?? (production ? '' : 'http://localhost:5173');
  const origins = String(raw)
    .split(',')
    .map((entry) => {
      const value = entry.trim();
      const url = URL.parse(value);
      if (
        !url ||
        !['http:', 'https:'].includes(url.protocol) ||
        value.includes('*') ||
        ![url.origin, url.origin + '/'].includes(value) ||
        (production &&
          url.protocol !== 'https:' &&
          !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))
      )
        throw new Error(
          'CORS_ORIGIN phải là danh sách origin hợp lệ, dùng HTTPS khi triển khai',
        );
      return url.origin;
    });
  const sameSite = env.COOKIE_SAME_SITE ?? 'lax';
  if (sameSite !== 'lax' && sameSite !== 'strict' && sameSite !== 'none')
    throw new Error('COOKIE_SAME_SITE phải là lax, strict hoặc none');
  const integer = (key: string, fallback: number, max: number, min = 1) => {
    const n = Number(env[key] ?? fallback);
    if (!Number.isInteger(n) || n < min || n > max)
      throw new Error(key + ' không hợp lệ');
    return n;
  };
  return {
    origins: [...new Set(origins)],
    proxyHops: integer('TRUST_PROXY_HOPS', 0, 10, 0),
    cookie: {
      httpOnly: true,
      secure: production || sameSite === 'none',
      sameSite,
      path: '/api/auth',
    } as const,
    refreshDays: integer('JWT_REFRESH_TTL_DAYS', 7, 400),
    uploadMb: integer('MAX_UPLOAD_MB', 10, 10),
    limits: {
      login: integer('RATE_LOGIN', 10, 1000),
      upload: integer('RATE_UPLOAD', 20, 1000),
      rfq: integer('RATE_RFQ', 10, 1000),
    },
  };
}
