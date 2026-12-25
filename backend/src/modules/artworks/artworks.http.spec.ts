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
import { IS_PUBLIC_KEY } from '../../common/decorators/public.decorator.js';
import { RolesGuard } from '../../common/guards/roles.guard.js';
import { ArtworksController } from './artworks.controller.js';
import { ArtworksService } from './artworks.service.js';

const ownerId = '7058a6fc-d227-4d82-86de-160c7d5d5b0f';
const artworkId = '595a8d95-626d-438f-b0bd-5aa8e1f88d3d';
const artwork = {
  id: artworkId,
  displayPrice: '125000.00',
  stockQuantity: 15,
  saleEnabled: true,
};

// Authentication is replaced with a test fixture; route decorators, the real
// RolesGuard, UUID parsing and the production ValidationPipe still execute.
describe('Artwork management HTTP contract', () => {
  let app: INestApplication;
  const service = {
    update: vi.fn().mockResolvedValue(artwork),
    adjustInventory: vi.fn().mockResolvedValue(artwork),
    findPublic: vi.fn().mockResolvedValue(artwork),
    listMine: vi.fn().mockResolvedValue([artwork]),
  };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [ArtworksController],
      providers: [{ provide: ArtworksService, useValue: service }],
    }).compile();
    app = module.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    const reflector = new Reflector();
    app.useGlobalGuards(
      {
        canActivate(context: ExecutionContext) {
          if (
            reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
              context.getHandler(),
              context.getClass(),
            ])
          )
            return true;
          const req = context.switchToHttp().getRequest();
          const role = req.headers['x-test-role'];
          if (!role) throw new UnauthorizedException();
          req.user = { id: ownerId, role };
          return true;
        },
      },
      new RolesGuard(reflector),
    );
    await app.init();
  });

  beforeEach(() => vi.clearAllMocks());

  afterAll(async () => {
    await app?.close();
  });

  it('routes an artisan inventory adjustment with identity from authentication', async () => {
    await request(app.getHttpServer())
      .patch(`/api/artworks/${artworkId}/inventory`)
      .set('x-test-role', 'ARTISAN')
      .send({ delta: 10 })
      .expect(200)
      .expect((res) => expect(res.body.stockQuantity).toBe(15));
    expect(service.adjustInventory).toHaveBeenCalledWith(
      { id: ownerId, role: 'ARTISAN' },
      artworkId,
      expect.objectContaining({ delta: 10 }),
    );
  });

  it('routes price and sale settings to the ordinary PATCH endpoint', async () => {
    await request(app.getHttpServer())
      .patch(`/api/artworks/${artworkId}`)
      .set('x-test-role', 'ARTISAN')
      .send({ displayPrice: 125000, saleEnabled: true })
      .expect(200);
    expect(service.update).toHaveBeenCalledWith(
      ownerId,
      artworkId,
      expect.objectContaining({ displayPrice: 125000, saleEnabled: true }),
    );
  });

  it.each(['BUYER', 'ADMIN'])(
    'does not grant %s an artisan inventory override',
    async (role) => {
      await request(app.getHttpServer())
        .patch(`/api/artworks/${artworkId}/inventory`)
        .set('x-test-role', role)
        .send({ delta: 10 })
        .expect(403);
      expect(service.adjustInventory).not.toHaveBeenCalled();
    },
  );

  it.each(['BUYER', 'ADMIN'])(
    'does not grant %s permission to change artisan prices',
    async (role) => {
      await request(app.getHttpServer())
        .patch(`/api/artworks/${artworkId}`)
        .set('x-test-role', role)
        .send({ displayPrice: 125000 })
        .expect(403);
      expect(service.update).not.toHaveBeenCalled();
    },
  );

  it('requires authentication for inventory mutation', async () => {
    await request(app.getHttpServer())
      .patch(`/api/artworks/${artworkId}/inventory`)
      .send({ delta: 10 })
      .expect(401);
    expect(service.adjustInventory).not.toHaveBeenCalled();
  });

  it.each([
    { delta: 0 },
    { delta: 1.5 },
    { delta: '10' },
    { stockQuantity: 100 },
  ])(
    'rejects invalid inventory JSON %j before calling the service',
    async (body) => {
      await request(app.getHttpServer())
        .patch(`/api/artworks/${artworkId}/inventory`)
        .set('x-test-role', 'ARTISAN')
        .send(body)
        .expect(400);
      expect(service.adjustInventory).not.toHaveBeenCalled();
    },
  );

  it('does not permit absolute stock replacement through the ordinary PATCH', async () => {
    await request(app.getHttpServer())
      .patch(`/api/artworks/${artworkId}`)
      .set('x-test-role', 'ARTISAN')
      .send({ stockQuantity: 100 })
      .expect(400);
    expect(service.update).not.toHaveBeenCalled();
  });

  it('rejects an invalid artwork UUID before inventory mutation', async () => {
    await request(app.getHttpServer())
      .patch('/api/artworks/not-a-uuid/inventory')
      .set('x-test-role', 'ARTISAN')
      .send({ delta: 10 })
      .expect(400);
    expect(service.adjustInventory).not.toHaveBeenCalled();
  });

  it.each([artworkId, 'dam-cuoi-chuot'])(
    'keeps public lookup by %s',
    async (identifier) => {
      await request(app.getHttpServer())
        .get(`/api/artworks/${identifier}`)
        .expect(200);
      expect(service.findPublic).toHaveBeenCalledWith(identifier);
    },
  );

  it('keeps the protected /mine route ahead of dynamic artwork lookup', async () => {
    await request(app.getHttpServer())
      .get('/api/artworks/mine')
      .set('x-test-role', 'ARTISAN')
      .expect(200);
    expect(service.listMine).toHaveBeenCalledWith(
      ownerId,
      expect.objectContaining({ page: 1, limit: 12 }),
    );
    expect(service.findPublic).not.toHaveBeenCalled();
  });
});
