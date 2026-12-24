import { useApi } from './e2e-context.js';
const c = useApi();
it('ORD-05 hai buyer tranh mua chiếc cuối', async () => {
  await c.db.artwork.update({
    where: { id: c.artworkId },
    data: { stockQuantity: 1 },
  });
  const before = (await c.orders()).length;
  const results = await Promise.all([
    c.checkout(),
    c.checkout(c.body(), c.auth.other),
  ]);
  expect(results.map((r) => r.status).sort((a, b) => a - b)).toEqual([
    201, 409,
  ]);
  expect(await c.stock()).toBe(0);
  const after = await c.orders();
  expect(after).toHaveLength(before + 1);
  expect(after[0].id).toBe(results.find((r) => r.status === 201)?.body.id);
  expect(after[0].items).toMatchObject([
    { quantity: 1, artworkId: c.artworkId },
  ]);
});
it('ORD-06 hai yêu cầu hủy chỉ hoàn kho một lần', async () => {
  const { body } = await c.checkout(c.body(2)).expect(201);
  expect(await c.stock()).toBe(8);
  const results = await Promise.all([c.cancel(body.id), c.cancel(body.id)]);
  expect(results.map((r) => r.status)).toEqual([200, 200]);
  expect(await c.stock()).toBe(10);
  expect(await c.orders()).toMatchObject([
    { id: body.id, status: 'CANCELLED' },
  ]);
});
it('ORD-07 hủy và xác nhận chỉ một thao tác thắng', async () => {
  const { body } = await c.checkout(c.body(2)).expect(201);
  const results = await Promise.all([
    c.cancel(body.id),
    c
      .api()
      .post('/api/artisan/orders/' + body.id + '/confirm')
      .set('Authorization', c.auth.owner),
  ]);
  expect(results.map((r) => r.status).sort((a, b) => a - b)).toEqual([
    200, 409,
  ]);
  const cancelled = results[0].status === 200;
  expect(await c.stock()).toBe(cancelled ? 10 : 8);
  expect(await c.orders()).toMatchObject([
    { status: cancelled ? 'CANCELLED' : 'CONFIRMED' },
  ]);
});
