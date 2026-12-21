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
