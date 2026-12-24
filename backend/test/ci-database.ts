import { Client } from 'pg';

// Workflow main chỉ tạo vcraft trên runner. Tách hẳn DB kiểm thử khỏi DB chạy migrate.
export async function configureCiDatabase() {
  if (
    process.env.GITHUB_ACTIONS !== 'true' ||
    process.env.NODE_ENV !== 'test' ||
    process.env.TEST_DATABASE_URL ||
    process.env.ORDERS_TEST_DATABASE_URL ||
    !process.env.DATABASE_URL
  )
    return;
  const url = new URL(process.env.DATABASE_URL);
  if (
    url.protocol !== 'postgresql:' ||
    url.host !== 'localhost:5432' ||
    url.username !== 'vcraft' ||
    url.pathname !== '/vcraft' ||
    url.search !== '?schema=public'
  )
    return;
  url.search = '';
  const client = new Client({ connectionString: url.href });
  await client.connect();
  try {
    const { rowCount } = await client.query(
      "SELECT 1 FROM pg_database WHERE datname = 'vcraft_test'",
    );
    if (!rowCount) await client.query('CREATE DATABASE vcraft_test');
  } finally {
    await client.end();
  }
  url.pathname = '/vcraft_test';
  process.env.TEST_DATABASE_URL = url.href;
  process.env.ORDERS_TEST_DATABASE_URL = url.href;
}
