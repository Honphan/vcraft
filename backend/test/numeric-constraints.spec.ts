import { randomUUID } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

// An independent in-memory PostgreSQL engine; never connects to DATABASE_URL.
const migrationsDirectory = new URL('../prisma/migrations/', import.meta.url);
const constraintMigration = '20261207000100_numeric_constraints';
const schemaName = `numeric_test_${randomUUID().replaceAll('-', '')}`;
const ids = {
  user: randomUUID(),
  buyer: randomUUID(),
  workshop: randomUUID(),
  artworks: randomUUID(),
  production_batches: randomUUID(),
  rfqs: randomUUID(),
  bids: randomUUID(),
  order_allocations: randomUUID(),
  orders: randomUUID(),
  order_items: randomUUID(),
};

const checks = [
  [
    'artworks',
    'stock_quantity',
    'artworks_stock_quantity_nonnegative',
    0,
    [-1],
  ],
  [
    'artworks',
    'display_price',
    'artworks_display_price_nonnegative',
    0,
    [-0.01, 'NaN'],
  ],
  [
    'production_batches',
    'quantity',
    'production_batches_quantity_positive',
    1,
    [0, -1],
  ],
  ['rfqs', 'quantity', 'rfqs_quantity_positive', 1, [0, -1]],
  ['bids', 'offered_quantity', 'bids_offered_quantity_positive', 1, [0, -1]],
  ['bids', 'unit_price', 'bids_unit_price_nonnegative', 0, [-0.01, 'NaN']],
  [
    'order_allocations',
    'allocated_quantity',
    'order_allocations_allocated_quantity_positive',
    1,
    [0, -1],
  ],
  [
    'orders',
    'shipping_fee',
    'orders_shipping_fee_nonnegative',
    0,
    [-0.01, 'NaN'],
  ],
  [
    'orders',
    'total_amount',
    'orders_total_amount_nonnegative',
    0,
    [-0.01, 'NaN'],
  ],
  ['order_items', 'quantity', 'order_items_quantity_positive', 1, [0, -1]],
  [
    'order_items',
    'unit_price',
    'order_items_unit_price_nonnegative',
    0,
    [-0.01, 'NaN'],
  ],
  [
    'order_items',
    'line_total',
    'order_items_line_total_nonnegative',
    0,
    [-0.01, 'NaN'],
  ],
] as const;

async function seed(client: PGlite) {
  await client.query(
    `INSERT INTO users (id, email, password_hash, full_name, role, updated_at) VALUES
      ($1, 'artisan@test.invalid', 'hash', 'Artisan', 'ARTISAN', CURRENT_TIMESTAMP),
      ($2, 'buyer@test.invalid', 'hash', 'Buyer', 'BUYER', CURRENT_TIMESTAMP)`,
    [ids.user, ids.buyer],
  );
  await client.query(
    `INSERT INTO workshops (id, owner_id, slug, name, updated_at)
      VALUES ($1, $2, 'test-workshop', 'Test workshop', CURRENT_TIMESTAMP)`,
    [ids.workshop, ids.user],
  );
  await client.query(
    `INSERT INTO artworks (id, workshop_id, slug, title, display_price, updated_at)
      VALUES ($1, $2, 'test-artwork', 'Test artwork', 100, CURRENT_TIMESTAMP)`,
    [ids.artworks, ids.workshop],
  );
  await client.query(
    `INSERT INTO production_batches (id, artwork_id, batch_code, quantity, updated_at)
      VALUES ($1, $2, 'TEST-BATCH', 1, CURRENT_TIMESTAMP)`,
    [ids.production_batches, ids.artworks],
  );
  await client.query(
    `INSERT INTO rfqs (id, buyer_id, title, quantity, updated_at)
      VALUES ($1, $2, 'Test RFQ', 1, CURRENT_TIMESTAMP)`,
    [ids.rfqs, ids.buyer],
  );
  await client.query(
    `INSERT INTO bids
      (id, rfq_id, workshop_id, unit_price, offered_quantity, lead_days, updated_at)
      VALUES ($1, $2, $3, 100, 1, 1, CURRENT_TIMESTAMP)`,
    [ids.bids, ids.rfqs, ids.workshop],
  );
  await client.query(
    `INSERT INTO order_allocations (id, bid_id, allocated_quantity, updated_at)
      VALUES ($1, $2, 1, CURRENT_TIMESTAMP)`,
    [ids.order_allocations, ids.bids],
  );
  await client.query(
    `INSERT INTO orders
      (id, order_code, buyer_id, workshop_id, receiver_name, receiver_phone,
       delivery_address, total_amount, updated_at)
      VALUES ($1, 'TEST-ORDER', $2, $3, 'Buyer', '0900000000', 'Test address',
        30100, CURRENT_TIMESTAMP)`,
    [ids.orders, ids.buyer, ids.workshop],
  );
  await client.query(
    `INSERT INTO order_items (id, order_id, artwork_id, quantity, unit_price, line_total)
      VALUES ($1, $2, $3, 1, 100, 100)`,
    [ids.order_items, ids.orders, ids.artworks],
  );
}

describe('numeric SQL constraints (isolated PGlite database)', () => {
  const client = new PGlite();
  let schemaCreated = false;
  let previousMigrations: string[];
  let numericMigration: string;

  beforeAll(async () => {
    const directories = await readdir(migrationsDirectory, {
      withFileTypes: true,
    });
    previousMigrations = await Promise.all(
      directories
        .filter(
          (entry) => entry.isDirectory() && entry.name < constraintMigration,
        )
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((entry) =>
          readFile(
            new URL(`${entry.name}/migration.sql`, migrationsDirectory),
            'utf8',
          ),
        ),
    );
    numericMigration = await readFile(
      fileURLToPath(
        new URL(`${constraintMigration}/migration.sql`, migrationsDirectory),
      ),
      'utf8',
    );
    await client.waitReady;
    await client.query(`CREATE SCHEMA "${schemaName}"`);
    schemaCreated = true;
    await client.query(`SET search_path TO "${schemaName}"`);
    for (const migration of previousMigrations) await client.exec(migration);
    await seed(client);
    await client.exec(numericMigration);
  }, 30000);

  afterAll(async () => {
    if (schemaCreated) {
      await client.query('ROLLBACK');
      await client.query(`DROP SCHEMA "${schemaName}" CASCADE`);
    }
    await client.close();
  });

  beforeEach(async () => {
    await client.query('BEGIN');
  });

  afterEach(async () => {
    await client.query('ROLLBACK');
  });

  for (const [table, column, constraint, minimum, invalidValues] of checks) {
    for (const invalidValue of invalidValues) {
      it(`rejects ${table}.${column} = ${invalidValue}`, async () => {
        await expect(
          client.query(`UPDATE "${table}" SET "${column}" = $1 WHERE id = $2`, [
            invalidValue,
            ids[table],
          ]),
        ).rejects.toMatchObject({ code: '23514', constraint });
      });
    }

    it(`accepts the boundary ${table}.${column} = ${minimum}`, async () => {
      const result = await client.query(
        `UPDATE "${table}" SET "${column}" = $1 WHERE id = $2 RETURNING id`,
        [minimum, ids[table]],
      );
      expect(result.rows).toHaveLength(1);
    });
  }

  it('keeps optional display prices nullable', async () => {
    const result = await client.query<{ display_price: string | null }>(
      'UPDATE artworks SET display_price = NULL WHERE id = $1 RETURNING display_price',
      [ids.artworks],
    );
    expect(result.rows[0].display_price).toBeNull();
  });

  it('rejects negative stock on INSERT as well as UPDATE', async () => {
    await expect(
      client.query(
        `INSERT INTO artworks
          (id, workshop_id, slug, title, stock_quantity, updated_at)
          VALUES ($1, $2, 'invalid-artwork', 'Invalid artwork', -1, CURRENT_TIMESTAMP)`,
        [randomUUID(), ids.workshop],
      ),
    ).rejects.toMatchObject({
      code: '23514',
      constraint: 'artworks_stock_quantity_nonnegative',
    });
  });

  it('preserves historical prices, totals, quantities and stock', async () => {
    const { rows } = await client.query(
      `SELECT a.display_price, a.stock_quantity, i.quantity, i.unit_price, i.line_total,
        o.total_amount, o.shipping_fee
        FROM order_items i JOIN artworks a ON a.id = i.artwork_id
        JOIN orders o ON o.id = i.order_id WHERE i.id = $1`,
      [ids.order_items],
    );
    expect(rows[0]).toEqual({
      display_price: '100.00',
      stock_quantity: 0,
      quantity: 1,
      unit_price: '100.00',
      line_total: '100.00',
      total_amount: '30100.00',
      shipping_fee: '30000.00',
    });
  });

  it('rolls back the entire migration when historical data violates a constraint', async () => {
    // This case manages transactions itself to test the migration's BEGIN/COMMIT.
    await client.query('ROLLBACK');
    const legacySchema = `${schemaName}_legacy`;
    await client.query(`CREATE SCHEMA "${legacySchema}"`);
    try {
      await client.query(`SET search_path TO "${legacySchema}"`);
      for (const migration of previousMigrations) await client.exec(migration);
      await seed(client);
      await client.query('UPDATE rfqs SET quantity = 0 WHERE id = $1', [
        ids.rfqs,
      ]);

      await expect(client.exec(numericMigration)).rejects.toMatchObject({
        code: '23514',
        constraint: 'rfqs_quantity_positive',
      });
      await client.query('ROLLBACK');

      const { rows: constraints } = await client.query(
        `SELECT conname FROM pg_constraint WHERE connamespace = $1::regnamespace
          AND contype = 'c'`,
        [legacySchema],
      );
      expect(constraints).toEqual([]);
      const { rows } = await client.query<{ quantity: number }>(
        'SELECT quantity FROM rfqs WHERE id = $1',
        [ids.rfqs],
      );
      expect(rows[0].quantity).toBe(0);
    } finally {
      await client.query('ROLLBACK');
      await client.query(`SET search_path TO "${schemaName}"`);
      await client.query(`DROP SCHEMA "${legacySchema}" CASCADE`);
    }
  });
});
