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
it('RFQ-06 chỉ chủ RFQ phân bổ đủ tổng và không vượt năng lực xưởng', async () => {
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
    .expect(403);
  const allocate = (allocatedQuantity: number, token = c.auth.buyer) =>
    c
      .api()
      .post('/api/rfqs/' + id + '/assignments')
      .set('Authorization', token)
      .send({ version: 3, items: [{ bidId, allocatedQuantity }] });
  for (const actor of [c.auth.admin, c.auth.owner, c.auth.other])
    await allocate(10, actor).expect(403);
  for (const quantity of [9, 11]) await allocate(quantity).expect(400);
  expect(await c.state(id)).toMatchObject({
    status: 'ACCEPTED',
    version: 3,
    bids: [{ allocation: null }],
  });
  await c
    .api()
    .get('/api/rfqs/' + id + '/accepted-bids')
    .set('Authorization', c.auth.buyer)
    .expect(200);
  await allocate(10).expect(201);
  expect(await c.state(id)).toMatchObject({
    version: 4,
    bids: [{ allocation: { allocatedQuantity: 10 } }],
  });
});

it('Chia 10 sản phẩm cho hai xưởng và chỉ xác nhận giao một lần khi cả hai hoàn thành', async () => {
  const id = await c.draft();
  const path = '/api/rfqs/' + id;
  const workshopIds = [c.workshopId, c.outsiderWorkshopId];
  const actors = [c.auth.owner, c.auth.outsider];
  const complete = (version: number) =>
    c
      .api()
      .post(path + '/complete')
      .set('Authorization', c.auth.buyer)
      .send({ version });
  await c
    .api()
    .post(path + '/send')
    .set('Authorization', c.auth.buyer)
    .send({ version: 0, workshopIds })
    .expect(201);
  const bidIds: string[] = [];
  for (const actor of actors) {
    bidIds.push((await c.bid(id, actor).expect(201)).body.id);
  }
  await c
    .api()
    .post(path + '/accept')
    .set('Authorization', c.auth.buyer)
    .send({ version: 3, bidIds })
    .expect(201);
  await complete(4).expect(409);
  const items = workshopIds.map((workshopId, i) => ({
    workshopId,
    allocatedQuantity: [4, 6][i],
  }));
  await c
    .api()
    .post(path + '/allocations')
    .set('Authorization', c.auth.buyer)
    .send({ version: 4, items })
    .expect(201);
  const rfq = await c.state(id);
  expect(rfq).toMatchObject({
    status: 'IN_PRODUCTION',
    version: 5,
    deliveredAt: null,
  });
  for (const [i, item] of items.entries()) {
    const allocation = rfq.bids.find(
      (b) => b.workshopId === item.workshopId,
    )?.allocation;
    expect(allocation).toMatchObject({
      allocatedQuantity: item.allocatedQuantity,
      status: 'IN_PRODUCTION',
    });
    await complete(5 + i).expect(409);
    await c
      .api()
      .patch('/api/allocations/' + allocation!.id + '/status')
      .set('Authorization', actors[i])
      .send({ status: 'COMPLETED' })
      .expect(200);
  }
  await complete(7).expect(200);
  const delivered = await c.state(id);
  expect(delivered).toMatchObject({
    status: 'DELIVERED',
    version: 8,
    deliveredAt: expect.any(Date),
  });
  await complete(8).expect(409);
  expect(await c.state(id)).toEqual(delivered);
});
