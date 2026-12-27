import { randomUUID } from 'node:crypto';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { PrismaPg } from '@prisma/adapter-pg';
import { Client } from 'pg';
import request from 'supertest';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { PaymentReceipts } from '../src/modules/orders/payment-receipts.js';
import { STORAGE_PROVIDER } from '../src/storage/storage.provider.js';
import { configureApi } from '../src/configure-api.js';

export function useApi(env: Record<string, string> = {}) {
  const url = process.env.TEST_DATABASE_URL;
  if (
    !url ||
    !/^postgres(ql)?:$/.test(new URL(url).protocol) ||
    !/^\/[a-z0-9_]+_test$/.test(new URL(url).pathname) ||
    new URL(url).searchParams.has('options')
  )
    throw Error(
      'Cần TEST_DATABASE_URL trỏ đến PostgreSQL riêng có tên kết thúc bằng _test',
    );
  const schema = 'e2e_' + randomUUID().replaceAll('-', '');
  const admin = new Client({ connectionString: url });
  const db = new PrismaClient({
    adapter: new PrismaPg(
      { connectionString: url, options: '-c search_path=' + schema, max: 8 },
      { schema },
    ),
    omit: {
      rfq: { referenceImagePublicId: true },
      newsPost: { coverPublicId: true },
      workshop: {
        contactPhone: true,
        bankBin: true,
        bankAccountNumber: true,
        bankAccountHolder: true,
      },
      artworkImage: { cloudinaryPublicId: true },
      workshopImage: { cloudinaryPublicId: true },
      productionStepImage: { cloudinaryPublicId: true },
      orderRefundImage: { storageKey: true },
    },
  });
  let app: INestApplication;
  let folder: string;
  let created = false;
  const files = new Map<string, Buffer>();
  const storage = {
    async put(key: string, data: Buffer) {
      files.set(key, data);
      return { key, url: '/test/' + key };
    },
    async putPrivate(key: string, data: Buffer) {
      files.set(key, data);
      return { key };
    },
    async readPrivate(key: string) {
      return Readable.from([files.get(key)!]);
    },
    async delete(key: string) {
      files.delete(key);
    },
  };
  const auth = { buyer: '', other: '', owner: '', outsider: '', admin: '' };
  let buyerId = '',
    artworkId = '',
    workshopId = '',
    outsiderWorkshopId = '',
    ownerId = '';
  const api = () => request(app.getHttpServer());
  beforeAll(async () => {
    await admin.connect();
    await admin.query('CREATE SCHEMA ' + schema);
    created = true;
    await admin.query('SET search_path TO ' + schema);
    const migrations = new URL('../prisma/migrations/', import.meta.url);
    for (const name of (await readdir(migrations)).sort()) {
      if (!/^\d/.test(name)) continue;
      const sql = await readFile(
        new URL(name + '/migration.sql', migrations),
        'utf8',
      );
      if (
        /(?:\bpublic|"public")\s*\.|\b(?:CREATE|ALTER|DROP)\s+SCHEMA\b|\bSET\s+(?:LOCAL\s+)?search_path\b/i.test(
          sql,
        )
      )
        throw Error('Migration cần rà soát phạm vi schema');
      await admin.query(sql);
    }
    const [current] = await db.$queryRaw<
      { name: string }[]
    >`SELECT current_schema() AS name`;
    expect(current.name).toBe(schema);
    folder = await mkdtemp(join(tmpdir(), 'vcraft-e2e-'));
    vi.stubEnv('DATABASE_URL', url);
    vi.stubEnv('JWT_ACCESS_SECRET', randomUUID());
    vi.stubEnv('JWT_REFRESH_SECRET', randomUUID());
    vi.stubEnv('STORAGE_DRIVER', 'local');
    vi.stubEnv('MAX_UPLOAD_MB', '10');
    for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);
    const { AppModule } = await import('../src/app.module.js');
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue(db)
      .overrideProvider(PaymentReceipts)
      .useValue(new PaymentReceipts(folder))
      .overrideProvider(STORAGE_PROVIDER)
      .useValue(storage)
      .compile();
    app = module.createNestApplication();
    configureApi(app);
    await app.init();
  });
  afterAll(async () => {
    try {
      await app?.close();
      await db.$disconnect();
      if (created && /^e2e_[a-f0-9]{32}$/.test(schema)) {
        await admin.query('ROLLBACK');
        await admin.query('DROP SCHEMA ' + schema + ' CASCADE');
      }
    } finally {
      await admin.end();
      if (folder) await rm(folder, { recursive: true, force: true });
      vi.unstubAllEnvs();
    }
  });
  beforeEach(async () => {
    files.clear();
    for (const name of Object.keys(auth) as (keyof typeof auth)[]) {
      const role =
        name === 'admin'
          ? 'ADMIN'
          : name === 'owner' || name === 'outsider'
            ? 'ARTISAN'
            : 'BUYER';
      const email = randomUUID() + '@test.invalid';
      const { id } = await db.user.create({
        data: { role, email, fullName: name, passwordHash: 'unused' },
      });
      auth[name] =
        'Bearer ' + app.get(JwtService).sign({ sub: id, role, email });
      if (name === 'buyer') buyerId = id;
      if (name === 'owner') ownerId = id;
      if (role === 'ARTISAN') {
        const w = await db.workshop.create({
          data: {
            ownerId: id,
            name,
            slug: randomUUID(),
            approvalStatus: 'APPROVED',
            contactPhone: '0912345678',
            ...(name === 'owner' && {
              bankBin: '970436',
              bankAccountNumber: '001234',
              bankAccountHolder: 'TEST ONLY',
            }),
          },
        });
        if (name === 'owner') workshopId = w.id;
        if (name === 'outsider') outsiderWorkshopId = w.id;
      }
    }
    artworkId = (await artwork(10)).id;
  });
  const artwork = (stockQuantity: number) =>
    db.artwork.create({
      data: {
        workshopId,
        title: 'Demo',
        slug: randomUUID(),
        displayPrice: 100000,
        saleEnabled: true,
        status: 'PUBLISHED',
        firstPublishedAt: new Date(),
        stockQuantity,
      },
    });
  const stock = async (id = artworkId) =>
    (await db.artwork.findUniqueOrThrow({ where: { id } })).stockQuantity;
  const body = (quantity = 1) => ({
    receiverName: 'Demo',
    receiverPhone: '0900000000',
    deliveryAddress: 'Hanoi',
    paymentMethod: 'COD',
    items: [{ artworkId, quantity }],
  });
  const checkout = (
    payload: object = body(),
    token = auth.buyer,
    key: string = randomUUID(),
  ) =>
    api()
      .post('/api/orders')
      .set('Authorization', token)
      .set('Idempotency-Key', key)
      .send(payload);
  const cancel = (id: string) =>
    api()
      .post('/api/orders/' + id + '/cancel')
      .set('Authorization', auth.buyer)
      .send({ expectedStatus: 'PENDING' });
  const orders = () =>
    db.order.findMany({ where: { workshopId }, include: { items: true } });
  const draft = async () =>
    (
      await api()
        .post('/api/rfqs')
        .set('Authorization', auth.buyer)
        .send({ title: 'Tranh Đông Hồ', quantity: 10 })
        .expect(201)
    ).body.id as string;
  const send = (id: string) =>
    api()
      .post('/api/rfqs/' + id + '/send')
      .set('Authorization', auth.buyer)
      .send({ version: 0, workshopIds: [workshopId] });
  const bid = (id: string, token = auth.owner) =>
    api()
      .post('/api/rfqs/' + id + '/bids')
      .set('Authorization', token)
      .send({ offeredQuantity: 10, unitPrice: 150000, leadDays: 3 });
  const bidding = async () => {
    const id = await draft();
    await send(id).expect(201);
    const bidId: string = (await bid(id).expect(201)).body.id;
    return { id, bidId };
  };
  const accept = (id: string, bidId: string) =>
    api()
      .post('/api/rfqs/' + id + '/accept')
      .set('Authorization', auth.buyer)
      .send({ version: 2, bidIds: [bidId] });
  const state = (id: string) =>
    db.rfq.findUniqueOrThrow({
      where: { id },
      include: { invitations: true, bids: { include: { allocation: true } } },
    });
  return {
    db,
    files,
    auth,
    api,
    artwork,
    stock,
    body,
    checkout,
    cancel,
    orders,
    draft,
    send,
    bid,
    bidding,
    accept,
    state,
    get app() {
      return app;
    },
    get artworkId() {
      return artworkId;
    },
    get workshopId() {
      return workshopId;
    },
    get outsiderWorkshopId() {
      return outsiderWorkshopId;
    },
    get buyerId() {
      return buyerId;
    },
    get ownerId() {
      return ownerId;
    },
  };
}
