import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';

/**
 * Cần Postgres đang chạy (docker compose up -d) và đã migrate.
 * Chạy: npm run test:e2e
 */
describe('vCraft API (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/health — công khai, DB hoạt động', () => {
    return request(app.getHttpServer())
      .get('/api/health')
      .expect(200)
      .expect((res) => expect(res.body.status).toBe('ok'));
  });

  it('route cần đăng nhập trả 401 khi thiếu token', () => {
    return request(app.getHttpServer()).get('/api/admin/users').expect(401);
  });

  it('validate dữ liệu đăng ký', () => {
    return request(app.getHttpServer())
      .post('/api/auth/register')
      .send({ email: 'khong-phai-email', password: '1', role: 'ADMIN' })
      .expect(400);
  });
});
