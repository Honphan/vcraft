import { securityConfig } from './security.js';
const prod = {
  NODE_ENV: 'production',
  CORS_ORIGIN: 'https://a.example.org, https://b.example.org/',
};
it('validates explicit production origins and cookie flags', () => {
  const cfg = securityConfig(prod);
  expect(cfg.origins).toEqual([
    'https://a.example.org',
    'https://b.example.org',
  ]);
  expect(cfg.cookie).toEqual({
    secure: true,
    httpOnly: true,
    sameSite: 'lax',
    path: '/api/auth',
  });
  expect(securityConfig({ COOKIE_SAME_SITE: 'none' }).cookie.secure).toBe(true);
  expect(
    securityConfig({ ...prod, COOKIE_SAME_SITE: 'strict' }).cookie.secure,
  ).toBe(true);
});
it.each([
  undefined,
  '',
  '*',
  'https://*.example.org',
  'http://shop.example.org',
  'https://a.example.org/path',
  'null',
])('rejects unsafe CORS value %s', (origin) => {
  expect(() => securityConfig({ ...prod, CORS_ORIGIN: origin })).toThrow(
    'CORS_ORIGIN',
  );
});
it.each([
  { RATE_LOGIN: '0' },
  { TRUST_PROXY_HOPS: '-1' },
  { MAX_UPLOAD_MB: 'abc' },
  { COOKIE_SAME_SITE: 'wrong' },
])('refuses invalid settings %j', (env) => {
  expect(() => securityConfig(env)).toThrow();
});
