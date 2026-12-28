import { useApi } from './e2e-context.js';
const c = useApi();
import { randomUUID } from 'node:crypto';
import { OrderExpiryService } from '../src/modules/orders/order-expiry.service.js';

it('ORD-01 từ chối giá giả, role và paymentStatus', async () => {
  const body = c.body(2);
  for (const bad of [
    { ...body, items: [{ ...body.items[0], unitPrice: 1000 }] },
    { ...body, paymentStatus: 'PAID', role: 'ADMIN' },
  ]) {
    await c.checkout(bad).expect(400);
  }
  expect(await c.orders()).toHaveLength(0);
  expect(await c.stock()).toBe(10);
});
it('ORD-02 từ chối số lượng âm', async () => {
  await c.checkout(c.body(-1)).expect(400);
  expect(await c.orders()).toHaveLength(0);
  expect(await c.stock()).toBe(10);
});
it('ORD-03 chỉ buyer sở hữu, xưởng bán và admin được xem đơn', async () => {
  const { body } = await c.checkout().expect(201);
  for (const token of [c.auth.other, c.auth.outsider])
    await c
      .api()
      .get('/api/orders/' + body.id)
      .set('Authorization', token)
      .expect(404);
  for (const token of [c.auth.owner, c.auth.buyer, c.auth.admin])
    await c
      .api()
      .get('/api/orders/' + body.id)
      .set('Authorization', token)
      .expect(200);
  expect((await c.orders())[0]).toMatchObject({
    id: body.id,
    buyerId: c.buyerId,
    workshopId: c.workshopId,
  });
});
it('ORD-04 thiếu tồn kho không tạo đơn', async () => {
  await c.checkout(c.body(11)).expect(409);
  expect(await c.stock()).toBe(10);
  expect(await c.orders()).toHaveLength(0);
});
it('ORD-08 gửi lại cùng khóa trả đúng snapshot ban đầu', async () => {
  const key = randomUUID();
  const first = await c.checkout(c.body(2), c.auth.buyer, key).expect(201);
  const again = await c.checkout(c.body(2), c.auth.buyer, key).expect(200);
  expect(again.body).toEqual(first.body);
  expect(await c.orders()).toHaveLength(1);
  expect(await c.stock()).toBe(8);
});
it('ORD-09 một dòng hết kho làm rollback toàn bộ', async () => {
  const second = await c.artwork(0);
  const body = c.body(2);
  body.items.push({ artworkId: second.id, quantity: 1 });
  await c.checkout(body).expect(409);
  expect(await c.orders()).toEqual([]);
  expect(await c.stock()).toBe(10);
  expect(await c.stock(second.id)).toBe(0);
  expect(
    await c.db.orderItem.count({ where: { artworkId: c.artworkId } }),
  ).toBe(0);
});
it('ORD-10 worker hủy đơn PENDING quá hạn và hoàn kho một lần', async () => {
  const { body } = await c.checkout(c.body(2)).expect(201);
  await c.db.order.update({
    where: { id: body.id },
    data: {
      createdAt: new Date(Date.now() - 90000000),
      expiresAt: new Date(Date.now() - 1000),
    },
  });
  const worker = c.app.get(OrderExpiryService);
  await worker.run();
  await worker.run();
  expect((await c.orders())[0]).toMatchObject({
    status: 'CANCELLED',
    paymentStatus: 'UNPAID',
  });
  expect(await c.stock()).toBe(10);
});

it('không phân bổ vượt số lượng khi hai đơn cùng chọn một lô', async () => {
  const batch = await c.db.productionBatch.create({
    data: {
      artworkId: c.artworkId,
      batchCode: 'DH-2026-LIMIT',
      quantity: 1,
      status: 'COMPLETED',
    },
  });
  const orders = [
    await c.checkout().expect(201),
    await c.checkout().expect(201),
  ];
  const results = await Promise.all(
    orders.map(({ body }) =>
      c
        .api()
        .patch(
          '/api/artisan/orders/' +
            body.id +
            '/items/' +
            body.items[0].id +
            '/batch',
        )
        .set('Authorization', c.auth.owner)
        .send({ batchId: batch.id }),
    ),
  );
  expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
});

it('không tự gắn lô khi đặt đơn, cấp QR công khai và cho xưởng đổi lô trước khi giao', async () => {
  const completed = await c.db.productionBatch.create({
    data: {
      artworkId: c.artworkId,
      batchCode: 'DH-2026-E2E-1',
      quantity: 50,
      status: 'COMPLETED',
      completedAt: new Date('2026-12-20T00:00:00Z'),
      publicVisible: true,
    },
  });
  const secondBatch = await c.db.productionBatch.create({
    data: {
      artworkId: c.artworkId,
      batchCode: 'DH-2026-E2E-2',
      quantity: 30,
      status: 'IN_PROGRESS',
      publicVisible: true,
    },
  });
  const otherArtwork = await c.artwork(5);
  const foreignBatch = await c.db.productionBatch.create({
    data: {
      artworkId: otherArtwork.id,
      batchCode: 'DH-2026-E2E-OTHER',
      quantity: 20,
      status: 'COMPLETED',
      publicVisible: false,
    },
  });

  // QR công khai: lô public trả 200 image/png, lô ẩn trả 404
  await c
    .api()
    .get('/api/public/trace/dh-2026-e2e-1/qr')
    .expect(200)
    .expect('Content-Type', /image\/png/);
  await c.api().get('/api/public/trace/DH-2026-E2E-OTHER/qr').expect(404);

  const created = await c.checkout(c.body(2)).expect(201);
  expect(created.body.items[0]).toMatchObject({ batchId: null, batch: null });
  const orderId = created.body.id as string;
  const itemId = created.body.items[0].id as string;

  // Không cho gắn lô thuộc tác phẩm khác, không cho xưởng ngoài chỉnh
  await c
    .api()
    .patch(`/api/artisan/orders/${orderId}/items/${itemId}/batch`)
    .set('Authorization', c.auth.owner)
    .send({ batchId: foreignBatch.id })
    .expect(400);
  await c
    .api()
    .patch(`/api/artisan/orders/${orderId}/items/${itemId}/batch`)
    .set('Authorization', c.auth.outsider)
    .send({ batchId: secondBatch.id })
    .expect(404);

  // Chủ xưởng đổi sang lô khác cùng tác phẩm thành công
  const assign = (batchId: string | null) =>
    c
      .api()
      .patch('/api/artisan/orders/' + orderId + '/items/' + itemId + '/batch')
      .set('Authorization', c.auth.owner)
      .send({ batchId });
  await assign(secondBatch.id).expect(409);
  await c.db.productionBatch.update({
    where: { id: secondBatch.id },
    data: { status: 'COMPLETED', publicVisible: false, quantity: 1 },
  });
  await assign(secondBatch.id).expect(409);
  await c.db.productionBatch.update({
    where: { id: secondBatch.id },
    data: { quantity: 30 },
  });
  await assign(secondBatch.id).expect(200);
  const detail = await c
    .api()
    .get('/api/orders/' + orderId)
    .set('Authorization', c.auth.buyer)
    .expect(200);
  expect(detail.body.items[0]).toMatchObject({ batchId: null, batch: null });
  await c.db.productionBatch.update({
    where: { id: secondBatch.id },
    data: { publicVisible: true },
  });
  const reassigned = await c
    .api()
    .patch(`/api/artisan/orders/${orderId}/items/${itemId}/batch`)
    .set('Authorization', c.auth.owner)
    .send({ batchId: secondBatch.id })
    .expect(200);
  expect(reassigned.body.items[0].batch).toMatchObject({
    id: secondBatch.id,
    batchCode: 'DH-2026-E2E-2',
  });
  expect(reassigned.body.items[0].batch.qr).toMatch(/^data:image\/png;base64,/);

  // Khi đơn đã chuyển sang đang giao thì khoá, không đổi lô được nữa
  await c
    .api()
    .post(`/api/artisan/orders/${orderId}/confirm`)
    .set('Authorization', c.auth.owner)
    .expect(200);
  await c
    .api()
    .post(`/api/artisan/orders/${orderId}/process`)
    .set('Authorization', c.auth.owner)
    .expect(200);
  await assign(null).expect(200);
  await c
    .api()
    .post('/api/artisan/orders/' + orderId + '/ship')
    .set('Authorization', c.auth.owner)
    .expect(409);
  await assign(completed.id).expect(200);
  await c
    .api()
    .post('/api/artisan/orders/' + orderId + '/ship')
    .set('Authorization', c.auth.owner)
    .expect(200);
  await c
    .api()
    .patch(`/api/artisan/orders/${orderId}/items/${itemId}/batch`)
    .set('Authorization', c.auth.owner)
    .send({ batchId: completed.id })
    .expect(409);
});
