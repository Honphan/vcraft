import { useApi } from './e2e-context.js';
const c = useApi();

const admin = (method: 'get' | 'post' | 'put' | 'patch', path: string) =>
  c.api()[method](path).set('Authorization', c.auth.admin);
const changeStatus = (id: string, token: string, body: object) =>
  c
    .api()
    .patch('/api/rfqs/' + id + '/status')
    .set('Authorization', token)
    .send(body);

/** Yêu cầu đã phân bổ xong cho một xưởng, version 3. */
async function selected() {
  const { id, bidId } = await c.bidding();
  await admin('put', '/api/rfqs/' + id + '/selection')
    .send({ version: 2, items: [{ bidId, allocatedQuantity: 10 }] })
    .expect(200);
  return { id, bidId };
}

it('BQL thấy yêu cầu đã gửi, không thấy bản nháp', async () => {
  const draft = await c.draft();
  const sent = await c.draft();
  await c.send(sent).expect(201);
  const { body } = await admin('get', '/api/admin/rfqs?limit=100&q=tranh dong');
  const ids = body.items.map((r: { id: string }) => r.id);
  expect(ids).toContain(sent);
  expect(ids).not.toContain(draft);
  expect(body.items[0]).toMatchObject({
    buyer: { fullName: 'buyer' },
    _count: { invitations: 1, bids: 0 },
  });
  const search = async (q: string) =>
    (
      await admin('get', '/api/admin/rfqs?limit=100&q=' + encodeURIComponent(q))
    ).body.items.map((r: { id: string }) => r.id);
  await c.db.user.update({
    where: { id: c.buyerId },
    data: { fullName: 'Trần Thị Bưởi' },
  });
  expect(await search('tran thi buoi')).toEqual([sent]);
  expect(await search('khong co ai')).toEqual([]);
  for (const token of [c.auth.buyer, c.auth.owner])
    await c
      .api()
      .get('/api/admin/rfqs')
      .set('Authorization', token)
      .expect(403);
});

it('BQL mời thêm xưởng khi còn nhận báo giá, không mời trùng', async () => {
  const id = await c.draft();
  const invite = (version: number, workshopIds: string[]) =>
    admin('post', '/api/admin/rfqs/' + id + '/invitations').send({
      version,
      workshopIds,
    });
  await invite(0, [c.outsiderWorkshopId]).expect(409);
  await c.send(id).expect(201);
  await invite(1, [c.workshopId]).expect(409);
  await invite(1, [c.workshopId, c.outsiderWorkshopId]).expect(201);
  await invite(1, [c.outsiderWorkshopId]).expect(409);
  await c.bid(id, c.auth.outsider).expect(201);
  expect((await c.state(id)).invitations).toHaveLength(2);
  await c.db.workshop.update({
    where: { id: c.outsiderWorkshopId },
    data: { approvalStatus: 'REJECTED' },
  });
  const other = await c.draft();
  await c.send(other).expect(201);
  await admin('post', '/api/admin/rfqs/' + other + '/invitations')
    .send({ version: 1, workshopIds: [c.outsiderWorkshopId] })
    .expect(400);
});

it('BQL phân bổ và bắt đầu sản xuất, chỉ khách xác nhận đã nhận', async () => {
  const { id } = await selected();
  await admin('get', '/api/rfqs/' + id + '/bids').expect(200);
  await changeStatus(id, c.auth.admin, {
    version: 3,
    status: 'IN_PRODUCTION',
  }).expect(200);
  await changeStatus(id, c.auth.admin, {
    version: 4,
    status: 'DELIVERED',
  }).expect(403);
  expect(await c.state(id)).toMatchObject({
    status: 'IN_PRODUCTION',
    bids: [{ allocation: { status: 'IN_PRODUCTION' } }],
  });
});

it('chỉ mở liên hệ hai bên sau khi khách chọn báo giá', async () => {
  const { id, bidId } = await c.bidding();
  const get = async (path: string, token: string) =>
    (
      await c
        .api()
        .get('/api/' + path)
        .set('Authorization', token)
        .expect(200)
    ).body;
  const mine = async () => {
    const invited = await get('rfqs/invited', c.auth.owner);
    const bids = await get('bids/mine', c.auth.owner);
    return [
      (await get('rfqs/' + id, c.auth.owner)).buyer,
      invited.items.find((r: { id: string }) => r.id === id).buyer,
      bids.items.find((b: { id: string }) => b.id === bidId).rfq.buyer,
    ];
  };
  const phone = async () =>
    (await get('rfqs/' + id + '/bids', c.auth.buyer))[0].workshop.contactPhone;
  expect(await mine()).toEqual([undefined, undefined, undefined]);
  expect(await phone()).toBeUndefined();
  await admin('put', '/api/rfqs/' + id + '/selection')
    .send({ version: 2, items: [{ bidId, allocatedQuantity: 10 }] })
    .expect(200);
  for (const buyer of await mine())
    expect(buyer).toMatchObject({
      fullName: 'buyer',
      email: expect.stringContaining('@test.invalid'),
    });
  expect(await phone()).toBe('0912345678');
});

it('chỉ BQL hủy được khi đang sản xuất, bắt buộc ghi lý do', async () => {
  const { id } = await selected();
  await changeStatus(id, c.auth.buyer, {
    version: 3,
    status: 'IN_PRODUCTION',
  }).expect(200);
  const cancel = { version: 4, status: 'CANCELLED' };
  await changeStatus(id, c.auth.buyer, { ...cancel, reason: 'Đổi ý' }).expect(
    409,
  );
  await changeStatus(id, c.auth.admin, cancel).expect(400);
  await changeStatus(id, c.auth.admin, { ...cancel, reason: '  ' }).expect(400);
  await changeStatus(id, c.auth.admin, {
    ...cancel,
    reason: 'Xưởng gặp hỏa hoạn',
  }).expect(200);
  expect(await c.state(id)).toMatchObject({
    status: 'CANCELLED',
    cancelReason: 'Xưởng gặp hỏa hoạn',
    bids: [{ allocation: { status: 'CANCELLED' } }],
  });
});

it('hủy khi đang sản xuất vẫn giữ phần việc xưởng đã làm xong', async () => {
  const { id } = await selected();
  await changeStatus(id, c.auth.admin, {
    version: 3,
    status: 'IN_PRODUCTION',
  }).expect(200);
  await c.db.orderAllocation.updateMany({
    where: { bid: { rfqId: id } },
    data: { status: 'COMPLETED' },
  });
  await changeStatus(id, c.auth.admin, {
    version: 4,
    status: 'CANCELLED',
    reason: 'Khách không nhận',
  }).expect(200);
  expect(await c.state(id)).toMatchObject({
    status: 'CANCELLED',
    bids: [{ status: 'ACCEPTED', allocation: { status: 'COMPLETED' } }],
  });
});

it('tách yêu cầu theo lô: tạo tất cả hoặc không tạo gì', async () => {
  const bulk = (items: object[]) =>
    c
      .api()
      .post('/api/rfqs/bulk')
      .set('Authorization', c.auth.buyer)
      .send({ items });
  const item = { title: 'Tranh Tết', quantity: 5, artworkId: c.artworkId };
  const hidden = await c.artwork(1);
  await c.db.artwork.update({
    where: { id: hidden.id },
    data: { status: 'DRAFT' },
  });
  await bulk([item, { ...item, artworkId: hidden.id }]).expect(400);
  await bulk([item, { ...item, quantity: 0 }]).expect(400);
  await bulk([]).expect(400);
  expect(await c.db.rfq.count({ where: { buyerId: c.buyerId } })).toBe(0);
  const { body } = await bulk([item, { ...item, quantity: 7 }]).expect(201);
  expect(body.map((r: { quantity: number }) => r.quantity)).toEqual([5, 7]);
});

it('không gắn được tranh nháp vào yêu cầu khi tạo hoặc sửa', async () => {
  const id = await c.draft();
  await c.db.artwork.update({
    where: { id: c.artworkId },
    data: { status: 'DRAFT' },
  });
  const rfq = { title: 'Dò tranh nháp', quantity: 1, artworkId: c.artworkId };
  await c
    .api()
    .post('/api/rfqs')
    .set('Authorization', c.auth.buyer)
    .send(rfq)
    .expect(400);
  await c
    .api()
    .patch('/api/rfqs/' + id)
    .set('Authorization', c.auth.buyer)
    .send({ version: 0, artworkId: c.artworkId })
    .expect(400);
});

it.each([
  { quantity: 1_000_001 },
  { quantity: 99_999_999_999 },
  { title: null },
  { title: 'Có ký tự \u0000' },
  { requiredDate: '2020-01-01' },
])('trả 400 thay vì lỗi máy chủ khi yêu cầu sai: %j', async (change) => {
  const id = await c.draft();
  await c
    .api()
    .post('/api/rfqs')
    .set('Authorization', c.auth.buyer)
    .send({ title: 'Tranh', quantity: 1, ...change })
    .expect(400);
  await c
    .api()
    .patch('/api/rfqs/' + id)
    .set('Authorization', c.auth.buyer)
    .send({ version: 0, ...change })
    .expect(400);
});

it('báo giá phải có đơn giá lớn hơn 0', async () => {
  const id = await c.draft();
  await c.send(id).expect(201);
  await c
    .api()
    .post('/api/rfqs/' + id + '/bids')
    .set('Authorization', c.auth.owner)
    .send({ offeredQuantity: 10, unitPrice: 0, leadDays: 3 })
    .expect(400);
});
