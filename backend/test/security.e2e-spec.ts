import { useApi } from './e2e-context.js';
const c = useApi();
it('SEC-01 thiếu token', async () => {
  await c.api().get('/api/orders/mine').expect(401);
  expect(await c.orders()).toHaveLength(0);
});
it('SEC-02 từ chối role không được cấp và bảo vệ endpoint quản trị', async () => {
  await c
    .api()
    .get('/api/admin/users')
    .set('Authorization', c.auth.buyer)
    .expect(403);
  for (const token of [c.auth.buyer, c.auth.owner])
    await c
      .api()
      .patch('/api/admin/artworks/' + c.artworkId + '/inventory')
      .set('Authorization', token)
      .send({ delta: 1 })
      .expect(403);
  for (const token of [c.auth.admin, c.auth.owner])
    await c.checkout(c.body(), token).expect(403);
  expect(await c.stock()).toBe(10);
  await c
    .api()
    .patch('/api/admin/artworks/' + c.artworkId + '/inventory')
    .set('Authorization', c.auth.admin)
    .send({ delta: -1 })
    .expect(200);
  expect(await c.stock()).toBe(9);
});
it('SEC-03 token đã phát hành mất hiệu lực khi tài khoản bị khóa', async () => {
  await c
    .api()
    .get('/api/orders/mine')
    .set('Authorization', c.auth.buyer)
    .expect(200);
  await c
    .api()
    .patch('/api/admin/users/' + c.buyerId + '/status')
    .set('Authorization', c.auth.admin)
    .send({ status: 'LOCKED' })
    .expect(200);
  await c.checkout().expect(401);
  expect(await c.orders()).toHaveLength(0);
  expect(await c.stock()).toBe(10);
});
it('SEC-04 xưởng chưa duyệt không thể bán tranh', async () => {
  await c.db.workshop.update({
    where: { id: c.workshopId },
    data: { approvalStatus: 'PENDING' },
  });
  await c.checkout().expect(409);
  await c
    .api()
    .post('/api/artworks')
    .set('Authorization', c.auth.owner)
    .send({ title: 'Bán tranh', displayPrice: 120000, saleEnabled: true })
    .expect(403);
  expect(
    await c.db.artwork.count({ where: { workshopId: c.workshopId } }),
  ).toBe(1);
  expect(await c.orders()).toHaveLength(0);
  expect(await c.stock()).toBe(10);
});
it('chủ xưởng khác không thể xác nhận, thu tiền, hủy hoặc chỉnh kho', async () => {
  const { body } = await c.checkout().expect(201);
  for (const [action, payload] of Object.entries({
    confirm: {},
    payment: { receivedAmount: body.totalAmount },
    cancel: { expectedStatus: 'PENDING' },
  })) {
    await c
      .api()
      .post('/api/artisan/orders/' + body.id + '/' + action)
      .set('Authorization', c.auth.outsider)
      .send(payload)
      .expect(404);
    await c
      .api()
      .post('/api/artisan/orders/' + body.id + '/' + action)
      .set('Authorization', c.auth.admin)
      .send(payload)
      .expect(403);
  }
  await c
    .api()
    .patch('/api/artworks/' + c.artworkId + '/inventory')
    .set('Authorization', c.auth.outsider)
    .send({ delta: 10 })
    .expect(404);
  expect(await c.orders()).toMatchObject([
    { status: 'PENDING', paymentStatus: 'UNPAID' },
  ]);
  expect(await c.stock()).toBe(9);
});
it('không cho phép admin bỏ qua lý do hủy hoặc trạng thái nguồn', async () => {
  const { body } = await c.checkout().expect(201);
  const cancel = (payload: object) =>
    c
      .api()
      .post('/api/admin/orders/' + body.id + '/cancel')
      .set('Authorization', c.auth.admin)
      .send(payload);
  await cancel({ expectedStatus: 'PENDING' }).expect(400);
  await cancel({
    expectedStatus: 'CONFIRMED',
    reason: 'Sai trạng thái',
  }).expect(409);
  expect(await c.stock()).toBe(9);
  await cancel({
    expectedStatus: 'PENDING',
    reason: 'Theo yêu cầu hỗ trợ',
  }).expect(200);
  expect(await c.stock()).toBe(10);
  expect(await c.orders()).toMatchObject([
    { status: 'CANCELLED', cancelReason: 'Theo yêu cầu hỗ trợ' },
  ]);
});

it('duyệt xưởng không mở khóa tài khoản đã bị khóa', async () => {
  await c.db.user.update({
    where: { id: c.ownerId },
    data: { status: 'LOCKED' },
  });
  await c
    .api()
    .patch('/api/admin/workshops/' + c.workshopId + '/review')
    .set('Authorization', c.auth.admin)
    .send({ approvalStatus: 'APPROVED' })
    .expect(200);
  await c
    .api()
    .get('/api/artisan/orders')
    .set('Authorization', c.auth.owner)
    .expect(401);
  expect(
    (await c.db.user.findUniqueOrThrow({ where: { id: c.ownerId } })).status,
  ).toBe('LOCKED');
});
