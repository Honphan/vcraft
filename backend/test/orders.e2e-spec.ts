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
