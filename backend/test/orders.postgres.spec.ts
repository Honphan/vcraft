import { randomUUID } from 'node:crypto';
import { mkdtemp, rm, rename } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PaymentReceipts } from '../src/modules/orders/payment-receipts.js';
import { readdir, readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { ConflictException } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { Client, Pool } from 'pg';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { PaymentMethod } from '../src/generated/prisma/enums.js';
import type { CreateOrderDto } from '../src/modules/orders/dto/create-order.dto.js';
import { OrdersService } from '../src/modules/orders/orders.service.js';
import { OrderExpiryService } from '../src/modules/orders/order-expiry.service.js';
import type { PrismaService } from '../src/prisma/prisma.service.js';

// Opt in explicitly to a disposable PostgreSQL database with CREATE SCHEMA permission:
// $env:ORDERS_TEST_DATABASE_URL='postgresql://...'; npm test -- test/orders.postgres.spec.ts
// Never falls back to DATABASE_URL, .env, public, or the project's existing rows.
const databaseUrl = process.env.ORDERS_TEST_DATABASE_URL;
const schemaName = `orders_pg_test_${randomUUID().replaceAll('-', '')}`;
const migrationsDirectory = new URL('../prisma/migrations/', import.meta.url);
const applicationNames = [`${schemaName}_a`, `${schemaName}_b`];

type CheckoutResult = Awaited<ReturnType<OrdersService['create']>>;
type Fixture = {
  artisanId: string;
  buyerIds: [string, string];
  workshopId: string;
  artworkIds: [string, string];
};

describe.skipIf(!databaseUrl)(
  'OrdersService real PostgreSQL (set ORDERS_TEST_DATABASE_URL to run isolated-schema concurrency tests)',
  () => {
    let administrator: Client | undefined;
    let controlPool: Pool | undefined;
    const clients: PrismaClient[] = [];
    let services: [OrdersService, OrdersService];
    let fixture: Fixture;
    let folder: string;
    let receipts: PaymentReceipts;
    let schemaCreated = false;
    let administratorConnected = false;

    beforeAll(async () => {
      folder = await mkdtemp(join(tmpdir(), 'vcraft-receipts-'));
      receipts = new PaymentReceipts(folder);
      if (
        !databaseUrl ||
        !/^postgres(?:ql)?:$/.test(new URL(databaseUrl).protocol)
      ) {
        throw new Error(
          'ORDERS_TEST_DATABASE_URL must be a PostgreSQL connection URL',
        );
      }
      if (!/^orders_pg_test_[a-f0-9]{32}$/.test(schemaName)) {
        throw new Error(
          'Refusing to use a schema outside this generated test namespace',
        );
      }

      administrator = new Client({
        connectionString: databaseUrl,
        connectionTimeoutMillis: 3000,
        application_name: `${schemaName}_setup`,
      });
      await administrator.connect();
      administratorConnected = true;
      await administrator.query(`CREATE SCHEMA "${schemaName}"`);
      schemaCreated = true;
      // Both migration-created enum types and tables belong only to this test schema.
      await administrator.query(`SET search_path TO "${schemaName}"`);
      for (const migration of (await readdir(migrationsDirectory)).sort()) {
        if (!/^\d/.test(migration)) continue;
        const sql = await readFile(
          new URL(`${migration}/migration.sql`, migrationsDirectory),
          'utf8',
        );
        if (
          /(?:\bpublic|"public")\s*\.|\b(?:CREATE|ALTER|DROP)\s+SCHEMA\b|\bSET\s+(?:LOCAL\s+)?search_path\b/i.test(
            sql,
          )
        ) {
          throw new Error(
            `Migration ${migration} needs an isolation review before this test can run`,
          );
        }
        await administrator.query(sql);
      }

      // options applies to every connection, including raw SQL enum casts and row locks.
      // The adapter schema also scopes Prisma's generated, qualified table/type names.
      const connectionOptions = {
        connectionString: databaseUrl,
        connectionTimeoutMillis: 3000,
        options: `-c search_path=${schemaName} -c statement_timeout=10000 -c lock_timeout=8000`,
      };
      controlPool = new Pool({ ...connectionOptions, max: 1 });
      for (const applicationName of applicationNames) {
        const prisma = new PrismaClient({
          adapter: new PrismaPg(
            { ...connectionOptions, application_name: applicationName, max: 1 },
            { schema: schemaName },
          ),
        });
        clients.push(prisma);
        await prisma.$connect();
      }
      const backendIds = await Promise.all(
        clients.map(
          (client) =>
            client.$queryRaw<Array<{ pid: number; schema: string }>>`
            SELECT pg_backend_pid() AS pid, current_schema() AS schema
          `,
        ),
      );
      expect(backendIds[0][0].pid).not.toBe(backendIds[1][0].pid);
      expect(backendIds.map(([row]) => row.schema)).toEqual([
        schemaName,
        schemaName,
      ]);
      services = clients.map(
        (client) => new OrdersService(client as PrismaService, receipts),
      ) as [OrdersService, OrdersService];
    }, 30_000);

    afterAll(async () => {
      if (folder) await rm(folder, { recursive: true, force: true });
      const shutdown = await Promise.allSettled([
        ...clients.map((client) => client.$disconnect()),
        ...(controlPool ? [controlPool.end()] : []),
      ]);
      if (administrator && administratorConnected) {
        try {
          // Recover from any failed migration before dropping only the schema we created.
          await administrator.query('ROLLBACK');
          if (
            schemaCreated &&
            /^orders_pg_test_[a-f0-9]{32}$/.test(schemaName)
          ) {
            await administrator.query(`DROP SCHEMA "${schemaName}" CASCADE`);
          }
        } finally {
          await administrator.end();
        }
      }
      const failedShutdown = shutdown.find(
        (result) => result.status === 'rejected',
      );
      if (failedShutdown?.status === 'rejected') throw failedShutdown.reason;
    }, 15_000);

    beforeEach(async () => {
      const artisanId = randomUUID();
      const buyerIds: [string, string] = [randomUUID(), randomUUID()];
      const artworkIds = [randomUUID(), randomUUID()].sort() as [
        string,
        string,
      ];
      const workshopId = randomUUID();
      fixture = { buyerIds, artworkIds, workshopId, artisanId };
      await clients[0].user.createMany({
        data: [
          { id: artisanId, role: 'ARTISAN' as const },
          ...buyerIds.map((id) => ({ id, role: 'BUYER' as const })),
        ].map((user) => ({
          ...user,
          email: `${user.id}@orders-test.invalid`,
          passwordHash: 'unused-test-password',
          fullName: 'Checkout test account',
          status: 'ACTIVE' as const,
        })),
      });
      await clients[0].workshop.create({
        data: {
          id: workshopId,
          ownerId: artisanId,
          slug: `orders-test-${workshopId}`,
          name: 'Checkout test workshop',
          approvalStatus: 'APPROVED',
        },
      });
      await clients[0].artwork.createMany({
        data: artworkIds.map((id, index) => ({
          id,
          workshopId,
          slug: `orders-test-${id}`,
          title: `Checkout test artwork ${index + 1}`,
          status: 'PUBLISHED' as const,
          saleEnabled: true,
          stockQuantity: 5,
          displayPrice: index === 0 ? '250000.00' : '350000.00',
        })),
      });
    });

    function request(
      items = [{ artworkId: fixture.artworkIds[0], quantity: 1 }],
    ): CreateOrderDto {
      return {
        receiverName: 'Test receiver',
        receiverPhone: '0900000000',
        deliveryAddress: 'Test delivery address',
        note: null,
        paymentMethod: PaymentMethod.COD,
        items,
      };
    }

    async function stock() {
      const artworks = await clients[0].artwork.findMany({
        where: { id: { in: fixture.artworkIds } },
        orderBy: { id: 'asc' },
        select: { stockQuantity: true },
      });
      return artworks.map((artwork) => artwork.stockQuantity);
    }

    async function assertNoOrderCommitted() {
      expect(
        await clients[0].order.count({
          where: { workshopId: fixture.workshopId },
        }),
      ).toBe(0);
      expect(
        await clients[0].orderItem.count({
          where: { artworkId: { in: fixture.artworkIds } },
        }),
      ).toBe(0);
    }

    // Holding Workshop's non-key row lock permits the Order FK's KEY SHARE but
    // blocks both checkouts at their sale-condition lock. Observe both independent
    // PostgreSQL sessions waiting on locks before releasing the barrier. Merely
    // starting two promises would not prove that the transactions really overlap.
    async function overlapAtWorkshop<T = CheckoutResult>(
      operations: [() => Promise<T>, () => Promise<T>],
      orderId?: string,
    ): Promise<PromiseSettledResult<T>[]> {
      const locker = await controlPool!.connect();
      let completion: Promise<PromiseSettledResult<T>[]> | undefined;
      let barrierError: unknown;
      try {
        await locker.query('BEGIN');
        await locker.query(
          orderId
            ? `SELECT id FROM "${schemaName}".orders WHERE id = $1::uuid FOR UPDATE`
            : `SELECT id FROM "${schemaName}".workshops WHERE id = $1::uuid FOR NO KEY UPDATE`,
          [orderId ?? fixture.workshopId],
        );
        completion = Promise.allSettled(
          operations.map((operation) => operation()),
        );
        const deadline = Date.now() + 3500;
        let blockedSessionCount = 0;
        while (Date.now() < deadline) {
          const blocked = await administrator!.query<{
            application_name: string;
          }>(
            `SELECT DISTINCT application_name FROM pg_stat_activity
             WHERE datname = current_database() AND application_name = ANY($1::text[])
               AND state = 'active' AND wait_event_type = 'Lock'
               AND cardinality(pg_blocking_pids(pid)) > 0`,
            [applicationNames],
          );
          blockedSessionCount = blocked.rowCount ?? 0;
          if (blockedSessionCount === 2) break;
          await delay(20);
        }
        expect(
          blockedSessionCount,
          'both transactions must overlap under a database lock',
        ).toBe(2);
      } catch (error) {
        barrierError = error;
      } finally {
        await locker.query('ROLLBACK');
        locker.release();
      }
      // Collect all outcomes even if the overlap assertion fails, to prevent
      // still-running requests from leaking into another test or schema cleanup.
      const results = completion ? await completion : [];
      if (barrierError) throw barrierError;
      return results;
    }

    const buyer = () => ({
      role: 'BUYER' as const,
      id: fixture.buyerIds[0],
      email: 'test@example.invalid',
    });
    const cancelDto = { expectedStatus: 'PENDING' as const, reason: 'Đổi ý' };
    it('paginates only visible orders, breaking timestamp ties by descending UUID', async () => {
      const artisan = {
        ...buyer(),
        role: 'ARTISAN' as const,
        id: fixture.artisanId,
      };
      const first = await fresh();
      const second = (await services[0].create(buyer().id, request(), 'second'))
        .order.id;
      const other = (
        await services[0].create(fixture.buyerIds[1], request(), 'other')
      ).order.id;
      await clients[0].order.updateMany({
        where: { workshopId: fixture.workshopId },
        data: { createdAt: new Date() },
      });
      await services[0].advance(artisan.id, other, 'confirm');
      const ids = [first, second].sort().reverse();
      for (const page of [1, 2, 3]) {
        const result = await services[0].list(buyer(), { page, limit: 1 });
        expect(result.meta).toEqual({
          page,
          limit: 1,
          total: 2,
          totalPages: 2,
        });
        expect(result.items.map((row) => row.id)).toEqual(
          ids.slice(page - 1, page),
        );
      }
      const empty = await services[0].list(buyer(), {
        page: 1,
        limit: 12,
        status: 'CONFIRMED',
      });
      expect(empty).toEqual({
        items: [],
        meta: { page: 1, limit: 12, total: 0, totalPages: 1 },
      });
      const result = await services[0].list(artisan, {
        page: 1,
        limit: 12,
        status: 'CONFIRMED',
      });
      expect(result.meta.total).toBe(1);
      expect(result.items[0].id).toBe(other);
      expect(result.items[0].items[0].unitPrice).toBe('250000.00');
      expect(result.items[0]).not.toHaveProperty('requestFingerprint');
      expect(result.items[0]).not.toHaveProperty('idempotencyKey');
    });

    it('limits detail to buyer, workshop owner or explicit admin and hides foreign IDs', async () => {
      const id = await fresh();
      const artisan = {
        ...buyer(),
        role: 'ARTISAN' as const,
        id: fixture.artisanId,
      };
      const admin = { ...buyer(), role: 'ADMIN' as const, id: randomUUID() };
      for (const user of [buyer(), artisan, admin]) {
        const result = await services[0].detail(user, id);
        expect(result).toMatchObject({
          id,
          totalAmount: '280000.00',
          items: [{ quantity: 1 }],
        });
        expect(result).not.toHaveProperty('idempotencyKey');
        expect(result).not.toHaveProperty('requestFingerprint');
      }
      for (const user of [buyer(), artisan]) {
        await expect(
          services[0].detail({ ...user, id: fixture.buyerIds[1] }, id),
        ).rejects.toMatchObject({ status: 404 });
      }
      await expect(
        services[0].detail(admin, randomUUID()),
      ).rejects.toMatchObject({ status: 404 });
      await expect(
        services[0].list(admin, { page: 1, limit: 12 }),
      ).rejects.toMatchObject({ status: 403 });
      await expect(
        services[0].list(
          { ...artisan, id: randomUUID() },
          { page: 1, limit: 12 },
        ),
      ).rejects.toMatchObject({ status: 404 });
    });

    async function dueOrder() {
      const { order } = await services[0].create(
        buyer().id,
        request(
          fixture.artworkIds.map((artworkId) => ({ artworkId, quantity: 2 })),
        ),
        'due',
      );
      return clients[0].order.update({
        where: { id: order.id },
        data: { expiresAt: new Date(Date.now() - 1000) },
      });
    }

    const payment = { receivedAmount: '280000.00', reference: 'BANK-001' };
    async function fresh(bank = false) {
      const { order } = await services[0].create(
        buyer().id,
        { ...request(), paymentMethod: bank ? 'BANK_TRANSFER' : 'COD' },
        'new',
      );
      return order.id;
    }

    it('enforces ownership, expiry, one-way progress and COD receipt after delivery only', async () => {
      const owner = fixture.artisanId;
      const expired = await dueOrder();
      await expect(
        services[0].advance(owner, expired.id, 'confirm'),
      ).rejects.toBeInstanceOf(ConflictException);
      const id = await fresh();
      await expect(
        services[0].advance(buyer().id, id, 'confirm'),
      ).rejects.toMatchObject({ status: 404 });
      await expect(
        services[0].confirmPayment(buyer().id, id, payment),
      ).rejects.toMatchObject({ status: 404 });
      await expect(
        services[0].advance(owner, id, 'ship'),
      ).rejects.toBeInstanceOf(ConflictException);
      for (const action of ['confirm', 'process', 'ship', 'deliver'] as const) {
        await expect(
          services[0].confirmPayment(owner, id, payment),
        ).rejects.toBeInstanceOf(ConflictException);
        const saved = await services[0].advance(owner, id, action);
        expect(saved.paymentStatus).toBe('UNPAID');
        expect(saved.confirmedAt).toBeInstanceOf(Date);
        await expect(
          services[0].advance(owner, id, action),
        ).rejects.toBeInstanceOf(ConflictException);
      }
      const paid = await services[0].confirmPayment(owner, id, {
        receivedAmount: payment.receivedAmount,
      });
      expect(paid).toMatchObject({
        status: 'DELIVERED',
        paymentStatus: 'PAID',
      });
      expect(await stock()).toEqual([2, 3]);
    });

    it('records one receipt for two transfers, reconciles after restart and validates replay', async () => {
      const owner = fixture.artisanId;
      const id = await fresh(true);
      await services[0].advance(owner, id, 'confirm');
      await expect(
        services[0].advance(owner, id, 'process'),
      ).rejects.toBeInstanceOf(ConflictException);
      await expect(
        services[0].confirmPayment(owner, id, {
          receivedAmount: payment.receivedAmount,
        }),
      ).rejects.toMatchObject({ status: 400 });
      const results = await overlapAtWorkshop(
        [
          () => services[0].confirmPayment(owner, id, payment),
          () => services[1].confirmPayment(owner, id, payment),
        ],
        id,
      );
      const rows = results.map((r) => {
        if (r.status === 'rejected') throw r.reason;
        return r.value;
      });
      expect(rows[0].paidAt).toEqual(rows[1].paidAt);
      const file = join(folder, id + '.json');
      const receipt = await readFile(file, 'utf8');
      expect(JSON.parse(receipt)).toMatchObject({
        orderId: id,
        actorId: owner,
        reference: payment.reference,
        amount: payment.receivedAmount,
      });
      await rename(file, join(folder, 'pending', id));
      await receipts.reconcile(clients[0] as PrismaService);
      await services[0].advance(owner, id, 'process');
      await expect(
        services[0].confirmPayment(owner, id, {
          ...payment,
          receivedAmount: '250000.00',
        }),
      ).rejects.toMatchObject({ status: 400 });
      const replay = await services[0].confirmPayment(owner, id, payment);
      expect(replay.paidAt).toEqual(rows[0].paidAt);
      expect(await readFile(file, 'utf8')).toBe(receipt);
      expect(await stock()).toEqual([4, 5]);
    }, 15000);

    it.each(['confirm', 'process', 'ship', 'deliver', 'payment'] as const)(
      'serializes %s against cancellation',
      async (action) => {
        const owner = fixture.artisanId;
        const id = await fresh(action === 'payment');
        let expectedStatus = (
          await clients[0].order.findUniqueOrThrow({ where: { id } })
        ).status;
        for (const step of ['confirm', 'process', 'ship', 'deliver'] as const) {
          if (step === action || (action === 'payment' && step === 'process'))
            break;
          expectedStatus = (await services[0].advance(owner, id, step)).status;
        }
        const results = await overlapAtWorkshop(
          [
            () =>
              action === 'payment'
                ? services[0].confirmPayment(owner, id, payment)
                : services[0].advance(owner, id, action),
            () =>
              services[1].cancel({ ...buyer(), role: 'ADMIN' }, id, {
                ...cancelDto,
                expectedStatus,
              }),
          ],
          id,
        );
        const errors = results.filter((r) => r.status === 'rejected');
        expect(errors).toHaveLength(1);
        expect(errors[0].reason).toBeInstanceOf(ConflictException);
        const saved = await clients[0].order.findUniqueOrThrow({
          where: { id },
        });
        const cancelled = saved.status === 'CANCELLED';
        expect(saved.paymentStatus).toBe(
          !cancelled && action === 'payment' ? 'PAID' : 'UNPAID',
        );
        expect(await stock()).toEqual([cancelled ? 5 : 4, 5]);
        if (cancelled)
          await expect(
            services[0].confirmPayment(owner, id, payment),
          ).rejects.toBeInstanceOf(ConflictException);
      },
      15000,
    );

    it('keeps a transfer unpaid if receipt storage fails and allows a clean retry', async () => {
      const id = await fresh(true);
      const owner = fixture.artisanId;
      await services[0].advance(owner, id, 'confirm');
      class UnavailableReceipts extends PaymentReceipts {
        override async prepare(): Promise<void> {
          throw new Error('Storage unavailable');
        }
      }
      const unavailable = new OrdersService(
        clients[0] as PrismaService,
        new UnavailableReceipts(),
      );
      await expect(
        unavailable.confirmPayment(owner, id, payment),
      ).rejects.toMatchObject({ status: 500 });
      expect(
        await clients[0].order.findUniqueOrThrow({ where: { id } }),
      ).toMatchObject({ paymentStatus: 'UNPAID', paidAt: null });
      const paid = await services[0].confirmPayment(owner, id, payment);
      expect(paid.paymentStatus).toBe('PAID');
      await expect(
        services[1].cancel({ ...buyer(), role: 'ADMIN' }, id, {
          expectedStatus: 'CONFIRMED',
          reason: 'Test',
        }),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(await stock()).toEqual([4, 5]);
    });

    it.each(['manual', 'expiry', 'both-workers'])(
      'restores both lines once during %s races',
      async (mode) => {
        const { id } = await dueOrder();
        const results = await overlapAtWorkshop<unknown>(
          [
            () =>
              mode === 'both-workers'
                ? services[0].expirePending(id)
                : services[0].cancel(buyer(), id, cancelDto),
            () =>
              mode === 'manual'
                ? services[1].cancel(buyer(), id, cancelDto)
                : services[1].expirePending(id),
          ],
          id,
        );
        for (const result of results)
          if (result.status === 'rejected') throw result.reason;
        const saved = await clients[0].order.findUniqueOrThrow({
          where: { id },
        });
        expect(saved.status).toBe('CANCELLED');
        expect(saved.cancelledAt).toBeInstanceOf(Date);
        const replay = await services[0].cancel(buyer(), id, {
          ...cancelDto,
          reason: 'different',
        });
        expect(replay.cancelReason).toBe(saved.cancelReason);
        expect(replay.cancelledAt).toEqual(saved.cancelledAt);
        expect(replay).not.toHaveProperty('requestFingerprint');
        expect(await stock()).toEqual([5, 5]);
      },
      15000,
    );

    it('rolls back cancellation and the first increment on overflow of the last line', async () => {
      const {
        order: { id },
      } = await services[0].create(
        buyer().id,
        request(
          fixture.artworkIds.map((artworkId) => ({ artworkId, quantity: 2 })),
        ),
        'overflow',
      );
      await clients[0].artwork.update({
        where: { id: fixture.artworkIds[1] },
        data: { stockQuantity: 2147483647 },
      });
      await expect(
        services[0].cancel(buyer(), id, cancelDto),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(await stock()).toEqual([3, 2147483647]);
      expect(
        await clients[0].order.findUnique({ where: { id } }),
      ).toMatchObject({ status: 'PENDING', cancelledAt: null });
    });

    it('requires an admin reason and disallows buyer and artisan overrides for shipping', async () => {
      const { id } = await dueOrder();
      await clients[0].order.update({
        where: { id },
        data: { status: 'SHIPPING' },
      });
      const admin = { ...buyer(), role: 'ADMIN' as const };
      const dto = { expectedStatus: 'SHIPPING' as const, reason: '  ' };
      for (const user of [
        buyer(),
        { ...buyer(), role: 'ARTISAN' as const },
        admin,
      ]) {
        await expect(services[0].cancel(user, id, dto)).rejects.toMatchObject({
          status: 400,
        });
      }
      const result = await services[0].cancel(admin, id, {
        ...dto,
        reason: ' Đã thu hồi hàng ',
      });
      expect(result.cancelReason).toBe('Đã thu hồi hàng');
      expect(await stock()).toEqual([5, 5]);
    });

    it('scans overdue orders only, including after downtime', async () => {
      await dueOrder();
      await services[0].create(buyer().id, request(), 'fresh');
      await new OrderExpiryService(
        clients[0] as PrismaService,
        services[0],
        receipts,
      ).run();
      expect(await stock()).toEqual([4, 5]);
    });

    it.each([
      { status: 'CONFIRMED' as const },
      { paymentStatus: 'PAID' as const },
      { paymentStatus: 'REFUNDED' as const },
      { expiresAt: null },
      { expiresAt: new Date(Date.now() + 86400000) },
    ])('rechecks expiry after state changes %j', async (data) => {
      const { id } = await dueOrder();
      await clients[0].order.update({ where: { id }, data });
      expect(await services[0].expirePending(id)).toBe(false);
      if (!('expiresAt' in data))
        await expect(
          services[0].cancel(buyer(), id, cancelDto),
        ).rejects.toBeInstanceOf(ConflictException);
      expect(await stock()).toEqual([3, 3]);
    });

    it('checks ownership before cancellation and replay', async () => {
      const { id } = await dueOrder();
      const { ownerId } = await clients[0].workshop.findUniqueOrThrow({
        where: { id: fixture.workshopId },
      });
      const other = { ...buyer(), id: fixture.buyerIds[1] };
      await expect(
        services[0].cancel(other, id, cancelDto),
      ).rejects.toMatchObject({ status: 404 });
      await expect(
        services[0].cancel({ ...other, role: 'ARTISAN' }, id, cancelDto),
      ).rejects.toMatchObject({ status: 404 });
      await clients[0].order.update({
        where: { id },
        data: { status: 'CONFIRMED' },
      });
      const artisan = { ...other, id: ownerId, role: 'ARTISAN' as const };
      await expect(
        services[0].cancel(artisan, id, cancelDto),
      ).rejects.toBeInstanceOf(ConflictException);
      await services[0].cancel(artisan, id, { expectedStatus: 'CONFIRMED' });
      await expect(
        services[0].cancel(other, id, cancelDto),
      ).rejects.toMatchObject({ status: 404 });
      expect(await stock()).toEqual([5, 5]);
    });

    it('two buyers competing for the last item commit exactly one order and never negative stock', async () => {
      await clients[0].artwork.update({
        where: { id: fixture.artworkIds[0] },
        data: { stockQuantity: 1 },
      });
      const results = await overlapAtWorkshop([
        () =>
          services[0].create(fixture.buyerIds[0], request(), 'last-stock-a'),
        () =>
          services[1].create(fixture.buyerIds[1], request(), 'last-stock-b'),
      ]);
      const fulfilled = results.filter(
        (result) => result.status === 'fulfilled',
      );
      const rejected = results.filter((result) => result.status === 'rejected');
      expect(fulfilled).toHaveLength(1);
      expect(rejected).toHaveLength(1);
      expect(rejected[0].reason).toBeInstanceOf(ConflictException);
      expect(rejected[0].reason.getStatus()).toBe(409);
      expect(await stock()).toEqual([0, 5]);
      const orders = await clients[0].order.findMany({
        where: { workshopId: fixture.workshopId },
        include: { items: true },
      });
      expect(orders).toHaveLength(1);
      expect(orders[0].items).toHaveLength(1);
      expect(orders[0].totalAmount.toFixed(2)).toBe('280000.00');
    }, 15_000);

    it('identical concurrent idempotency requests return one order and decrement stock only once', async () => {
      const results = await overlapAtWorkshop([
        () =>
          services[0].create(fixture.buyerIds[0], request(), 'same-checkout'),
        () =>
          services[1].create(fixture.buyerIds[0], request(), 'same-checkout'),
      ]);
      expect(results.every((result) => result.status === 'fulfilled')).toBe(
        true,
      );
      const values = results.map((result) => {
        if (result.status !== 'fulfilled') throw result.reason;
        return result.value;
      });
      expect(values.filter((value) => value.created)).toHaveLength(1);
      expect(values[0].order.id).toBe(values[1].order.id);
      expect(await stock()).toEqual([4, 5]);
      expect(
        await clients[0].order.count({
          where: { workshopId: fixture.workshopId },
        }),
      ).toBe(1);
      expect(
        await clients[0].orderItem.count({
          where: { artworkId: fixture.artworkIds[0] },
        }),
      ).toBe(1);
      for (const { order } of values) {
        expect(order).not.toHaveProperty('idempotencyKey');
        expect(order).not.toHaveProperty('requestFingerprint');
      }
    }, 15_000);

    it('the same idempotency key with a different payload returns 409 without changing order or stock', async () => {
      const original = await services[0].create(
        fixture.buyerIds[0],
        request(),
        'payload-conflict',
      );
      await expect(
        services[1].create(
          fixture.buyerIds[0],
          { ...request(), deliveryAddress: 'A different address' },
          'payload-conflict',
        ),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(await stock()).toEqual([4, 5]);
      const orders = await clients[0].order.findMany({
        where: { workshopId: fixture.workshopId },
      });
      expect(orders).toHaveLength(1);
      expect(orders[0].id).toBe(original.order.id);
      expect(orders[0].deliveryAddress).toBe('Test delivery address');
    });

    it('different payloads racing on one idempotency key commit only the winning payload', async () => {
      const results = await overlapAtWorkshop([
        () =>
          services[0].create(fixture.buyerIds[0], request(), 'racing-payloads'),
        () =>
          services[1].create(
            fixture.buyerIds[0],
            request([{ artworkId: fixture.artworkIds[0], quantity: 2 }]),
            'racing-payloads',
          ),
      ]);
      const rejected = results.filter((result) => result.status === 'rejected');
      expect(
        results.filter((result) => result.status === 'fulfilled'),
      ).toHaveLength(1);
      expect(rejected).toHaveLength(1);
      expect(rejected[0].reason).toBeInstanceOf(ConflictException);
      const orders = await clients[0].order.findMany({
        where: { workshopId: fixture.workshopId },
        include: { items: true },
      });
      expect(orders).toHaveLength(1);
      expect(orders[0].items).toHaveLength(1);
      const [remaining] = await stock();
      expect(remaining).toBe(5 - orders[0].items[0].quantity);
    }, 15_000);

    it('an unavailable final item leaves no order, items, or partial stock decrement', async () => {
      await clients[0].artwork.update({
        where: { id: fixture.artworkIds[1] },
        data: { stockQuantity: 0 },
      });
      await expect(
        services[0].create(
          fixture.buyerIds[0],
          request(
            fixture.artworkIds.map((artworkId) => ({ artworkId, quantity: 1 })),
          ),
          'last-item-unavailable',
        ),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(await stock()).toEqual([5, 0]);
      await assertNoOrderCommitted();
    });

    it('a database failure inserting the final item rolls back the reserved order and all stock changes', async () => {
      await administrator!.query(`
        CREATE FUNCTION "${schemaName}".reject_final_order_item() RETURNS trigger
        LANGUAGE plpgsql AS $$
        BEGIN
          IF NEW.artwork_id::text = TG_ARGV[0] THEN
            RAISE EXCEPTION 'Injected final item failure' USING ERRCODE = '23514';
          END IF;
          RETURN NEW;
        END;
        $$;
        CREATE TRIGGER reject_final_order_item BEFORE INSERT ON "${schemaName}".order_items
          FOR EACH ROW EXECUTE FUNCTION "${schemaName}".reject_final_order_item('${fixture.artworkIds[1]}');
      `);
      try {
        await expect(
          services[0].create(
            fixture.buyerIds[0],
            request(
              fixture.artworkIds.map((artworkId) => ({
                artworkId,
                quantity: 1,
              })),
            ),
            'final-item-db-failure',
          ),
        ).rejects.toThrow();
        expect(await stock()).toEqual([5, 5]);
        await assertNoOrderCommitted();
      } finally {
        await administrator!.query(`
          DROP TRIGGER reject_final_order_item ON "${schemaName}".order_items;
          DROP FUNCTION "${schemaName}".reject_final_order_item();
        `);
      }
    });
  },
);
