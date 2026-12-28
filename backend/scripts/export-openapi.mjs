import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { NestFactory } from '@nestjs/core';
import request from 'supertest';

// Dùng bản build để plugin Swagger đọc đầy đủ metadata của DTO.
// Không gọi app.init(), không kết nối PostgreSQL hoặc khởi chạy worker.
Object.assign(process.env, {
  NODE_ENV: 'test',
  CORS_ORIGIN: 'https://frontend.example.com',
  DATABASE_URL: 'postgresql://localhost/export_test',
  JWT_ACCESS_SECRET: randomUUID(),
  JWT_REFRESH_SECRET: randomUUID(),
  STORAGE_DRIVER: 'local',
});
const { AppModule } = await import('../dist/app.module.js');
const { configureApi } = await import('../dist/configure-api.js');
const app = await NestFactory.create(AppModule, {
  logger: false,
  abortOnError: false,
});
try {
  configureApi(app);
  const api = request(app.getHttpServer());
  const { body } = await api.get('/api/docs-json').expect(200);
  const { text } = await api.get('/api/docs-yaml').expect(200);
  if (
    !body.paths['/api/orders'] ||
    !body.components.schemas.CreateOrderDto.properties.items
  )
    throw Error('Thiếu metadata Swagger');
  await api.get('/api/docs').expect(200);
  const operations = Object.values(body.paths).flatMap(Object.values);
  for (const op of operations) {
    assert.ok(
      Object.keys(op.responses).some((key) => key.startsWith('2')),
      op.operationId,
    );
    if (op['x-roles'])
      assert.ok(
        op.security?.some((s) => s.bearer),
        op.operationId,
      );
    const ref = op.requestBody?.content['application/json']?.schema.$ref;
    if (ref)
      assert.ok(body.components.schemas[ref.split('/').pop()]?.properties, ref);
  }
  assert.ok(
    body.paths['/api/orders'].post.parameters.some(
      (p) => p.in === 'header' && p.name === 'Idempotency-Key' && p.required,
    ),
  );
  assert.equal(
    operations.filter((op) => op.requestBody?.content['multipart/form-data'])
      .length,
    10,
  );
  assert.deepEqual(
    body.paths['/api/batches/{id}/steps/{stepId}/images'].post['x-roles'],
    ['ARTISAN', 'ADMIN'],
  );
  for (const [path, limit] of [
    ['/api/artworks/{id}/images', 10],
    ['/api/workshops/me/images', 10],
    ['/api/batches/{id}/steps/{stepId}/images', 6],
    ['/api/orders/{id}/refunds', 5],
    ['/api/artisan/orders/{id}/refunds/{refundId}/submit', 5],
  ]) {
    const form =
      body.paths[path].post.requestBody.content['multipart/form-data'];
    assert.equal(form.schema.properties.images.maxItems, limit);
  }
  await writeFile(new URL('../../docs/openapi.yaml', import.meta.url), text);
  const contract = new URL('../../docs/04-api.md', import.meta.url);
  const markdown = await readFile(contract, 'utf8');
  const rows = [
    '| HTTP | Đường dẫn | Quyền | Dữ liệu | Thành công |',
    '|---|---|---|---|---|',
  ];
  for (const [path, methods] of Object.entries(body.paths)) {
    for (const [method, op] of Object.entries(methods)) {
      const content = op.requestBody?.content;
      const input =
        content?.['application/json']?.schema.$ref?.split('/').pop() ??
        content?.['multipart/form-data']?.schema.required?.join(', ') ??
        '—';
      const roles =
        op['x-roles']?.join(', ') ??
        (op.security?.some((s) => s.session)
          ? 'Cookie'
          : op.security?.length
            ? 'JWT'
            : 'Công khai');
      const success = Object.keys(op.responses)
        .filter((code) => code.startsWith('2'))
        .join(', ');
      rows.push(
        `| ${method.toUpperCase()} | \`${path}\` | ${roles} | ${input} | ${success} |`,
      );
    }
  }
  const marker = /<!-- operations -->[\s\S]*?<!-- \/operations -->/;
  assert.match(markdown, marker);
  await writeFile(
    contract,
    markdown.replace(
      marker,
      ['<!-- operations -->', '', ...rows, '', '<!-- /operations -->'].join(
        '\n',
      ),
    ),
  );
  console.log(
    Object.values(body.paths).flatMap(Object.keys).length,
    'operations',
    Object.keys(body.components.schemas).length,
    'schemas',
  );
} finally {
  await app.close();
}

process.env.NODE_ENV = 'production';
const prod = await NestFactory.create(AppModule, {
  logger: false,
  abortOnError: false,
});
try {
  configureApi(prod);
  for (const path of ['/api/docs', '/api/docs-json', '/api/docs-yaml']) {
    await request(prod.getHttpServer()).get(path).expect(404);
  }
} finally {
  await prod.close();
}
