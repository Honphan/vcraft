import { randomUUID } from 'node:crypto';
import { useApi } from './e2e-context.js';

const c = useApi();
const post = (path: string, token: string, data: object = {}) =>
  c
    .api()
    .post('/api/' + path)
    .set('Authorization', token)
    .send(data);
const artisan = (id: string, action: string, data?: object) =>
  post('artisan/orders/' + id + '/' + action, c.auth.owner, data);
const requestRefund = (id: string, token = c.auth.buyer) =>
  post('orders/' + id + '/refunds', token, { reason: 'Đổi ý' });
const resolve = (
  id: string,
  refundId: string,
  action: string,
  data: object,
  token = c.auth.admin,
) =>
  post(
    'admin/orders/' + id + '/refunds/' + refundId + '/' + action,
    token,
    data,
  );
const proof = () => ({ reference: randomUUID(), refundedAmount: '130000.00' });
async function bankOrder() {
  const { body } = await c
    .checkout({ ...c.body(), paymentMethod: 'BANK_TRANSFER' })
    .expect(201);
  expect(body.bankTransfer).toMatchObject({ ready: false, bank: null });
  const confirmed = (await artisan(body.id, 'confirm').expect(200)).body;
  expect(confirmed.bankTransfer).toMatchObject({
    ready: true,
    bank: {
      name: 'Test Bank',
      accountNumber: '001234',
      accountHolder: 'TEST ONLY',
    },
    amount: '130000.00',
    currency: 'VND',
    content: body.orderCode,
    confirmation: 'MANUAL',
  });
  await artisan(body.id, 'payment', { receivedAmount: '130000.00' }).expect(
    400,
  );
  const paid = await artisan(body.id, 'payment', {
    receivedAmount: '130000.00',
    reference: randomUUID(),
  }).expect(200);
  expect(paid.body.bankTransfer).toBeNull();
  return body.id as string;
}

it('tách giỏ main theo xưởng và RFQ, không giữ kho trước khi Buyer xác nhận', async () => {
  const sample = await c.artwork(2);
  await c.db.artwork.update({
    where: { id: sample.id },
    data: { saleEnabled: false },
  });
  const other = await c.artwork(3);
  const workshop = await c.db.workshop.findFirstOrThrow({
    where: { id: { not: c.workshopId }, name: 'outsider' },
  });
  await c.db.artwork.update({
    where: { id: other.id },
    data: { workshopId: workshop.id },
  });
  const direct = c.body(2).items[0];
  const rfqItems = [
    { artworkId: sample.id, quantity: 1 },
    { artworkId: 'art-01', quantity: 1 },
  ];
  const unavailable = [
    { artworkId: randomUUID(), quantity: 1 },
    { artworkId: (await c.artwork(0)).id, quantity: 1 },
  ];
  const second = { artworkId: other.id, quantity: 1 };
  const items = [direct, ...rfqItems, ...unavailable, second];
  await post('orders/preview', c.auth.owner, { items }).expect(403);
  await post('orders/preview', c.auth.buyer, {
    items: [direct, direct],
  }).expect(400);
  const { body } = await post('orders/preview', c.auth.buyer, { items }).expect(
    200,
  );
  expect(body).toEqual({
    checkoutGroups: [
      {
        workshopId: c.workshopId,
        workshopName: 'owner',
        items: [direct],
        subtotal: '200000.00',
        shippingFee: '30000.00',
        totalAmount: '230000.00',
      },
      {
        workshopId: workshop.id,
        workshopName: 'outsider',
        items: [second],
        subtotal: '100000.00',
        shippingFee: '30000.00',
        totalAmount: '130000.00',
      },
    ],
    rfqItems,
    unavailable,
  });
  expect(await c.stock()).toBe(10);
  await c
    .checkout({ ...c.body(), items: body.checkoutGroups[0].items })
    .expect(201);
  expect(await c.stock()).toBe(8);
  expect(await c.stock(sample.id)).toBe(2);
  expect(await c.stock(other.id)).toBe(3);
});

it('miễn phí vận chuyển từ 1.000.000đ tiền tranh, giỏ và đơn cùng một số', async () => {
  for (const [quantity, subtotal, shippingFee, totalAmount] of [
    [9, '900000.00', '30000.00', '930000.00'],
    [10, '1000000.00', '0.00', '1000000.00'],
  ] as const) {
    const { id } = await c.artwork(10);
    const items = [{ artworkId: id, quantity }];
    const preview = await post('orders/preview', c.auth.buyer, {
      items,
    }).expect(200);
    expect(preview.body.checkoutGroups).toMatchObject([
      { subtotal, shippingFee, totalAmount },
    ]);
    const { body } = await c.checkout({ ...c.body(), items }).expect(201);
    expect(body).toMatchObject({
      shippingFee,
      totalAmount,
      workshop: { name: 'owner' },
      items: [{ artwork: { title: 'Demo' } }],
    });
    const saved = await c.db.order.findUniqueOrThrow({
      where: { id: body.id },
    });
    expect(saved.shippingFee.toFixed(2)).toBe(shippingFee);
    expect(saved.totalAmount.toFixed(2)).toBe(totalAmount);
  }
});

it('đối soát thủ công, khóa xử lý đơn đang chờ và chỉ hoàn kho một lần khi hai Admin xác nhận đồng thời', async () => {
  const id = await bankOrder();
  await requestRefund(id, c.auth.other).expect(404);
  await requestRefund(id, c.auth.owner).expect(403);
  const { body } = await requestRefund(id).expect(201);
  const refundId = body.refund.id as string;
  await requestRefund(id).expect(409);
  await artisan(id, 'process').expect(409);
  const queue = await c
    .api()
    .get('/api/admin/orders/refunds')
    .set('Authorization', c.auth.admin)
    .expect(200);
  expect(queue.body.items.some((row: { id: string }) => row.id === id)).toBe(
    true,
  );
  await resolve(id, refundId, 'confirm', proof(), c.auth.buyer).expect(403);
  await resolve(id, refundId, 'confirm', {
    ...proof(),
    refundedAmount: '1.00',
  }).expect(400);
  expect(await c.stock()).toBe(9);
  const results = await Promise.all([
    resolve(id, refundId, 'confirm', proof()),
    resolve(id, refundId, 'confirm', proof()),
  ]);
  expect(results.map((r) => r.status).sort((a, b) => a - b)).toEqual([
    200, 409,
  ]);
  const refunded = results.find((r) => r.status === 200)!.body;
  expect(refunded).toMatchObject({
    status: 'CANCELLED',
    paymentStatus: 'REFUNDED',
    refund: { status: 'REFUNDED', amount: '130000.00' },
  });
  expect(refunded.refund).not.toHaveProperty('reference');
  expect(await c.stock()).toBe(10);
  await requestRefund(id).expect(409);
});

it('Admin từ chối có lý do, không thể xác nhận nhầm yêu cầu cũ hoặc dùng lại mã giao dịch', async () => {
  const a = await bankOrder();
  const b = await bankOrder();
  const original = (await requestRefund(a).expect(201)).body.refund.id;
  await resolve(a, original, 'reject', { reason: '  ' }).expect(400);
  await resolve(a, original, 'reject', { reason: 'Cần kiểm tra' }).expect(200);
  await artisan(a, 'process').expect(200);
  const next = (await requestRefund(a, c.auth.admin).expect(201)).body.refund
    .id;
  await resolve(a, original, 'confirm', proof()).expect(409);
  const payment = proof();
  await resolve(a, next, 'confirm', payment).expect(200);
  const other = (await requestRefund(b).expect(201)).body.refund.id;
  await resolve(b, other, 'confirm', payment).expect(409);
  expect(await c.stock()).toBe(9);
  expect(
    await c.db.orderRefund.findUnique({ where: { id: other } }),
  ).toMatchObject({ resolvedAt: null });
});

it('COD đã giao chỉ hoàn kho khi Admin xác nhận hàng đã về', async () => {
  const { body } = await c.checkout().expect(201);
  expect(body.bankTransfer).toBeNull();
  await requestRefund(body.id).expect(409);
  for (const action of ['confirm', 'process', 'ship', 'deliver'])
    await artisan(body.id, action).expect(200);
  await artisan(body.id, 'payment', { receivedAmount: '130000.00' }).expect(
    200,
  );
  const refundId = (await requestRefund(body.id).expect(201)).body.refund.id;
  await resolve(body.id, refundId, 'confirm', proof()).expect(400);
  expect(await c.stock()).toBe(9);
  await resolve(body.id, refundId, 'confirm', {
    ...proof(),
    goodsReturned: true,
  }).expect(200);
  expect(await c.stock()).toBe(10);
});
