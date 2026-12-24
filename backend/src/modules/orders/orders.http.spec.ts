import {
  type ExecutionContext,
  type INestApplication,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { vi } from 'vitest';
import { RolesGuard } from '../../common/guards/roles.guard.js';
import { OrdersController } from './orders.controller.js';
import { OrdersService } from './orders.service.js';

const buyerId = '7058a6fc-d227-4d82-86de-160c7d5d5b0f';
const artworkId = '595a8d95-626d-438f-b0bd-5aa8e1f88d3d';
const key = 'checkout-http-001';
const order = {
  id: 'd3376bb8-2607-447d-8693-b42e51fa2cf8',
  orderCode: 'VC-HTTP-001',
  totalAmount: '530000.00',
  shippingFee: '30000.00',
  status: 'PENDING',
  paymentStatus: 'UNPAID',
  items: [
    { artworkId, quantity: 2, unitPrice: '250000.00', lineTotal: '500000.00' },
  ],
};

function payload(overrides: Record<string, unknown> = {}) {
  return {
    receiverName: ' Nguyễn Văn A ',
    receiverPhone: ' 0900000000 ',
    deliveryAddress: ' Hà Nội ',
    paymentMethod: 'COD',
    items: [{ artworkId, quantity: 2 }],
    ...overrides,
  };
}

// This suite uses the production controller, RolesGuard and ValidationPipe.
// Authentication and the service are fixtures; DB transaction tests live in
// orders.service.spec.ts and do not claim to prove PostgreSQL row locking.
describe('Checkout HTTP contract', () => {
  let app: INestApplication;
  const service = {
    list: vi
      .fn()
      .mockResolvedValue({
        items: [order],
        meta: { page: 1, limit: 12, total: 1, totalPages: 1 },
      }),
    detail: vi.fn().mockResolvedValue(order),
    advance: vi.fn().mockResolvedValue(order),
    confirmPayment: vi.fn().mockResolvedValue(order),
    create: vi.fn(),
    cancel: vi.fn().mockResolvedValue({ status: 'CANCELLED' }),
  };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [OrdersController],
      providers: [{ provide: OrdersService, useValue: service }],
    }).compile();
    app = module.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    );
    app.useGlobalGuards(
      {
        canActivate(context: ExecutionContext) {
          const req = context.switchToHttp().getRequest();
          const role = req.headers['x-test-role'];
          if (!role) throw new UnauthorizedException();
          req.user = { id: buyerId, role };
          return true;
        },
      },
      new RolesGuard(new Reflector()),
    );
    await app.init();
  });

  beforeEach(() => {
    vi.clearAllMocks();
    service.create.mockResolvedValue({ order, created: true });
  });

  afterAll(async () => {
    await app?.close();
  });

  it.each([
    ['BUYER', '/api/orders/mine'],
    ['ARTISAN', '/api/artisan/orders'],
  ])('scopes the list route to %s and validates filters', async (role, url) => {
    await request(app.getHttpServer()).get(url).expect(401);
    for (const other of ['ADMIN', role === 'BUYER' ? 'ARTISAN' : 'BUYER'])
      await request(app.getHttpServer())
        .get(url)
        .set('x-test-role', other)
        .expect(403);
    await request(app.getHttpServer())
      .get(url)
      .set('x-test-role', role)
      .expect('Cache-Control', 'private, no-store')
      .expect(200);
    expect(service.list).toHaveBeenCalledWith(
      { id: buyerId, role },
      expect.objectContaining({ page: 1, limit: 12 }),
    );
    await request(app.getHttpServer())
      .get(url + '?page=2&limit=100&status=SHIPPING')
      .set('x-test-role', role)
      .expect(200);
    expect(service.list).toHaveBeenLastCalledWith(
      { id: buyerId, role },
      expect.objectContaining({ page: 2, limit: 100, status: 'SHIPPING' }),
    );
    expect(service.detail).not.toHaveBeenCalled();
  });

  it.each([
    'page=0',
    'page=-1',
    'page=1.5',
    'page=9007199254740992',
    'limit=0',
    'limit=101',
    'status=PAID',
    'status=PENDING&status=SHIPPING',
    'buyerId=other',
    'workshopId=other',
    'q=abc',
  ])('rejects invalid list query %s', async (query) => {
    await request(app.getHttpServer())
      .get('/api/orders/mine?' + query)
      .set('x-test-role', 'BUYER')
      .expect(400);
    expect(service.list).not.toHaveBeenCalled();
  });

  it.each(['BUYER', 'ARTISAN', 'ADMIN'])(
    'passes authenticated %s to detail and validates UUID',
    async (role) => {
      await request(app.getHttpServer())
        .get('/api/orders/invalid')
        .set('x-test-role', role)
        .expect(400);
      await request(app.getHttpServer())
        .get('/api/orders/' + order.id)
        .set('x-test-role', role)
        .expect(200);
      expect(service.detail).toHaveBeenCalledWith(
        { id: buyerId, role },
        order.id,
      );
    },
  );

  it.each(['confirm', 'process', 'ship', 'deliver', 'payment'])(
    'restricts %s to artisan and rejects status overrides',
    async (action) => {
      const url = `/api/artisan/orders/${order.id}/${action}`;
      for (const role of ['BUYER', 'ADMIN'])
        await request(app.getHttpServer())
          .post(url)
          .set('x-test-role', role)
          .expect(403);
      await request(app.getHttpServer())
        .post(url)
        .set('x-test-role', 'ARTISAN')
        .send({ status: 'DELIVERED' })
        .expect(400);
      const req = request(app.getHttpServer())
        .post(url)
        .set('x-test-role', 'ARTISAN');
      if (action === 'payment')
        req.send({ receivedAmount: '530000.00', reference: ' ABC ' });
      await req.expect(200);
      if (action === 'payment')
        expect(service.confirmPayment).toHaveBeenCalledWith(buyerId, order.id, {
          receivedAmount: '530000.00',
          reference: 'ABC',
        });
      else
        expect(service.advance).toHaveBeenCalledWith(buyerId, order.id, action);
    },
  );

  it.each([
    { receivedAmount: 530000 },
    { receivedAmount: '530000.0' },
    { receivedAmount: '530000.00', reference: '  ' },
    { receivedAmount: '530000.00', paymentStatus: 'PAID' },
  ])('rejects invalid payment %j', async (body) => {
    await request(app.getHttpServer())
      .post(`/api/artisan/orders/${order.id}/payment`)
      .set('x-test-role', 'ARTISAN')
      .send(body)
      .expect(400);
  });

  it.each([
    ['BUYER', ''],
    ['ARTISAN', 'artisan/'],
    ['ADMIN', 'admin/'],
  ])('allows only %s on its cancellation route', async (role, prefix) => {
    const path = `/api/${prefix}orders/${order.id}/cancel`;
    const body = { expectedStatus: 'PENDING', reason: '  Đổi ý  ' };
    await request(app.getHttpServer()).post(path).send(body).expect(401);
    await request(app.getHttpServer())
      .post(path)
      .set('x-test-role', role === 'ADMIN' ? 'BUYER' : 'ADMIN')
      .send(body)
      .expect(403);
    await request(app.getHttpServer())
      .post(path)
      .set('x-test-role', role)
      .send(body)
      .expect(200);
    expect(service.cancel).toHaveBeenCalledWith(
      { id: buyerId, role },
      order.id,
      { ...body, reason: 'Đổi ý' },
    );
  });

  it.each([
    {},
    { expectedStatus: 'invalid' },
    { expectedStatus: 'PENDING', reason: 'a'.repeat(501) },
    { expectedStatus: 'PENDING', quantity: 99 },
  ])('rejects malformed cancellation %j', async (body) => {
    await request(app.getHttpServer())
      .post(`/api/orders/${order.id}/cancel`)
      .set('x-test-role', 'BUYER')
      .send(body)
      .expect(400);
    expect(service.cancel).not.toHaveBeenCalled();
  });

  it('creates a BUYER order with 201 and identity from authentication', async () => {
    await request(app.getHttpServer())
      .post('/api/orders')
      .set('x-test-role', 'BUYER')
      .set('Idempotency-Key', key)
      .send(payload())
      .expect(201)
      .expect(order);
    expect(service.create).toHaveBeenCalledWith(
      buyerId,
      expect.objectContaining({
        receiverName: 'Nguyễn Văn A',
        receiverPhone: '0900000000',
        deliveryAddress: 'Hà Nội',
        paymentMethod: 'COD',
        note: null,
        items: [{ artworkId, quantity: 2 }],
      }),
      key,
    );
  });

  it('returns 200 and the same public order for an idempotent replay', async () => {
    service.create.mockResolvedValueOnce({ order, created: false });
    await request(app.getHttpServer())
      .post('/api/orders')
      .set('x-test-role', 'BUYER')
      .set('Idempotency-Key', key)
      .send(payload())
      .expect(200)
      .expect(order);
  });

  it.each(['ARTISAN', 'ADMIN'])(
    'does not grant %s buyer checkout permission',
    async (role) => {
      await request(app.getHttpServer())
        .post('/api/orders')
        .set('x-test-role', role)
        .set('Idempotency-Key', key)
        .send(payload())
        .expect(403);
      expect(service.create).not.toHaveBeenCalled();
    },
  );

  it('requires authentication even when a request has a valid idempotency key', async () => {
    await request(app.getHttpServer())
      .post('/api/orders')
      .set('Idempotency-Key', key)
      .send(payload())
      .expect(401);
    expect(service.create).not.toHaveBeenCalled();
  });

  it.each([
    { buyerId: 'client-spoofed-buyer' },
    { totalAmount: 1 },
    { shippingFee: 0 },
    { status: 'DELIVERED' },
    { items: [{ artworkId, quantity: 1, unitPrice: 0.01 }] },
    { items: [{ artworkId, quantity: 0 }] },
    { items: [{ artworkId, quantity: '2' }] },
    {
      items: [
        { artworkId, quantity: 1 },
        { artworkId, quantity: 1 },
      ],
    },
    { receiverName: '   ' },
    { paymentMethod: 'CARD' },
  ])(
    'rejects forbidden or invalid checkout data %j before reaching service',
    async (overrides) => {
      await request(app.getHttpServer())
        .post('/api/orders')
        .set('x-test-role', 'BUYER')
        .set('Idempotency-Key', key)
        .send(payload(overrides))
        .expect(400);
      expect(service.create).not.toHaveBeenCalled();
    },
  );
});
