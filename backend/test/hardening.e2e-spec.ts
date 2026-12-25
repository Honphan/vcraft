import { randomUUID } from 'node:crypto';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { securityConfig } from '../src/config/security.js';
import {
  AuthService,
  ROTATION_GRACE_MS,
} from '../src/modules/auth/auth.service.js';
import { useApi } from './e2e-context.js';

const origin = 'https://shop.example.com';
const c = useApi({
  CORS_ORIGIN: origin,
  TRUST_PROXY_HOPS: '1',
  RATE_LOGIN: '3',
  RATE_UPLOAD: '2',
  RATE_RFQ: '2',
});
const session = (route: string, cookie: string) =>
  c
    .api()
    .post('/api/auth/' + route)
    .set('Origin', origin)
    .set('X-Vcraft-Session', '1')
    .set('Cookie', cookie)
    .send({});

it('allows only configured origins and rejects foreign state changes', async () => {
  const preflight = (site: string) =>
    c
      .api()
      .options('/api/auth/refresh')
      .set('Origin', site)
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'X-Vcraft-Session');
  await preflight(origin)
    .expect(204)
    .expect('Access-Control-Allow-Origin', origin)
    .expect('Access-Control-Allow-Credentials', 'true');
  const denied = await preflight('https://foreign.example.com');
  expect(denied.headers).not.toHaveProperty('access-control-allow-origin');
  await c
    .api()
    .post('/api/auth/logout')
    .set('Origin', 'null')
    .set('X-Vcraft-Session', '1')
    .expect(403);
});

it('sets a production cookie, keeps the previous cookie for a short grace period, and revokes on logout', async () => {
  const config = c.app.get(ConfigService);
  const original = config.get('security.cookie');
  config.set(
    'security.cookie',
    securityConfig({ NODE_ENV: 'production', CORS_ORIGIN: origin }).cookie,
  );
  try {
    const credentials = {
      email: randomUUID() + '@example.org',
      password: randomUUID(),
    };
    await c
      .api()
      .post('/api/auth/register')
      .send({ ...credentials, fullName: 'Người mua', role: 'BUYER' })
      .expect(201);
    const login = await c
      .api()
      .post('/api/auth/login')
      .set('Origin', origin)
      .send(credentials)
      .expect(200)
      .expect('Cache-Control', 'no-store');
    expect(login.body).not.toHaveProperty('refreshToken');
    expect(login.body.accessToken).toBeTruthy();
    const header = login.headers['set-cookie'][0];
    for (const attr of [
      'HttpOnly',
      'Secure',
      'SameSite=Lax',
      'Path=/api/auth',
      'Max-Age=604800',
    ])
      expect(header).toContain(attr);
    const old = header.split(';')[0];
    await c
      .api()
      .post('/api/auth/refresh')
      .set('Cookie', old)
      .send({})
      .expect(403);
    await c
      .api()
      .post('/api/auth/refresh')
      .set('X-Vcraft-Session', '1')
      .send({ refreshToken: old.split('=')[1] })
      .expect(401);
    const { id: userId } = await c.db.user.findUniqueOrThrow({
      where: { email: credentials.email },
    });
    const [first] = await c.db.authSession.findMany({ where: { userId } });
    const cookieOf = (r: { headers: Record<string, string> }) =>
      r.headers['set-cookie'][0].split(';')[0];

    // Hai lần tải lại chồng nhau, trình duyệt chưa kịp nhận cookie mới
    const results = await Promise.all([
      session('refresh', old),
      session('refresh', old),
    ]);
    expect(results.map((r) => r.status)).toEqual([200, 200]);
    for (const r of results) expect(r.body).not.toHaveProperty('refreshToken');
    expect(new Set([old, ...results.map(cookieOf)]).size).toBe(3);

    // Dùng lại cookie cũ không được kéo dài hạn của nó
    const { expiresAt } = await c.db.authSession.findUniqueOrThrow({
      where: { id: first.id },
    });
    expect(expiresAt.getTime()).toBeLessThanOrEqual(
      Date.now() + ROTATION_GRACE_MS,
    );
    const next = cookieOf(await session('refresh', old).expect(200));
    expect(
      (await c.db.authSession.findUniqueOrThrow({ where: { id: first.id } }))
        .expiresAt,
    ).toEqual(expiresAt);

    // Hết thời gian chờ thì cookie cũ bị từ chối, cookie mới vẫn dùng được
    await c.db.authSession.update({
      where: { id: first.id },
      data: { expiresAt: new Date(Date.now() - 1) },
    });
    await session('refresh', old).expect(401);
    const current = cookieOf(await session('refresh', next).expect(200));
    // `next` vừa được đổi nên còn trong thời gian chờ khi đăng xuất
    const logout = await session('logout', current).expect(204);
    expect(logout.headers['set-cookie'][0]).toContain(
      'Expires=Thu, 01 Jan 1970',
    );
    await session('refresh', current).expect(401);
    await session('refresh', next).expect(401);
  } finally {
    config.set('security.cookie', original);
  }
});

it('uses the address supplied by the nearest trusted proxy and releases the login quota after one minute', async () => {
  const login = (ip: string) =>
    c
      .api()
      .post('/api/auth/login')
      .set('X-Forwarded-For', ip)
      .send({ email: 'missing@example.org', password: 'test' });
  for (let i = 0; i < 3; i++) await login('192.0.2.1').expect(401);
  await login('192.0.2.2, 192.0.2.1')
    .expect(429)
    .expect('Retry-After', /^\d+$/);
  await login('192.0.2.2').expect(401);
  const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 61000);
  try {
    await login('192.0.2.1').expect(401);
  } finally {
    clock.mockRestore();
  }
});

it('shares the upload limit across routes and separates accounts and RFQ limits', async () => {
  const id = await c.draft();
  await c.send(id).expect(201);
  await c
    .api()
    .post('/api/rfqs')
    .set('Authorization', c.auth.buyer)
    .send({})
    .expect(429);
  await c
    .api()
    .post('/api/rfqs')
    .set('Authorization', c.auth.other)
    .send({})
    .expect(400);
  const upload = (path: string) =>
    c
      .api()
      .post(path)
      .set('Authorization', c.auth.owner)
      .attach('images', Buffer.from('data'), {
        filename: 'a.png',
        contentType: 'text/plain',
      });
  const path = '/api/artworks/' + c.artworkId + '/images';
  await upload(path).expect(415);
  await upload(path).expect(415);
  await upload('/api/workshops/me/images').expect(429);
  expect(c.files.size).toBe(0);
});

it('logs a request ID without disclosing server internals', async () => {
  const log = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
  const me = vi
    .spyOn(c.app.get(AuthService), 'me')
    .mockRejectedValue(new Error('internal-token-test'));
  try {
    const response = await c
      .api()
      .get('/api/auth/me')
      .set('Authorization', c.auth.buyer)
      .expect(500);
    expect(response.body).toEqual({
      statusCode: 500,
      message: expect.any(String),
      requestId: expect.any(String),
    });
    expect(response.text).not.toContain('internal-token-test');
    expect(JSON.stringify(log.mock.calls)).toContain(response.body.requestId);
    expect(JSON.stringify(log.mock.calls)).not.toContain('internal-token-test');
  } finally {
    me.mockRestore();
    log.mockRestore();
  }
});

it('accepts same-origin requests from Swagger UI', async () => {
  await c
    .api()
    .post('/api/auth/logout')
    .set(
      'Origin',
      new URL(
        c.app.get(ConfigService).getOrThrow<string>('upload.publicBaseUrl'),
      ).origin,
    )
    .set('X-Vcraft-Session', '1')
    .expect(204);
});
