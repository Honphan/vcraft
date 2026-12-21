import { useApi } from './e2e-context.js';
const c = useApi();
it('RFQ-01 xưởng không được mời không thể gửi báo giá', async () => {
  const id = await c.draft();
  await c.send(id).expect(201);
  await c.bid(id, c.auth.outsider).expect(403);
  expect(await c.state(id)).toMatchObject({
    status: 'SENT',
    version: 1,
    bids: [],
  });
});
it('RFQ-02 bản đã gửi không cho phép sửa', async () => {
  const id = await c.draft();
  await c.send(id).expect(201);
  await c
    .api()
    .patch('/api/rfqs/' + id)
    .set('Authorization', c.auth.buyer)
    .send({ version: 1, quantity: 20 })
    .expect(409);
  expect(await c.state(id)).toMatchObject({
    status: 'SENT',
    quantity: 10,
    version: 1,
  });
});
it('RFQ-06 chỉ admin phân bổ đủ tổng và không vượt năng lực xưởng', async () => {
  const { id, bidId } = await c.bidding();
  await c
    .api()
    .post('/api/rfqs/' + id + '/accept')
    .set('Authorization', c.auth.buyer)
    .send({ version: 2, items: [{ bidId, allocatedQuantity: 10 }] })
    .expect(400);
  await c
    .api()
    .post('/api/rfqs/' + id + '/accept')
    .set('Authorization', c.auth.admin)
    .send({ version: 2, bidIds: [bidId] })
    .expect(403);
  await c.accept(id, bidId).expect(201);
  await c
    .api()
    .patch('/api/rfqs/' + id + '/status')
    .set('Authorization', c.auth.admin)
    .send({ version: 3, status: 'IN_PRODUCTION' })
    .expect(409);
  const allocate = (allocatedQuantity: number, token = c.auth.admin) =>
    c
      .api()
      .post('/api/admin/rfqs/' + id + '/allocations')
      .set('Authorization', token)
      .send({ version: 3, items: [{ bidId, allocatedQuantity }] });
  for (const actor of [c.auth.buyer, c.auth.owner])
    await allocate(10, actor).expect(403);
  for (const quantity of [9, 11]) await allocate(quantity).expect(400);
  expect(await c.state(id)).toMatchObject({
    status: 'ACCEPTED',
    version: 3,
    bids: [{ allocation: null }],
  });
  await c
    .api()
    .get('/api/admin/rfqs/' + id + '/accepted-bids')
    .set('Authorization', c.auth.admin)
    .expect(200);
  await allocate(10).expect(201);
  expect(await c.state(id)).toMatchObject({
    version: 4,
    bids: [{ allocation: { allocatedQuantity: 10 } }],
  });
});
