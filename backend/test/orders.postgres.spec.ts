import { randomUUID } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import http from 'supertest';
import { ordersHttpApp } from './orders-http-app.js';
import { hashPassword } from '../src/common/utils/password.util.js';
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
      target?: string | { rfqId: string },
    ): Promise<PromiseSettledResult<T>[]> {
      const orderId = typeof target === 'string' ? target : undefined;
      const rfqId = typeof target === 'object' ? target.rfqId : undefined;
      const locker = await controlPool!.connect();
      let completion: Promise<PromiseSettledResult<T>[]> | undefined;
      let barrierError: unknown;
      try {
        await locker.query('BEGIN');
        await locker.query(
          rfqId
            ? `SELECT id FROM "${schemaName}".rfqs WHERE id = $1::uuid FOR UPDATE`
            : orderId
              ? `SELECT id FROM "${schemaName}".orders WHERE id = $1::uuid FOR UPDATE`
              : `SELECT id FROM "${schemaName}".workshops WHERE id = $1::uuid FOR NO KEY UPDATE`,
          [rfqId ?? orderId ?? fixture.workshopId],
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

    describe('purchase over HTTP with authenticated accounts', () => {
      const apps: Awaited<ReturnType<typeof ordersHttpApp>>[] = [];
      const password = randomUUID();
      let passwordHash: string;
      let a: string, b: string, owner: string;
      beforeAll(async () => {
        const secret = randomUUID();
        passwordHash = await hashPassword(password);
        for (const [i, client] of clients.entries())
          apps.push(await ordersHttpApp(client, services[i], secret));
      }, 15000);
      afterAll(async () => {
        await Promise.all(apps.map((app) => app.close()));
      });
      const api = (i: number) => http(apps[i].getHttpServer());
      async function login(id: string): Promise<string> {
        const res = await api(0)
          .post('/api/auth/login')
          .send({ email: id + '@orders-test.invalid', password })
          .expect(200);
        expect(res.body.user.id).toBe(id);
        return 'Bearer ' + res.body.accessToken;
      }
      beforeEach(async () => {
        const ids = [...fixture.buyerIds, fixture.artisanId];
        await clients[0].user.updateMany({
          where: { id: { in: ids } },
          data: { passwordHash },
        });
        [a, b, owner] = await Promise.all(ids.map(login));
      });
      const checkout = (
        i: number,
        token: string,
        key: string,
        body = request(),
      ) =>
        api(i)
          .post('/api/orders')
          .set('Authorization', token)
          .set('Idempotency-Key', key)
          .send(body);
      const action = (i: number, id: string, step: string, body: object = {}) =>
        api(i)
          .post('/api/artisan/orders/' + id + '/' + step)
          .set('Authorization', owner)
          .send(body);
      async function race(
        first: http.Test,
        second: http.Test,
        target?: string | { rfqId: string },
      ) {
        const results = await overlapAtWorkshop<http.Response>(
          [async () => first, async () => second],
          target,
        );
        return results.map((r) => {
          if (r.status === 'rejected') throw r.reason;
          return r.value;
        });
      }
      async function audit(
        count: number,
        expected: number[],
        initial = [5, 5],
      ) {
        const orders = await clients[0].order.findMany({
          where: { workshopId: fixture.workshopId },
          include: { items: true },
        });
        expect(orders).toHaveLength(count);
        expect(
          new Set(orders.map((o) => o.buyerId + '/' + o.idempotencyKey)).size,
        ).toBe(count);
        const reserved = orders
          .filter((o) => o.status !== 'CANCELLED')
          .flatMap((o) => o.items);
        const remaining = await stock();
        expect(remaining).toEqual(expected);
        for (const [i, id] of fixture.artworkIds.entries()) {
          const sold = reserved
            .filter((item) => item.artworkId === id)
            .reduce((n, item) => n + item.quantity, 0);
          expect(remaining[i]).toBeGreaterThanOrEqual(0);
          expect(remaining[i] + sold).toBe(initial[i]);
        }
      }
      describe('RFQ send', () => {
        let id: string;
        let path: string;
        let selected: string[];
        const send = (
          i = 0,
          body: object = { version: 0, workshopIds: selected },
          token = a,
        ) =>
          api(i)
            .post(path + '/send')
            .set('Authorization', token)
            .send(body);
        const state = () =>
          clients[0].rfq.findUniqueOrThrow({
            where: { id },
            include: { invitations: true },
          });
        beforeEach(async () => {
          const res = await api(0)
            .post('/api/rfqs')
            .set('Authorization', a)
            .send({
              title: 'Tranh tặng khách',
              quantity: 30,
              artworkId: fixture.artworkIds[0],
            })
            .expect(201);
          id = res.body.id;
          path = '/api/rfqs/' + id;
          selected = [fixture.workshopId];
        });
        it('rolls back invitations when the final status update cannot be applied', async () => {
          // Suppress the update only if the preceding insert is visible in the transaction.
          await administrator!.query(`
            CREATE FUNCTION reject_sent() RETURNS trigger LANGUAGE plpgsql AS $$
            BEGIN
              IF NEW.status = 'SENT' AND EXISTS (
                SELECT 1 FROM rfq_invitations WHERE rfq_id = NEW.id
              ) THEN RETURN NULL; END IF;
              RETURN NEW;
            END;
            $$;
            CREATE TRIGGER reject_sent BEFORE UPDATE ON rfqs
            FOR EACH ROW EXECUTE FUNCTION reject_sent();
          `);
          try {
            await send().expect(409);
            expect(await state()).toMatchObject({
              status: 'DRAFT',
              version: 0,
              sentAt: null,
              invitations: [],
            });
          } finally {
            await administrator!.query(
              'DROP TRIGGER reject_sent ON rfqs; DROP FUNCTION reject_sent();',
            );
          }
          await send().expect(201);
          expect((await state()).invitations).toHaveLength(1);
        });

        it('auto-selects published workshops for a draft without artwork and excludes locked owners', async () => {
          const peer = await createPeer(randomUUID());
          await api(0)
            .patch(path)
            .set('Authorization', a)
            .send({ version: 0, artworkId: null })
            .expect(200);
          await clients[0].user.update({
            where: { id: fixture.artisanId },
            data: { status: 'LOCKED' },
          });
          await send(0, { version: 1, workshopIds: selected }).expect(400);
          await send(0, { version: 1 }).expect(201);
          const saved = await state();
          expect(saved.artworkId).toBeNull();
          expect(saved.invitations.map((i) => i.workshopId)).toContain(peer.id);
          expect(saved.invitations.map((i) => i.workshopId)).not.toContain(
            fixture.workshopId,
          );
        });

        it('checks roles, ownership, recipient eligibility and versions before delivery', async () => {
          const body = { version: 0, workshopIds: selected };
          await api(0)
            .post(path + '/send')
            .send(body)
            .expect(401);
          await send(0, body, owner).expect(403);
          await send(0, body, b).expect(404);
          await send(0, { version: 1 }).expect(409);
          for (const workshopIds of [
            null,
            [],
            [...selected, selected[0].toUpperCase()],
            [...selected, randomUUID()],
          ]) {
            await send(0, { version: 0, workshopIds }).expect(400);
          }
          await clients[0].workshop.update({
            where: { id: fixture.workshopId },
            data: { approvalStatus: 'PENDING' },
          });
          await send().expect(400);
          await send(0, { version: 0 }).expect(409);
          expect(await state()).toMatchObject({
            status: 'DRAFT',
            version: 0,
            sentAt: null,
            invitations: [],
          });
        });
        describe('bids', () => {
          const quote = {
            unitPrice: 25000.25,
            offeredQuantity: 15,
            leadDays: 5,
            message: 'In thủ công',
          };
          const submit = (i = 0, token = owner, body: object = quote) =>
            api(i)
              .post(path + '/bids')
              .set('Authorization', token)
              .send(body);
          const withdraw = (bidId: string, i = 0, token = owner) =>
            api(i)
              .patch('/api/bids/' + bidId + '/withdraw')
              .set('Authorization', token);
          const bids = () => clients[0].bid.findMany({ where: { rfqId: id } });
          const statuses = (results: http.Response[]) =>
            results.map((r) => r.status).sort((x, y) => x - y);
          async function inviteBoth() {
            const peer = await createPeer(randomUUID());
            await send(0, {
              version: 0,
              workshopIds: [fixture.workshopId, peer.id],
            }).expect(201);
            return login(peer.ownerId);
          }
          it('allows only invited eligible artisans, validates inputs and protects other workshops', async () => {
            const peer = await createPeer(randomUUID());
            const outsider = await login(peer.ownerId);
            await send().expect(201);
            await api(0)
              .post(path + '/bids')
              .send(quote)
              .expect(401);
            await submit(0, a).expect(403);
            await submit(1, outsider).expect(403);
            for (const extra of [
              { workshopId: peer.id },
              { version: 1 },
              { unitPrice: 0.001 },
              { unitPrice: 1e12 },
              { unitPrice: false },
              { leadDays: 0 },
              { offeredQuantity: 2147483648 },
            ]) {
              await submit(0, owner, { ...quote, ...extra }).expect(400);
            }
            await clients[0].workshop.update({
              where: { id: fixture.workshopId },
              data: { approvalStatus: 'PENDING' },
            });
            await submit().expect(403);
            await clients[0].workshop.update({
              where: { id: fixture.workshopId },
              data: { approvalStatus: 'APPROVED' },
            });
            expect(await bids()).toHaveLength(0);
            expect(await state()).toMatchObject({ status: 'SENT', version: 1 });
            const res = await submit().expect(201);
            expect(res.body).toMatchObject({
              rfqId: id,
              workshopId: fixture.workshopId,
              status: 'SUBMITTED',
              unitPrice: '25000.25',
            });
            await withdraw(res.body.id, 1, outsider).expect(404);
            await withdraw(res.body.id, 0, a).expect(403);
            await withdraw(res.body.id)
              .send({ status: 'ACCEPTED' })
              .expect(400);
            expect(await state()).toMatchObject({
              status: 'BIDDING',
              version: 2,
            });
          });
          it('commits a single submission and a single withdrawal under duplicate requests', async () => {
            await send().expect(201);
            const sent = await race(submit(), submit(1), { rfqId: id });
            expect(statuses(sent)).toEqual([201, 409]);
            expect(await state()).toMatchObject({
              status: 'BIDDING',
              version: 2,
            });
            const [bid] = await bids();
            const removed = await race(withdraw(bid.id), withdraw(bid.id, 1), {
              rfqId: id,
            });
            expect(statuses(removed)).toEqual([200, 409]);
            const revised = { ...quote, offeredQuantity: 20, unitPrice: 12345 };
            const replay = await race(
              submit(0, owner, revised),
              submit(1, owner, revised),
              { rfqId: id },
            );
            expect(statuses(replay)).toEqual([201, 409]);
            expect(await bids()).toMatchObject([
              { id: bid.id, status: 'SUBMITTED', offeredQuantity: 20 },
            ]);
            expect(await state()).toMatchObject({
              status: 'BIDDING',
              version: 4,
            });
          }, 15000);
          it('keeps both simultaneous bids and increments version once per workshop', async () => {
            const other = await inviteBoth();
            expect(
              statuses(await race(submit(), submit(1, other), { rfqId: id })),
            ).toEqual([201, 201]);
            expect(await state()).toMatchObject({
              status: 'BIDDING',
              version: 3,
            });
            const all = await api(0)
              .get(path + '/bids')
              .set('Authorization', a)
              .expect(200);
            expect(all.body).toHaveLength(2);
            await api(0)
              .get(path + '/bids')
              .set('Authorization', b)
              .expect(404);
            const mine = await api(1)
              .get('/api/bids/mine')
              .set('Authorization', owner)
              .expect(200);
            expect(mine.body.items).toMatchObject([
              { workshopId: fixture.workshopId },
            ]);
            await withdraw(mine.body.items[0].id, 1, other).expect(404);
          }, 15000);
          it('serializes a new bid with another workshop withdrawing', async () => {
            const other = await inviteBoth();
            const first = await submit().expect(201);
            expect(
              statuses(
                await race(withdraw(first.body.id), submit(1, other), {
                  rfqId: id,
                }),
              ),
            ).toEqual([200, 201]);
            expect((await bids()).map((row) => row.status).sort()).toEqual([
              'SUBMITTED',
              'WITHDRAWN',
            ]);
            expect(await state()).toMatchObject({
              status: 'BIDDING',
              version: 4,
            });
          }, 15000);
          it.each(['submit', 'withdraw'])(
            'serializes %s against cancellation',
            async (mode) => {
              await send().expect(201);
              const first =
                mode === 'withdraw' ? await submit().expect(201) : null;
              const version = first ? 2 : 1;
              const cancel = api(1)
                .patch(path + '/status')
                .set('Authorization', a)
                .send({ version, status: 'CANCELLED' });
              const [mutation, cancellation] = await race(
                first ? withdraw(first.body.id) : submit(),
                cancel,
                { rfqId: id },
              );
              const cancelled = cancellation.status === 200;
              expect(cancellation.status).toBe(cancelled ? 200 : 409);
              expect(mutation.status).toBe(cancelled ? 409 : first ? 200 : 201);
              expect(await state()).toMatchObject({
                status: cancelled ? 'CANCELLED' : 'BIDDING',
                version: version + 1,
              });
              expect((await bids()).map((row) => row.status)).toEqual(
                first
                  ? [cancelled ? 'CANCELLED' : 'WITHDRAWN']
                  : cancelled
                    ? []
                    : ['SUBMITTED'],
              );
            },
            15000,
          );
          it.each(['submit', 'withdraw'])(
            'rolls back %s when the RFQ version update fails',
            async (mode) => {
              await send().expect(201);
              const first =
                mode === 'withdraw' ? await submit().expect(201) : null;
              const before = await state();
              const previous = await bids();
              // Only suppress the parent update after the child mutation has happened.
              await administrator!.query(`
              CREATE FUNCTION reject_bid_version() RETURNS trigger LANGUAGE plpgsql AS $$
              BEGIN
                IF EXISTS (SELECT 1 FROM bids WHERE rfq_id = NEW.id AND status::text = TG_ARGV[0])
                THEN RETURN NULL; END IF;
                RETURN NEW;
              END;
              $$;
              CREATE TRIGGER reject_bid_version BEFORE UPDATE ON rfqs
              FOR EACH ROW EXECUTE FUNCTION reject_bid_version('${first ? 'WITHDRAWN' : 'SUBMITTED'}');
            `);
              try {
                await (first ? withdraw(first.body.id) : submit()).expect(409);
                expect(await state()).toEqual(before);
                expect(await bids()).toEqual(previous);
              } finally {
                await administrator!.query(
                  'DROP TRIGGER reject_bid_version ON rfqs; DROP FUNCTION reject_bid_version();',
                );
              }
            },
          );
          describe('allocation acceptance', () => {
            let other: string;
            let left: string;
            let right: string;
            const item = (bidId: string, allocatedQuantity = 30) => ({
              bidId,
              allocatedQuantity,
            });
            let adminToken: string;
            beforeAll(async () => {
              const id = randomUUID();
              await clients[0].user.create({
                data: {
                  id,
                  email: id + '@orders-test.invalid',
                  role: 'ADMIN',
                  fullName: 'Admin',
                  passwordHash,
                },
              });
              adminToken = await login(id);
            });
            const accept = (
              items: { bidId: string }[],
              i = 0,
              version = 3,
              token = a,
            ) =>
              api(i)
                .post(path + '/accept')
                .set('Authorization', token)
                .send({ version, bidIds: items.map((x) => x.bidId) });
            const allocate = (items: unknown, version = 4, token = a, i = 0) =>
              api(i)
                .post(path + '/assignments')
                .set('Authorization', token)
                .send({ version, items });
            const assigned = () =>
              clients[0].orderAllocation.findMany({
                where: { bid: { rfqId: id } },
                select: { bidId: true, allocatedQuantity: true, status: true },
              });
            const list = (token: string) =>
              api(0)
                .get(path + '/allocations')
                .set('Authorization', token);
            beforeEach(async () => {
              other = await inviteBoth();
              const offer = { ...quote, offeredQuantity: 30 };
              left = (await submit(0, owner, offer).expect(201)).body.id;
              right = (await submit(1, other, offer).expect(201)).body.id;
            });
            const start = (items: unknown, version = 4, token = a) =>
              api(0)
                .post(path + '/allocations')
                .set('Authorization', token)
                .send({ version, items });
            it('lets the buyer or an admin revise the selection and checks eligibility again at production', async () => {
              const select = (version: number, bidId: string, token = a) =>
                api(0)
                  .put(path + '/selection')
                  .set('Authorization', token)
                  .send({ version, items: [item(bidId)] });
              await select(3, left, b).expect(403);
              await select(3, left, adminToken).expect(200);
              await select(3, right).expect(409);
              await select(4, right).expect(200);
              expect(await assigned()).toMatchObject([item(right)]);
              const workshop = (
                await clients[0].bid.findUniqueOrThrow({ where: { id: right } })
              ).workshopId;
              await clients[0].workshop.update({
                where: { id: workshop },
                data: { approvalStatus: 'REJECTED' },
              });
              await api(0)
                .patch(path + '/status')
                .set('Authorization', a)
                .send({ version: 5, status: 'IN_PRODUCTION' })
                .expect(409);
              await select(5, right).expect(409);
              await select(5, left).expect(200);
              await api(0)
                .patch(path + '/status')
                .set('Authorization', a)
                .send({ version: 6, status: 'IN_PRODUCTION' })
                .expect(200);
              await select(7, left).expect(409);
            });
            it('blocks assignment after an accepted artisan is locked', async () => {
              await accept([item(left)]).expect(201);
              await clients[0].user.update({
                where: { id: fixture.artisanId },
                data: { status: 'LOCKED' },
              });
              await allocate([item(left)]).expect(409);
              await start([
                { workshopId: fixture.workshopId, allocatedQuantity: 30 },
              ]).expect(409);
              expect(await assigned()).toEqual([]);
            });
            it('rejects a workshop whose quotation was rejected for this RFQ', async () => {
              await accept([item(left)]).expect(201);
              const rejected = await clients[0].bid.findUniqueOrThrow({
                where: { id: right },
              });
              expect(rejected.status).toBe('REJECTED');
              await start([
                { workshopId: rejected.workshopId, allocatedQuantity: 30 },
              ]).expect(400);
              expect(await assigned()).toEqual([]);
              expect(await state()).toMatchObject({
                status: 'ACCEPTED',
                version: 4,
              });
            });
            it('rolls back both workshop allocations when starting production fails', async () => {
              await accept([item(left), item(right)]).expect(201);
              const split = (await bids()).map(({ workshopId }) => ({
                workshopId,
                allocatedQuantity: 15,
              }));
              await administrator!.query(`
                CREATE FUNCTION skip_production() RETURNS trigger LANGUAGE plpgsql AS $$
                BEGIN
                  IF NEW.status = 'IN_PRODUCTION' THEN RETURN NULL; END IF;
                  RETURN NEW;
                END;
                $$;
                CREATE TRIGGER skip_production BEFORE UPDATE ON rfqs
                FOR EACH ROW EXECUTE FUNCTION skip_production();
              `);
              try {
                await start(split).expect(409);
                expect(await assigned()).toEqual([]);
                expect(await state()).toMatchObject({
                  status: 'ACCEPTED',
                  version: 4,
                });
              } finally {
                await administrator!.query(
                  'DROP TRIGGER skip_production ON rfqs; DROP FUNCTION skip_production();',
                );
              }
              await start(split).expect(201);
            });
            it('allocates by workshop and starts production atomically', async () => {
              const peer = await clients[0].bid.findUniqueOrThrow({
                where: { id: right },
              });
              const first = {
                workshopId: fixture.workshopId,
                allocatedQuantity: 12,
              };
              const second = {
                workshopId: peer.workshopId,
                allocatedQuantity: 18,
              };
              const split = [second, first];
              await start(split, 3).expect(409);
              await clients[0].bid.update({
                where: { id: left },
                data: { offeredQuantity: 12 },
              });
              await accept([item(left), item(right)]).expect(201);
              await start(split, 4, adminToken).expect(403);
              await start(split, 4, b).expect(403);
              await start(split, 3).expect(409);
              for (const invalid of [
                [],
                [first, first],
                [first, { ...second, workshopId: randomUUID() }],
                [first, { ...second, allocatedQuantity: 17 }],
                [first, { ...second, allocatedQuantity: 19 }],
                [
                  { ...first, allocatedQuantity: 13 },
                  { ...second, allocatedQuantity: 17 },
                ],
                [
                  { ...first, allocatedQuantity: 0 },
                  { ...second, allocatedQuantity: 30 },
                ],
                [{ ...second, allocatedQuantity: 30 }],
              ])
                await start(invalid).expect(400);
              expect(await assigned()).toEqual([]);
              expect(await state()).toMatchObject({
                status: 'ACCEPTED',
                version: 4,
              });

              const result = await start(split).expect(201);
              expect(result.body).toMatchObject({
                id,
                version: 5,
                status: 'IN_PRODUCTION',
              });
              expect(await state()).toMatchObject({
                status: 'IN_PRODUCTION',
                version: 5,
              });
              expect(await assigned()).toEqual(
                expect.arrayContaining([
                  { ...item(left, 12), status: 'IN_PRODUCTION' },
                  { ...item(right, 18), status: 'IN_PRODUCTION' },
                ]),
              );
              await start(split, 5).expect(409);
            });
            describe('production progress', () => {
              let first: string, second: string;
              const change = (
                status: string,
                version: number,
                i = 0,
                token = a,
              ) =>
                api(i)
                  .patch(path + '/status')
                  .set('Authorization', token)
                  .send({ version, status });
              const progress = (
                allocationId: string,
                token = owner,
                i = 0,
                status = 'COMPLETED',
              ) =>
                api(i)
                  .patch('/api/allocations/' + allocationId + '/status')
                  .set('Authorization', token)
                  .send({ status });
              async function check(
                parent: string,
                version: number,
                one: string,
                two = one,
              ) {
                const saved = await state();
                expect(saved).toMatchObject({ status: parent, version });
                expect(Boolean(saved.deliveredAt)).toBe(parent === 'DELIVERED');
                expect(await assigned()).toEqual(
                  expect.arrayContaining([
                    { ...item(left, 12), status: one },
                    { ...item(right, 18), status: two },
                  ]),
                );
              }
              beforeEach(async () => {
                await accept([item(left, 12), item(right, 18)]).expect(201);
                await allocate([item(left, 12), item(right, 18)]).expect(201);
                first = (await list(owner).expect(200)).body[0].id;
                second = (await list(other).expect(200)).body[0].id;
              });
              it('POST complete confirms delivery only once after all workshops finish', async () => {
                const complete = (version: number, token = a, i = 0) =>
                  api(i)
                    .post(path + '/complete')
                    .set('Authorization', token)
                    .send({ version });
                await complete(5).expect(409);
                await change('IN_PRODUCTION', 5).expect(200);
                await progress(first).expect(200);
                await complete(7).expect(409);
                await check('IN_PRODUCTION', 7, 'COMPLETED', 'IN_PRODUCTION');
                await progress(second, other).expect(200);
                await complete(8, owner).expect(403);
                await complete(8, adminToken).expect(403);
                await complete(8, b).expect(403);
                await complete(7).expect(409);
                const results = await race(complete(8), complete(8, a, 1), {
                  rfqId: id,
                });
                expect(statuses(results)).toEqual([200, 409]);
                await check('DELIVERED', 9, 'COMPLETED');
                const delivered = await state();
                await complete(9).expect(409);
                expect(await state()).toEqual(delivered);
              }, 15000);
              it('limits access, starts all work, and requires explicit delivery after all workshops complete', async () => {
                await change('IN_PRODUCTION', 5, 0, b).expect(403);
                await change('IN_PRODUCTION', 5, 0, owner).expect(403);
                await change('IN_PRODUCTION', 3).expect(409);
                await change('DELIVERED', 5).expect(409);
                await progress(first).expect(409);
                await check('ACCEPTED', 5, 'ASSIGNED');
                await change('IN_PRODUCTION', 5).expect(200);
                await check('IN_PRODUCTION', 6, 'IN_PRODUCTION');
                await change('CANCELLED', 6).expect(409);
                await progress(first, a).expect(403);
                await progress(first, other).expect(404);
                await progress(first, owner, 0, 'CANCELLED').expect(400);
                await progress(first, owner, 0, 'IN_PRODUCTION').expect(409);
                const done = await progress(first).expect(200);
                expect(done.body).toMatchObject({
                  id: first,
                  status: 'COMPLETED',
                  allocatedQuantity: 12,
                });
                await progress(first, owner, 0, 'IN_PRODUCTION').expect(409);
                await change('DELIVERED', 7).expect(409);
                await check('IN_PRODUCTION', 7, 'COMPLETED', 'IN_PRODUCTION');
                await progress(second, other).expect(200);
                await check('IN_PRODUCTION', 8, 'COMPLETED');
                await change('DELIVERED', 7).expect(409);
                await change('DELIVERED', 8).expect(200);
                await progress(first).expect(409);
                await change('DELIVERED', 9).expect(409);
                await check('DELIVERED', 9, 'COMPLETED');
              });
              it('retains both completions and accepts only one concurrent delivery', async () => {
                await change('IN_PRODUCTION', 5).expect(200);
                expect(
                  statuses(
                    await race(progress(first), progress(second, other, 1), {
                      rfqId: id,
                    }),
                  ),
                ).toEqual([200, 200]);
                await check('IN_PRODUCTION', 8, 'COMPLETED');
                expect(
                  statuses(
                    await race(
                      change('DELIVERED', 8),
                      change('DELIVERED', 8, 1),
                      { rfqId: id },
                    ),
                  ),
                ).toEqual([200, 409]);
                await check('DELIVERED', 9, 'COMPLETED');
              }, 15000);
              it('serializes duplicate completion and the final completion against stale delivery', async () => {
                await change('IN_PRODUCTION', 5).expect(200);
                expect(
                  statuses(
                    await race(progress(first), progress(first, owner, 1), {
                      rfqId: id,
                    }),
                  ),
                ).toEqual([200, 409]);
                await check('IN_PRODUCTION', 7, 'COMPLETED', 'IN_PRODUCTION');
                const [last, delivery] = await race(
                  progress(second, other),
                  change('DELIVERED', 7, 1),
                  { rfqId: id },
                );
                expect([last.status, delivery.status]).toEqual([200, 409]);
                await check('IN_PRODUCTION', 8, 'COMPLETED');
              }, 15000);
              it('serializes buyer production start against admin cancellation', async () => {
                const admin = randomUUID();
                await clients[0].user.create({
                  data: {
                    id: admin,
                    email: admin + '@orders-test.invalid',
                    passwordHash,
                    fullName: 'Test admin',
                    role: 'ADMIN',
                    status: 'ACTIVE',
                  },
                });
                const token = await login(admin);
                const results = await race(
                  change('IN_PRODUCTION', 5),
                  change('CANCELLED', 5, 1, token),
                  { rfqId: id },
                );
                expect(statuses(results)).toEqual([200, 409]);
                const status =
                  results[0].status === 200 ? 'IN_PRODUCTION' : 'CANCELLED';
                await check(status, 6, status);
              }, 15000);
              it('cancels assigned work and blocks updates after cancellation', async () => {
                await change('CANCELLED', 5).expect(200);
                await progress(first).expect(409);
                await change('IN_PRODUCTION', 6).expect(409);
                await check('CANCELLED', 6, 'CANCELLED');
                expect(
                  (await bids()).every((bid) => bid.status === 'CANCELLED'),
                ).toBe(true);
              });
              it('prevents delivery if an accepted workshop has lost its allocation', async () => {
                await change('IN_PRODUCTION', 5).expect(200);
                await progress(first).expect(200);
                await clients[0].orderAllocation.delete({
                  where: { id: second },
                });
                await change('DELIVERED', 7).expect(409);
                expect(await state()).toMatchObject({
                  status: 'IN_PRODUCTION',
                  version: 7,
                  deliveredAt: null,
                });
              });
              it('supports legacy assigned work only while the RFQ is in production', async () => {
                await clients[0].rfq.update({
                  where: { id },
                  data: { status: 'IN_PRODUCTION', version: 6 },
                });
                await progress(first).expect(409);
                await progress(first, owner, 0, 'IN_PRODUCTION').expect(200);
                await progress(first).expect(200);
                await check('IN_PRODUCTION', 8, 'COMPLETED', 'ASSIGNED');
              });
              it.each(['buyer', 'artisan'])(
                'rolls back %s updates when the RFQ update fails',
                async (actor) => {
                  if (actor === 'artisan')
                    await change('IN_PRODUCTION', 5).expect(200);
                  await administrator!.query(`
                  CREATE FUNCTION reject_progress() RETURNS trigger LANGUAGE plpgsql AS $$
                  BEGIN RETURN NULL; END; $$;
                  CREATE TRIGGER reject_progress BEFORE UPDATE ON rfqs
                  FOR EACH ROW EXECUTE FUNCTION reject_progress();
                `);
                  try {
                    if (actor === 'artisan') {
                      await progress(first).expect(409);
                      await check('IN_PRODUCTION', 6, 'IN_PRODUCTION');
                    } else {
                      await change('IN_PRODUCTION', 5).expect(409);
                      await change('CANCELLED', 5).expect(409);
                      await check('ACCEPTED', 5, 'ASSIGNED');
                    }
                  } finally {
                    await administrator!.query(
                      'DROP TRIGGER reject_progress ON rfqs; DROP FUNCTION reject_progress();',
                    );
                  }
                },
              );
            });
            it('splits the exact quantity, protects workshop visibility and rejects replay', async () => {
              const split = [item(left, 12), item(right, 18)];
              const res = await accept(split).expect(201);
              expect(res.body).toMatchObject({
                id,
                status: 'ACCEPTED',
                acceptedAt: expect.any(String),
                version: 4,
              });
              expect(await assigned()).toEqual([]);
              await allocate(split).expect(201);
              expect(await assigned()).toEqual(
                expect.arrayContaining(
                  split.map((line) => ({ ...line, status: 'ASSIGNED' })),
                ),
              );
              expect(
                (await bids()).every((bid) => bid.status === 'ACCEPTED'),
              ).toBe(true);
              expect((await list(a).expect(200)).body).toHaveLength(2);
              expect((await list(owner).expect(200)).body).toMatchObject([
                split[0],
              ]);
              expect((await list(other).expect(200)).body).toMatchObject([
                split[1],
              ]);
              await list(b).expect(403);
              await accept(split).expect(409);
              await accept(split, 0, 4).expect(409);
              await withdraw(left).expect(409);
              expect(await assigned()).toHaveLength(2);
              expect((await state()).version).toBe(5);
            });
            it('rejects wrong actors, stale versions and malformed or inaccurate splits without writes', async () => {
              await api(0)
                .post(path + '/accept')
                .send({ version: 3, items: [item(left)] })
                .expect(401);
              await accept([item(left)], 0, 3, owner).expect(403);
              await accept([item(left)], 0, 3, b).expect(404);
              await accept([item(left)], 0, 2).expect(409);
              await accept([item(left), item(left.toUpperCase())]).expect(400);
              await accept([item(randomUUID())]).expect(400);
              await clients[0].bid.update({
                where: { id: left },
                data: { offeredQuantity: 10 },
              });
              await accept([item(left)]).expect(400);
              await accept([item(left), item(right)]).expect(201);
              await allocate(
                [item(left, 10), item(right, 20)],
                4,
                adminToken,
              ).expect(403);
              await allocate([item(left, 10), item(right, 20)], 3).expect(409);
              for (const bad of [
                [],
                [null],
                [[item(left)]],
                [item(left, 0)],
                [item(left, -1)],
                [item(right, 1.5)],
                [item(right, 29)],
                [item(right, 30)],
                [item(left, 10), item(right, 21)],
                [item(left, 10), item(left.toUpperCase(), 20)],
                [item(randomUUID())],
                [item(left, 11), item(right, 19)],
              ])
                await allocate(bad).expect(400);
              expect(await assigned()).toHaveLength(0);
              expect(await state()).toMatchObject({
                status: 'ACCEPTED',
                version: 4,
              });
              expect(
                (await bids()).every((bid) => bid.status === 'ACCEPTED'),
              ).toBe(true);
            });
            it('rejects a real bid belonging to a different RFQ', async () => {
              const draft = await api(0)
                .post('/api/rfqs')
                .set('Authorization', a)
                .send({ title: 'Một đơn khác', quantity: 30 })
                .expect(201);
              const url = '/api/rfqs/' + draft.body.id;
              await api(0)
                .post(url + '/send')
                .set('Authorization', a)
                .send({ version: 0, workshopIds: selected })
                .expect(201);
              const foreign = await api(1)
                .post(url + '/bids')
                .set('Authorization', owner)
                .send({ ...quote, offeredQuantity: 30 })
                .expect(201);
              await accept([item(foreign.body.id)]).expect(400);
              expect(await assigned()).toHaveLength(0);
              expect((await state()).version).toBe(3);
            });
            it('preserves withdrawn bids and excludes them from selection even with the latest version', async () => {
              await withdraw(right, 1, other).expect(200);
              await accept([item(right)], 0, 4).expect(409);
              await accept([item(left)], 0, 4).expect(201);
              expect(await bids()).toEqual(
                expect.arrayContaining([
                  expect.objectContaining({ id: left, status: 'ACCEPTED' }),
                  expect.objectContaining({ id: right, status: 'WITHDRAWN' }),
                ]),
              );
              expect((await list(other).expect(200)).body).toEqual([]);
              await allocate([item(left)], 5).expect(201);
              expect(await assigned()).toMatchObject([item(left)]);
            });
            it.each(['same', 'different'])(
              'commits only one allocation plan with %s concurrent selections',
              async (mode) => {
                const responses = await race(
                  accept([item(left)]),
                  accept([item(mode === 'same' ? left : right)], 1),
                  { rfqId: id },
                );
                expect(statuses(responses)).toEqual([201, 409]);
                const winner =
                  responses[0].status === 201 || mode === 'same' ? left : right;
                expect(await assigned()).toEqual([]);
                const plans = await race(
                  allocate([item(winner)]),
                  allocate([item(winner)], 4, a, 1),
                  { rfqId: id },
                );
                expect(statuses(plans)).toEqual([201, 409]);
                expect(await assigned()).toEqual([
                  { ...item(winner), status: 'ASSIGNED' },
                ]);
                expect(await state()).toMatchObject({
                  status: 'ACCEPTED',
                  version: 5,
                });
                for (const bid of await bids())
                  expect(bid.status).toBe(
                    bid.id === winner ? 'ACCEPTED' : 'REJECTED',
                  );
              },
              15000,
            );
            it('serializes a split against withdrawal without assigning a partial order', async () => {
              const [accepted, removed] = await race(
                accept([item(left, 15), item(right, 15)]),
                withdraw(right, 1, other),
                { rfqId: id },
              );
              const won = accepted.status === 201;
              expect(accepted.status).toBe(won ? 201 : 409);
              expect(removed.status).toBe(won ? 409 : 200);
              expect(await state()).toMatchObject({
                status: won ? 'ACCEPTED' : 'BIDDING',
                version: 4,
              });
              expect(await assigned()).toEqual([]);
              if (won)
                await allocate([item(left, 15), item(right, 15)]).expect(201);
              const rows = await assigned();
              expect(rows).toHaveLength(won ? 2 : 0);
              expect(
                rows.reduce((sum, row) => sum + row.allocatedQuantity, 0),
              ).toBe(won ? 30 : 0);
              for (const bid of await bids())
                expect(bid.status).toBe(
                  won
                    ? 'ACCEPTED'
                    : bid.id === right
                      ? 'WITHDRAWN'
                      : 'SUBMITTED',
                );
            }, 15000);
            it('preserves accepted bids but rolls back all assignments if the last line cannot be inserted', async () => {
              await administrator!.query(`
                CREATE FUNCTION skip_allocation() RETURNS trigger LANGUAGE plpgsql AS $$
                BEGIN
                  IF NEW.bid_id::text = TG_ARGV[0] THEN RETURN NULL; END IF;
                  RETURN NEW;
                END;
                $$;
                CREATE TRIGGER skip_allocation BEFORE INSERT ON order_allocations
                FOR EACH ROW EXECUTE FUNCTION skip_allocation('${right}');
              `);
              try {
                await accept([item(left), item(right)]).expect(201);
                await allocate([item(left, 15), item(right, 15)]).expect(409);
                expect(await assigned()).toEqual([]);
                expect(await state()).toMatchObject({
                  version: 4,
                  status: 'ACCEPTED',
                  acceptedAt: expect.any(Date),
                });
                expect(
                  (await bids()).every((bid) => bid.status === 'ACCEPTED'),
                ).toBe(true);
              } finally {
                await administrator!.query(
                  'DROP TRIGGER skip_allocation ON order_allocations; DROP FUNCTION skip_allocation();',
                );
              }
            });
          });
          it('blocks withdrawal after acceptance even if a bid still appears submitted', async () => {
            await send().expect(201);
            const first = await submit().expect(201);
            await clients[0].rfq.update({
              where: { id },
              data: { status: 'ACCEPTED', version: { increment: 1 } },
            });
            await withdraw(first.body.id).expect(409);
            await submit().expect(409);
            expect(await state()).toMatchObject({
              status: 'ACCEPTED',
              version: 3,
            });
            expect(await bids()).toMatchObject([{ status: 'SUBMITTED' }]);
          });
        });
        function createPeer(theme: string) {
          const ownerId = randomUUID();
          return clients[0].workshop.create({
            data: {
              name: 'Peer',
              slug: randomUUID(),
              approvalStatus: 'APPROVED',
              owner: {
                create: {
                  id: ownerId,
                  email: ownerId + '@orders-test.invalid',
                  fullName: 'Peer',
                  passwordHash,
                  role: 'ARTISAN',
                  status: 'ACTIVE',
                },
              },
              artworks: {
                create: {
                  slug: randomUUID(),
                  title: 'Tranh',
                  theme,
                  status: 'PUBLISHED',
                },
              },
            },
          });
        }
        it('delivers to the referenced workshop and approved peers with the same theme only', async () => {
          const theme = randomUUID();
          await clients[0].artwork.update({
            where: { id: fixture.artworkIds[0] },
            data: { theme },
          });
          const peer = await createPeer(theme);
          const res = await send(0, { version: 0 }).expect(201);
          expect(res.body).toMatchObject({
            id,
            status: 'SENT',
            version: 1,
            sentAt: expect.any(String),
          });
          const saved = await state();
          expect(saved.invitations.map((r) => r.workshopId).sort()).toEqual(
            [...selected, peer.id].sort(),
          );
          const inbox = await api(1)
            .get('/api/rfqs/invited')
            .set('Authorization', owner)
            .expect(200);
          expect(inbox.body.items.map((r: { id: string }) => r.id)).toEqual([
            id,
          ]);
          await send(1, { version: 1 }).expect(409);
          expect(await state()).toEqual(saved);
        });
        it.each(['send', 'edit', 'cancel'])(
          'serializes send against %s at the same version',
          async (other) => {
            const competing =
              other === 'send'
                ? send(1)
                : api(1)
                    .patch(path + (other === 'edit' ? '' : '/status'))
                    .set('Authorization', a)
                    .send(
                      other === 'edit'
                        ? { version: 0, quantity: 45 }
                        : { version: 0, status: 'CANCELLED' },
                    );
            const result = await race(send(), competing, { rfqId: id });
            const saved = await state();
            const sent = result[0].status === 201 || other === 'send';
            expect(result.map((r) => r.status).sort((x, y) => x - y)).toEqual([
              sent ? 201 : 200,
              409,
            ]);
            expect(saved.version).toBe(1);
            expect(saved.quantity).toBe(!sent && other === 'edit' ? 45 : 30);
            expect(saved.status).toBe(
              sent ? 'SENT' : other === 'edit' ? 'DRAFT' : 'CANCELLED',
            );
            expect(saved.invitations.map((r) => r.workshopId)).toEqual(
              sent ? selected : [],
            );
            expect(Boolean(saved.sentAt)).toBe(sent);
          },
          15000,
        );
        it('rejects a stale draft and sends only the version reviewed by the buyer', async () => {
          const patch = () => api(1).patch(path).set('Authorization', a);
          await patch().send({ quantity: 55 }).expect(400);
          await patch().send({ quantity: 55, version: 0 }).expect(200);
          await send().expect(409);
          await send(0, { version: 1, workshopIds: selected }).expect(201);
          await patch().send({ quantity: 60, version: 2 }).expect(409);
          expect(await state()).toMatchObject({
            status: 'SENT',
            quantity: 55,
            version: 2,
            invitations: [{ workshopId: selected[0] }],
          });
        });
      });

      // With both projects installed set ORDERS_TEST_UI=1 to include real React + HTTP.
      it.runIf(process.env.ORDERS_TEST_UI === '1')(
        'recovers from a lost checkout response in the React cart, then completes COD',
        async () => {
          const frontend = fileURLToPath(
            new URL('../../frontend/', import.meta.url),
          );
          const { stdout } = await promisify(execFile)(
            process.execPath,
            [
              'node_modules/vitest/vitest.mjs',
              'run',
              'checkout.live.test.tsx',
              '--no-color',
            ],
            {
              cwd: frontend,
              timeout: 45000,
              env: {
                ...process.env,
                ORDERS_TEST_DATABASE_URL: undefined,
                ORDERS_TEST_UI_FIXTURE: JSON.stringify({
                  api: (await apps[0].getUrl()) + '/api',
                  buyer: fixture.buyerIds[0],
                  artisan: fixture.artisanId,
                  password,
                  artwork: fixture.artworkIds[0],
                }),
              },
            },
          );
          expect(stdout).toContain('1 passed');
          await audit(1, [3, 5]);
          const saved = await clients[0].order.findFirstOrThrow({
            where: { workshopId: fixture.workshopId },
          });
          expect(saved).toMatchObject({
            buyerId: fixture.buyerIds[0],
            status: 'DELIVERED',
            paymentStatus: 'PAID',
          });
          expect(saved.totalAmount.toFixed(2)).toBe('530000.00');
        },
        55000,
      );

      it('keeps two baskets distinct across buyers, deduplicates replay and completes COD and transfer', async () => {
        const body = request(
          fixture.artworkIds.map((artworkId) => ({ artworkId, quantity: 2 })),
        );
        const transfer = {
          ...body,
          paymentMethod: PaymentMethod.BANK_TRANSFER,
        };
        const [cod, bank] = await race(
          checkout(0, a, 'shared', body),
          checkout(1, b, 'shared', transfer),
        );
        expect([cod.status, bank.status]).toEqual([201, 201]);
        expect(cod.body.id).not.toBe(bank.body.id);
        expect(cod.body.totalAmount).toBe('1200000.00');
        await audit(2, [1, 1]);
        await checkout(0, a, 'shared', body)
          .expect(200)
          .expect((r) => {
            expect(r.body.id).toBe(cod.body.id);
          });
        await checkout(1, a, 'shared', transfer).expect(409);
        await api(1)
          .get('/api/orders/' + cod.body.id)
          .set('Authorization', b)
          .expect(404);
        await api(1)
          .post('/api/orders/' + cod.body.id + '/cancel')
          .set('Authorization', b)
          .send(cancelDto)
          .expect(404);
        await api(0)
          .post('/api/artisan/orders/' + cod.body.id + '/confirm')
          .set('Authorization', a)
          .expect(403);
        const payment = { receivedAmount: '1200000.00' };
        for (const [i, order] of [cod, bank].entries()) {
          const id = order.body.id;
          await action(i, id, 'confirm').expect(200);
          if (i === 1) {
            await action(i, id, 'process').expect(409);
            const data = { ...payment, reference: 'transfer-' + id };
            const results = await race(
              action(0, id, 'payment', data),
              action(1, id, 'payment', data),
              id,
            );
            expect(results.map((r) => r.status)).toEqual([200, 200]);
          } else await action(i, id, 'payment', payment).expect(409);
          for (const step of ['process', 'ship', 'deliver'])
            await action(i, id, step).expect(200);
          if (i === 0) await action(i, id, 'payment', payment).expect(200);
          const detail = await api(i)
            .get('/api/orders/' + id)
            .set('Authorization', i === 0 ? a : b)
            .expect(200);
          expect(detail.body).toMatchObject({
            id,
            status: 'DELIVERED',
            paymentStatus: 'PAID',
            totalAmount: '1200000.00',
          });
        }
        for (const [token, path, total] of [
          [a, 'orders/mine', 1],
          [b, 'orders/mine', 1],
          [owner, 'artisan/orders', 2],
        ] as const) {
          const res = await api(0)
            .get('/api/' + path + '?status=DELIVERED')
            .set('Authorization', token)
            .expect(200);
          expect(res.body.meta.total).toBe(total);
        }
        await audit(2, [1, 1]);
      }, 15000);

      it('returns one creation on concurrent retries and restores inventory once on competing cancellations', async () => {
        const results = await race(
          checkout(0, a, 'retry'),
          checkout(1, a, 'retry'),
        );
        expect(results.map((r) => r.status).sort((x, y) => x - y)).toEqual([
          200, 201,
        ]);
        const id = results[0].body.id;
        expect(results[1].body.id).toBe(id);
        await audit(1, [4, 5]);
        const cancelled = await race(
          api(0)
            .post('/api/orders/' + id + '/cancel')
            .set('Authorization', a)
            .send(cancelDto),
          action(1, id, 'cancel', cancelDto),
          id,
        );
        expect(cancelled.map((r) => r.body.status)).toEqual([
          'CANCELLED',
          'CANCELLED',
        ]);
        await checkout(0, a, 'retry')
          .expect(200)
          .expect((r) => {
            expect(r.body.status).toBe('CANCELLED');
          });
        await audit(1, [5, 5]);
      }, 15000);

      it('sells five copies to ten competing buyers sending duplicate HTTP requests', async () => {
        const ids = Array.from({ length: 8 }, () => randomUUID());
        await clients[0].user.createMany({
          data: ids.map((id) => ({
            id,
            email: id + '@orders-test.invalid',
            passwordHash,
            fullName: 'Test buyer',
            role: 'BUYER' as const,
            status: 'ACTIVE' as const,
          })),
        });
        const tokens = [a, b, ...(await Promise.all(ids.map(login)))];
        const pairs = await Promise.all(
          tokens.map((token) =>
            Promise.all([
              checkout(0, token, 'burst'),
              checkout(1, token, 'burst'),
            ]),
          ),
        );
        const winners = new Set<string>();
        for (const pair of pairs) {
          if (pair[0].status === 409) {
            expect(pair.map((r) => r.body.code)).toEqual([
              'OUT_OF_STOCK',
              'OUT_OF_STOCK',
            ]);
            expect(pair[1].status).toBe(409);
          } else {
            expect(pair.map((r) => r.status).sort((x, y) => x - y)).toEqual([
              200, 201,
            ]);
            expect(pair[0].body.id).toBe(pair[1].body.id);
            winners.add(pair[0].body.id);
          }
        }
        expect(winners.size).toBe(5);
        await audit(5, [0, 5]);
        const cancellations = await Promise.all(
          [...winners].flatMap((id) => [
            action(0, id, 'cancel', cancelDto),
            action(1, id, 'cancel', cancelDto),
          ]),
        );
        expect(
          cancellations.every(
            (r) => r.status === 200 && r.body.status === 'CANCELLED',
          ),
        ).toBe(true);
        await audit(5, [5, 5]);
      }, 20000);

      it('keeps artisan stock edits and rejects the losing buyer without partial deduction', async () => {
        const adjust = api(1)
          .patch('/api/artworks/' + fixture.artworkIds[0] + '/inventory')
          .set('Authorization', owner)
          .send({ delta: -3 });
        const edits = await race(checkout(0, a, 'first'), adjust);
        expect(edits.map((r) => r.status)).toEqual([201, 200]);
        await audit(1, [1, 5], [2, 5]);
        const basket = request(
          fixture.artworkIds.map((artworkId) => ({ artworkId, quantity: 1 })),
        );
        const results = await race(
          checkout(0, a, 'last-a', basket),
          checkout(1, b, 'last-b', basket),
        );
        expect(results.map((r) => r.status).sort((x, y) => x - y)).toEqual([
          201, 409,
        ]);
        expect(results.find((r) => r.status === 409)?.body.code).toBe(
          'OUT_OF_STOCK',
        );
        await audit(2, [0, 4], [2, 5]);
      }, 15000);
    });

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
      // BQL xem được đơn của mọi xưởng.
      expect(
        (await services[0].list(admin, { page: 1, limit: 100 })).items,
      ).toContainEqual(expect.objectContaining({ id }));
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

    const payment = { receivedAmount: '280000.00', reference: '' };
    beforeEach(() => {
      payment.reference = 'BANK-' + randomUUID();
    });
    async function fresh(bank = false, key = 'new') {
      const { order } = await services[0].create(
        buyer().id,
        { ...request(), paymentMethod: bank ? 'BANK_TRANSFER' : 'COD' },
        key,
      );
      return order.id;
    }

    it('accepts one bank reference for one order only, even concurrently', async () => {
      const owner = fixture.artisanId;
      const ids = [await fresh(true, 'ref-1'), await fresh(true, 'ref-2')];
      for (const id of ids) await services[0].advance(owner, id, 'confirm');
      const results = await Promise.allSettled(
        ids.map((id, i) => services[i].confirmPayment(owner, id, payment)),
      );
      expect(results.map((r) => r.status).sort()).toEqual([
        'fulfilled',
        'rejected',
      ]);
      const loser = results.findIndex((r) => r.status === 'rejected');
      expect((results[loser] as PromiseRejectedResult).reason).toMatchObject({
        status: 409,
      });
      await expect(
        services[0].confirmPayment(owner, ids[loser], payment),
      ).rejects.toMatchObject({ status: 409 });
      expect(
        await clients[0].order.findUniqueOrThrow({ where: { id: ids[loser] } }),
      ).toMatchObject({ paymentStatus: 'UNPAID', paymentReference: null });
    });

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
      await expect(
        services[0].confirmPayment(owner, id, {
          ...payment,
          reference: 'another',
        }),
      ).rejects.toMatchObject({ status: 409 });
      expect(
        await clients[0].order.findUniqueOrThrow({ where: { id } }),
      ).toMatchObject({ paymentReference: payment.reference });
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
                ? services[0].expireOverdue(id)
                : services[0].cancel(buyer(), id, cancelDto),
            () =>
              mode === 'manual'
                ? services[1].cancel(buyer(), id, cancelDto)
                : services[1].expireOverdue(id),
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

    it('expires confirmed unpaid transfers, rejects late payment and restores stock once', async () => {
      const id = await fresh(true);
      const owner = fixture.artisanId;
      await services[0].advance(owner, id, 'confirm');
      const worker = new OrderExpiryService(
        clients[0] as PrismaService,
        services[0],
        receipts,
      );
      await worker.run();
      expect(await stock()).toEqual([4, 5]);
      await clients[0].order.update({
        where: { id },
        data: {
          expiresAt: new Date(Date.now() - 48 * 60 * 60 * 1000 - 1000),
        },
      });
      expect((await services[0].detail(buyer(), id)).bankTransfer).toBeNull();
      await expect(
        services[0].confirmPayment(owner, id, payment),
      ).rejects.toMatchObject({ status: 409 });
      await worker.run();
      await worker.run();
      expect(
        await clients[0].order.findUniqueOrThrow({ where: { id } }),
      ).toMatchObject({ status: 'CANCELLED', paymentStatus: 'UNPAID' });
      expect(await stock()).toEqual([5, 5]);
    });
    it('accepts a transfer confirmation during the grace period', async () => {
      const id = await fresh(true);
      await services[0].advance(fixture.artisanId, id, 'confirm');
      await clients[0].order.update({
        where: { id },
        data: { expiresAt: new Date(Date.now() - 1000) },
      });

      await expect(
        services[0].confirmPayment(fixture.artisanId, id, payment),
      ).resolves.toMatchObject({ paymentStatus: 'PAID' });
      await new OrderExpiryService(
        clients[0] as PrismaService,
        services[0],
        receipts,
      ).run();

      expect(
        await clients[0].order.findUniqueOrThrow({ where: { id } }),
      ).toMatchObject({ status: 'CONFIRMED', paymentStatus: 'PAID' });
      expect(await stock()).toEqual([4, 5]);
    });
    it('keeps a confirmed transfer paid before expiry', async () => {
      const id = await fresh(true);
      await services[0].advance(fixture.artisanId, id, 'confirm');
      await services[0].confirmPayment(fixture.artisanId, id, payment);
      await clients[0].order.update({
        where: { id },
        data: { expiresAt: new Date(Date.now() - 1000) },
      });
      expect(await services[0].expireOverdue(id)).toBe(false);
      expect(await stock()).toEqual([4, 5]);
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
      expect(await services[0].expireOverdue(id)).toBe(false);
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
