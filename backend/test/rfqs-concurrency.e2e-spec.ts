import { useApi } from './e2e-context.js';
const c = useApi();
it('RFQ-03 sửa và gửi cùng version chỉ một request thắng', async () => {
  const id = await c.draft();
  const [edit, send] = await Promise.all([
    c
      .api()
      .patch('/api/rfqs/' + id)
      .set('Authorization', c.auth.buyer)
      .send({ version: 0, quantity: 20 }),
    c.send(id),
  ]);
  expect([edit.status, send.status]).toEqual(
    edit.status === 200 ? [200, 409] : [409, 201],
  );
  const rfq = await c.state(id);
  expect(rfq).toMatchObject({
    status: edit.status === 200 ? 'DRAFT' : 'SENT',
    quantity: edit.status === 200 ? 20 : 10,
    version: 1,
  });
  expect(rfq.invitations).toHaveLength(edit.status === 200 ? 0 : 1);
});
it('RFQ-04 rút và chấp nhận báo giá đồng thời', async () => {
  const { id, bidId } = await c.bidding();
  const [withdraw, accept] = await Promise.all([
    c
      .api()
      .patch('/api/bids/' + bidId + '/withdraw')
      .set('Authorization', c.auth.owner),
    c.accept(id, bidId),
  ]);
  const won = accept.status === 201;
  expect([withdraw.status, accept.status]).toEqual(
    won ? [409, 201] : [200, 409],
  );
  expect(await c.state(id)).toMatchObject({
    status: won ? 'ACCEPTED' : 'BIDDING',
    version: 3,
    bids: [{ status: won ? 'ACCEPTED' : 'WITHDRAWN', allocation: null }],
  });
});
it('RFQ-05 chấp nhận đồng thời chỉ một lần thành công', async () => {
  const { id, bidId } = await c.bidding();
  const res = await Promise.all([c.accept(id, bidId), c.accept(id, bidId)]);
  expect(res.map((r) => r.status).sort((a, b) => a - b)).toEqual([201, 409]);
  expect(await c.state(id)).toMatchObject({
    status: 'ACCEPTED',
    version: 3,
    bids: [{ status: 'ACCEPTED', allocation: null }],
  });
});
