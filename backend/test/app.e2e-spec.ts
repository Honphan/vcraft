import { randomUUID } from 'node:crypto';
import { docsEnabled } from '../src/configure-api.js';
import { useApi } from './e2e-context.js';
describe('vCraft API (e2e)', () => {
  const ctx = useApi();
  it('GET /api/health — công khai, DB hoạt động', () => {
    return ctx
      .api()
      .get('/api/health')
      .expect(200)
      .expect((res) => expect(res.body.status).toBe('ok'));
  });

  it('route cần đăng nhập trả 401 khi thiếu token', () => {
    return ctx.api().get('/api/admin/users').expect(401);
  });

  it('nhận payload tạo tài khoản và đăng tin từ form Admin trên main', async () => {
    const account = {
      email: randomUUID() + '@example.org',
      fullName: 'Nghệ nhân',
      role: 'ARTISAN',
    };
    const user = await ctx
      .api()
      .post('/api/admin/users')
      .set('Authorization', ctx.auth.admin)
      .send({ ...account, temporaryPassword: randomUUID() })
      .expect(201);
    expect(user.body).toMatchObject({ ...account, mustChangePassword: true });
    expect(user.body).not.toHaveProperty('passwordHash');
    const news = {
      title: 'Triển lãm tranh',
      body: 'Mời tham dự triển lãm tranh Đông Hồ',
      isPublished: false,
    };
    const article = await ctx
      .api()
      .post('/api/admin/news')
      .set('Authorization', ctx.auth.admin)
      .send(news)
      .expect(201);
    await ctx
      .api()
      .patch('/api/admin/news/' + article.body.id)
      .set('Authorization', ctx.auth.admin)
      .send({ ...news, isPublished: true })
      .expect(200);
    const result = await ctx
      .api()
      .get('/api/news/' + article.body.slug)
      .expect(200);
    expect(result.body).toMatchObject({ ...news, isPublished: true });
  });

  it('validate dữ liệu đăng ký', () => {
    return ctx
      .api()
      .post('/api/auth/register')
      .send({ email: 'khong-phai-email', password: '1', role: 'ADMIN' })
      .expect(400);
  });
});

it('tắt Swagger trong production', () => {
  vi.stubEnv('NODE_ENV', 'production');
  try {
    expect(docsEnabled()).toBe(false);
  } finally {
    vi.stubEnv('NODE_ENV', 'test');
  }
});
