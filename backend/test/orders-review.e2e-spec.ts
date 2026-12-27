import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { useApi } from './e2e-context.js';

const c = useApi();
const refundBank = {
  bankBin: '970436',
  bankAccountNumber: '0123 456 789',
  bankAccountHolder: 'Nguyễn Văn An',
};
let samplePng: Buffer;
beforeAll(async () => {
  samplePng = await sharp({
    create: { width: 200, height: 200, channels: 3, background: '#a12a22' },
  })
    .png()
    .toBuffer();
});

const post = (path: string, token: string, data: object = {}) =>
  c
    .api()
    .post('/api/' + path)
    .set('Authorization', token)
    .send(data);
const artisan = (id: string, action: string, data?: object) =>
  post('artisan/orders/' + id + '/' + action, c.auth.owner, data);
const requestRefund = (
  id: string,
  token = c.auth.buyer,
  withImage = token !== c.auth.admin,
) => {
  const req = c
    .api()
    .post('/api/orders/' + id + '/refunds')
    .set('Authorization', token);
  if (!withImage) {
    return req.send({ reason: 'Tranh bị rách góc', ...refundBank });
  }
  return req
    .field('reason', 'Tranh bị rách góc')
    .field('bankBin', refundBank.bankBin)
    .field('bankAccountNumber', refundBank.bankAccountNumber)
    .field('bankAccountHolder', refundBank.bankAccountHolder)
    .attach('images', samplePng, {
      filename: 'evidence.png',
      contentType: 'image/png',
    });
};
const forwardRefund = (
  id: string,
  refundId: string,
  data: object = { note: 'Đề nghị xưởng hoàn tiền sớm' },
  token = c.auth.admin,
) =>
  post('admin/orders/' + id + '/refunds/' + refundId + '/forward', token, data);
const submitWorkshopRefund = (
  id: string,
  refundId: string,
  fields: {
    reference: string;
    note?: string;
    goodsReturned?: boolean;
  },
  withImage = true,
  token = c.auth.owner,
) => {
  const req = c
    .api()
    .post('/api/artisan/orders/' + id + '/refunds/' + refundId + '/submit')
    .set('Authorization', token);
  if (!withImage) return req.send(fields);
  req.field('reference', fields.reference);
  if (fields.note !== undefined) req.field('note', fields.note);
  if (fields.goodsReturned !== undefined)
    req.field('goodsReturned', String(fields.goodsReturned));
  return req.attach('images', samplePng, {
    filename: 'receipt.png',
    contentType: 'image/png',
  });
};
const returnRefundToWorkshop = (
  id: string,
  refundId: string,
  reason: string,
  token = c.auth.admin,
) =>
  post(
    'admin/orders/' + id + '/refunds/' + refundId + '/return-to-workshop',
    token,
    { reason },
  );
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
const confirmBody = (extra: object = {}) => ({
  refundedAmount: '130000.00',
  ...extra,
});
async function bankOrder() {
  const { body } = await c
    .checkout({ ...c.body(), paymentMethod: 'BANK_TRANSFER' })
    .expect(201);
  // Khách thấy tài khoản và mã QR ngay trong kết quả đặt hàng.
  expect(body.status).toBe('PENDING');
  expect(body.bankTransfer).toMatchObject({
    ready: true,
    overdue: false,
    bank: {
      bin: '970436',
      name: 'Vietcombank',
      accountNumber: '001234',
      accountHolder: 'TEST ONLY',
    },
    amount: '130000.00',
    currency: 'VND',
    content: body.orderCode,
    confirmation: 'MANUAL',
    qr: expect.stringMatching(/^data:image\/png;base64,/),
    payBy: body.expiresAt,
  });
  expect(body.orderCode).toMatch(/^VC\d{6}[2-9A-HJ-KM-NP-Z]{6}$/);
  const detail = await c
    .api()
    .get('/api/orders/' + body.id)
    .set('Authorization', c.auth.buyer)
    .expect(200);
  expect(detail.body.bankTransfer.qr).toMatch(/^data:image\/png;base64,/);
  expect(detail.body.workshop).toEqual({
    name: 'owner',
    slug: expect.any(String),
    contactPhone: '0912345678',
  });
  await artisan(body.id, 'confirm').expect(409);
  await artisan(body.id, 'process').expect(409);
  await artisan(body.id, 'payment', { receivedAmount: '130000.00' }).expect(
    400,
  );
  const paid = await artisan(body.id, 'payment', {
    receivedAmount: '130000.00',
    reference: randomUUID(),
  }).expect(200);
  expect(paid.body).toMatchObject({
    status: 'CONFIRMED',
    paymentStatus: 'PAID',
    confirmedAt: expect.any(String),
    bankTransfer: null,
  });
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
        acceptsBankTransfer: true,
        items: [direct],
        subtotal: '200000.00',
        shippingFee: '30000.00',
        totalAmount: '230000.00',
      },
      {
        workshopId: workshop.id,
        workshopName: 'outsider',
        acceptsBankTransfer: false,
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

it('luồng hoàn tiền 4 bước (khách -> BQL -> xưởng -> BQL duyệt), bảo vệ ảnh riêng tư và chỉ hoàn kho một lần khi xác nhận đồng thời', async () => {
  const id = await bankOrder();

  // Buyer bắt buộc phải đính kèm ít nhất 1 ảnh minh chứng và STK hợp lệ.
  await requestRefund(id, c.auth.buyer, false).expect(400);
  await post('orders/' + id + '/refunds', c.auth.buyer, {
    reason: 'Lỗi',
    bankBin: '000000',
    bankAccountNumber: '12',
    bankAccountHolder: 'A',
  }).expect(400);

  await requestRefund(id, c.auth.other).expect(404);
  await requestRefund(id, c.auth.owner).expect(403);

  // Bước 1: Buyer gửi yêu cầu kèm STK và ảnh minh chứng.
  const { body } = await requestRefund(id).expect(201);
  const refundId = body.refund.id as string;
  expect(body.refund).toMatchObject({
    status: 'PENDING_ADMIN',
    reason: 'Tranh bị rách góc',
    bank: {
      bin: '970436',
      name: 'Vietcombank',
      accountNumber: '0123456789',
      accountHolder: 'NGUYEN VAN AN',
    },
    evidenceImages: [
      {
        id: expect.any(String),
        url: expect.stringMatching(/^\/api\/orders\/.+\/refunds\/.+\/images\//),
      },
    ],
  });
  const evidenceUrl = body.refund.evidenceImages[0].url as string;

  await requestRefund(id).expect(409);
  await artisan(id, 'process').expect(409);

  // Khi BQL chưa chuyển xuống xưởng, xưởng không thấy STK khách, ảnh minh chứng hay đơn trong mục hoàn tiền.
  const workshopBefore = await c
    .api()
    .get('/api/orders/' + id)
    .set('Authorization', c.auth.owner)
    .expect(200);
  expect(workshopBefore.body.refund).toMatchObject({
    status: 'PENDING_ADMIN',
    bank: null,
    transferQr: null,
    evidenceImages: [],
  });
  await c.api().get(evidenceUrl).set('Authorization', c.auth.owner).expect(404);
  await c.api().get(evidenceUrl).set('Authorization', c.auth.other).expect(404);
  await c
    .api()
    .get(evidenceUrl)
    .set('Authorization', c.auth.buyer)
    .expect('Content-Type', /image\/webp/)
    .expect(200);
  await c
    .api()
    .get(evidenceUrl)
    .set('Authorization', c.auth.admin)
    .expect('Content-Type', /image\/webp/)
    .expect(200);
  const workshopQueueBefore = await c
    .api()
    .get('/api/artisan/orders/refunds')
    .set('Authorization', c.auth.owner)
    .expect(200);
  expect(workshopQueueBefore.body.items).toHaveLength(0);

  // Admin thấy trong hàng chờ PENDING_ADMIN và không thể confirm bỏ qua xưởng.
  const queue = await c
    .api()
    .get('/api/admin/orders/refunds?refundStatus=PENDING_ADMIN')
    .set('Authorization', c.auth.admin)
    .expect(200);
  expect(queue.body.items.some((row: { id: string }) => row.id === id)).toBe(
    true,
  );
  await resolve(id, refundId, 'confirm', confirmBody()).expect(409);

  // Bước 2: Admin chấp nhận và chuyển yêu cầu sang xưởng.
  await forwardRefund(id, refundId, {}, c.auth.buyer).expect(403);
  const forwarded = await forwardRefund(id, refundId).expect(200);
  expect(forwarded.body.refund).toMatchObject({
    status: 'AWAITING_WORKSHOP',
    forwardedAt: expect.any(String),
    adminNote: 'Đề nghị xưởng hoàn tiền sớm',
    transferQr: expect.stringMatching(/^data:image\/png;base64,/),
  });

  // Xưởng thấy đơn trong danh sách hoàn tiền, thấy STK + VietQR + xem được ảnh minh chứng khách.
  const workshopQueue = await c
    .api()
    .get('/api/artisan/orders/refunds?refundStatus=AWAITING_WORKSHOP')
    .set('Authorization', c.auth.owner)
    .expect(200);
  expect(
    workshopQueue.body.items.some((row: { id: string }) => row.id === id),
  ).toBe(true);
  const workshopDetail = await c
    .api()
    .get('/api/orders/' + id)
    .set('Authorization', c.auth.owner)
    .expect(200);
  expect(workshopDetail.body.refund).toMatchObject({
    status: 'AWAITING_WORKSHOP',
    bank: { accountNumber: '0123456789', accountHolder: 'NGUYEN VAN AN' },
    transferContent: expect.stringMatching(/^HOAN VC/),
    transferQr: expect.stringMatching(/^data:image\/png;base64,/),
    adminNote: 'Đề nghị xưởng hoàn tiền sớm',
  });
  await c
    .api()
    .get(evidenceUrl)
    .set('Authorization', c.auth.owner)
    .expect('Content-Type', /image\/webp/)
    .expect(200);

  // Chưa gửi giao dịch thì Admin vẫn không confirm được.
  await resolve(id, refundId, 'confirm', confirmBody()).expect(409);

  // Bước 3: Xưởng hoàn tiền và gửi thông tin giao dịch + ảnh biên lai lên BQL duyệt.
  const firstRef = 'FT-FIRST-' + randomUUID();
  await submitWorkshopRefund(
    id,
    refundId,
    { reference: firstRef },
    true,
    c.auth.outsider,
  ).expect(404);
  const submitted = await submitWorkshopRefund(id, refundId, {
    reference: firstRef,
    note: 'Đã chuyển qua VCB',
  }).expect(200);
  expect(submitted.body.refund).toMatchObject({
    status: 'WORKSHOP_SUBMITTED',
    reference: firstRef,
    workshopNote: 'Đã chuyển qua VCB',
    proofImages: [{ id: expect.any(String), url: expect.any(String) }],
  });
  const firstProofUrl = submitted.body.refund.proofImages[0].url as string;
  await c
    .api()
    .get(firstProofUrl)
    .set('Authorization', c.auth.admin)
    .expect('Content-Type', /image\/webp/)
    .expect(200);

  // Admin có thể trả lại xưởng yêu cầu gửi lại nếu biên lai chưa đạt.
  const returned = await returnRefundToWorkshop(
    id,
    refundId,
    'Biên lai mờ, vui lòng chụp lại',
  ).expect(200);
  expect(returned.body.refund).toMatchObject({
    status: 'AWAITING_WORKSHOP',
    reference: null,
    proofImages: [],
    adminNote: 'Biên lai mờ, vui lòng chụp lại',
  });
  await c
    .api()
    .get(firstProofUrl)
    .set('Authorization', c.auth.admin)
    .expect(200);
  for (const token of [c.auth.owner, c.auth.buyer]) {
    await c.api().get(firstProofUrl).set('Authorization', token).expect(404);
  }
  const audit = await c
    .api()
    .get('/api/orders/' + id)
    .set('Authorization', c.auth.admin)
    .expect(200);
  expect(audit.body.refundHistory).toMatchObject([
    {
      reference: firstRef,
      note: 'Đã chuyển qua VCB',
      reason: 'Biên lai mờ, vui lòng chụp lại',
      images: [{ url: firstProofUrl }],
    },
  ]);

  // Xưởng gửi lại giao dịch mới rõ nét.
  const finalRef = 'FT-FINAL-' + randomUUID();
  const resubmitted = await submitWorkshopRefund(id, refundId, {
    reference: finalRef,
    note: 'Biên lai rõ nét',
  }).expect(200);
  const finalProofUrl = resubmitted.body.refund.proofImages[0].url as string;

  // Bước 4: Admin duyệt hoàn tất, đảm bảo đồng thời chỉ hoàn kho 1 lần.
  await resolve(id, refundId, 'confirm', confirmBody(), c.auth.buyer).expect(
    403,
  );
  await resolve(
    id,
    refundId,
    'confirm',
    confirmBody({ refundedAmount: '1.00' }),
  ).expect(400);
  expect(await c.stock()).toBe(9);
  const results = await Promise.all([
    resolve(id, refundId, 'confirm', confirmBody()),
    resolve(id, refundId, 'confirm', confirmBody()),
  ]);
  expect(results.map((r) => r.status).sort((a, b) => a - b)).toEqual([
    200, 409,
  ]);
  const refunded = results.find((r) => r.status === 200)!.body;
  expect(refunded).toMatchObject({
    status: 'CANCELLED',
    paymentStatus: 'REFUNDED',
    refund: {
      status: 'REFUNDED',
      amount: '130000.00',
      reference: finalRef,
    },
  });
  // Sau khi hoàn tất, khách xem được mã giao dịch và biên lai chuyển khoản.
  const buyerAfter = await c
    .api()
    .get('/api/orders/' + id)
    .set('Authorization', c.auth.buyer)
    .expect(200);
  expect(buyerAfter.body.refund).toMatchObject({
    status: 'REFUNDED',
    reference: finalRef,
  });
  await c
    .api()
    .get(finalProofUrl)
    .set('Authorization', c.auth.buyer)
    .expect('Content-Type', /image\/webp/)
    .expect(200);
  expect(await c.stock()).toBe(10);
  await requestRefund(id).expect(409);
});

it('Admin từ chối có lý do, không thể thao tác yêu cầu cũ hoặc dùng lại mã giao dịch hoàn tiền', async () => {
  const a = await bankOrder();
  const b = await bankOrder();
  const initial = (await requestRefund(a).expect(201)).body.refund;
  const original = initial.id;
  await forwardRefund(a, original).expect(200);
  await resolve(a, original, 'reject', { reason: '  ' }).expect(400);
  await resolve(a, original, 'reject', { reason: 'Cần kiểm tra' }).expect(200);
  const rejected = await c
    .api()
    .get('/api/orders/' + a)
    .set('Authorization', c.auth.owner)
    .expect(200);
  expect(rejected.body.refund).toMatchObject({
    bank: null,
    evidenceImages: [],
  });
  await c
    .api()
    .get(initial.evidenceImages[0].url)
    .set('Authorization', c.auth.owner)
    .expect(404);
  await artisan(a, 'process').expect(200);

  // Admin tạo yêu cầu hoàn tiền hộ khách (không bắt buộc ảnh) rồi chuyển xưởng.
  const next = (await requestRefund(a, c.auth.admin, false).expect(201)).body
    .refund.id;
  await forwardRefund(a, original).expect(409);
  await forwardRefund(a, next).expect(200);
  const sharedRef = 'FT-SHARED-' + randomUUID();
  await submitWorkshopRefund(a, next, { reference: sharedRef }, false).expect(
    400,
  );
  await submitWorkshopRefund(a, next, { reference: sharedRef }).expect(200);
  await resolve(a, original, 'confirm', confirmBody()).expect(409);
  await resolve(a, next, 'confirm', confirmBody()).expect(200);

  // Đơn khác không thể dùng lại cùng mã giao dịch hoàn tiền.
  const other = (await requestRefund(b).expect(201)).body.refund.id;
  await c.db.orderRefund.update({
    where: { id: other },
    data: { bankBin: null, bankAccountNumber: null, bankAccountHolder: null },
  });
  await forwardRefund(b, other).expect(409);
  await c.db.orderRefund.update({
    where: { id: other },
    data: { ...refundBank, bankAccountNumber: '0123456789' },
  });
  await forwardRefund(b, other).expect(200);
  await submitWorkshopRefund(b, other, { reference: sharedRef }).expect(409);
  expect(await c.stock()).toBe(9);
  expect(
    await c.db.orderRefund.findUnique({ where: { id: other } }),
  ).toMatchObject({ status: 'AWAITING_WORKSHOP', resolvedAt: null });
});

it('COD đã giao chỉ gửi hoàn tiền và hoàn kho khi xác nhận hàng đã về xưởng', async () => {
  const { body } = await c.checkout().expect(201);
  expect(body.bankTransfer).toBeNull();
  await requestRefund(body.id).expect(409);
  for (const action of ['confirm', 'process', 'ship', 'deliver'])
    await artisan(body.id, action).expect(200);
  await artisan(body.id, 'payment', { receivedAmount: '130000.00' }).expect(
    200,
  );
  const refundId = (await requestRefund(body.id).expect(201)).body.refund.id;
  await forwardRefund(body.id, refundId).expect(200);

  const ref = 'FT-COD-' + randomUUID();
  await submitWorkshopRefund(body.id, refundId, { reference: ref }).expect(400);
  await submitWorkshopRefund(body.id, refundId, {
    reference: ref,
    goodsReturned: true,
  }).expect(200);

  await resolve(
    body.id,
    refundId,
    'confirm',
    confirmBody({ goodsReturned: false }),
  ).expect(400);
  expect(await c.stock()).toBe(9);
  await resolve(
    body.id,
    refundId,
    'confirm',
    confirmBody({ goodsReturned: true }),
  ).expect(200);
  expect(await c.stock()).toBe(10);
});

it('quá hạn chuyển khoản thì ẩn tài khoản nhưng vẫn báo hạn đối soát', async () => {
  const { body } = await c
    .checkout({ ...c.body(), paymentMethod: 'BANK_TRANSFER' })
    .expect(201);
  await c.db.order.update({
    where: { id: body.id },
    data: { expiresAt: new Date(Date.now() - 1000) },
  });
  const { body: late } = await c
    .api()
    .get('/api/orders/' + body.id)
    .set('Authorization', c.auth.buyer)
    .expect(200);
  expect(late.bankTransfer).toMatchObject({
    ready: false,
    overdue: true,
    bank: null,
    qr: null,
    confirmBy: expect.any(String),
  });
  await artisan(body.id, 'payment', {
    receivedAmount: '130000.00',
    reference: randomUUID(),
  }).expect(200);
});

it('xưởng chưa khai tài khoản thì khách chỉ đặt được COD', async () => {
  const bank = (method: 'put' | 'delete') =>
    c
      .api()
      [method]('/api/workshops/me/bank-account')
      .set('Authorization', c.auth.owner);
  const preview = async () =>
    (await post('orders/preview', c.auth.buyer, { items: c.body().items })).body
      .checkoutGroups[0];
  expect(await preview()).toMatchObject({ acceptsBankTransfer: true });
  const transfer = { ...c.body(), paymentMethod: 'BANK_TRANSFER' };
  const { body: waiting } = await c.checkout(transfer).expect(201);
  // Còn đơn chờ chuyển khoản thì không gỡ được tài khoản.
  await bank('delete').expect(409);
  await post('orders/' + waiting.id + '/cancel', c.auth.buyer, {
    expectedStatus: 'PENDING',
  }).expect(200);
  const removed = await bank('delete').expect(200);
  expect(removed.body.bankAccountNumber).toBeNull();
  expect(await preview()).toMatchObject({ acceptsBankTransfer: false });
  await c.checkout(transfer).expect(409);
  await c.checkout(c.body()).expect(201);

  const account = {
    bankBin: '970436',
    accountNumber: '0011 2233-44',
    accountHolder: ' Nguyễn Văn  Đức ',
  };
  await bank('put')
    .send({ ...account, bankBin: '000000' })
    .expect(400);
  await bank('put')
    .send({ ...account, accountNumber: '12' })
    .expect(400);
  const saved = await bank('put').send(account).expect(200);
  expect(saved.body).toMatchObject({
    bankBin: '970436',
    bankAccountNumber: '0011223344',
    bankAccountHolder: 'NGUYEN VAN DUC',
  });
  await c.checkout(transfer).expect(201);
});

it('trang công khai không lộ số điện thoại và tài khoản của xưởng', async () => {
  const { slug } = await c.db.workshop.findUniqueOrThrow({
    where: { id: c.workshopId },
  });
  for (const path of [
    'workshops?limit=100',
    'workshops/map',
    'workshops/' + slug,
    'artworks?limit=100',
    'artworks/' + c.artworkId,
  ]) {
    const { text } = await c
      .api()
      .get('/api/' + path)
      .expect(200);
    expect(text).not.toMatch(/contactPhone|bankBin|bankAccount|0912345678/);
  }
});
