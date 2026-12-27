import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { hashPassword } from '../src/common/utils/password.util.js';
import { useApi } from './e2e-context.js';
const c = useApi({
  RATE_LOGIN: '100',
  PASSWORD_RESET_PREVIEW: 'true',
  SMTP_HOST: '',
});

const as = (
  token: string,
  method: 'get' | 'post' | 'put' | 'patch' | 'delete',
  path: string,
) =>
  c
    .api()
    [method]('/api' + path)
    .set('Authorization', token);
const png = () =>
  sharp({
    create: { width: 600, height: 400, channels: 3, background: 'red' },
  })
    .png()
    .toBuffer();
const slugOf = async (id: string) =>
  (await c.db.workshop.findUniqueOrThrow({ where: { id } })).slug;

async function account(mustChangePassword = false) {
  const email = randomUUID() + '@test.invalid';
  await c.db.user.create({
    data: {
      role: 'BUYER',
      email,
      fullName: 'Tạm',
      mustChangePassword,
      passwordHash: await hashPassword('Mat-khau-cu-1'),
    },
  });
  const login = (password: string) =>
    c.api().post('/api/auth/login').send({ email, password });
  return { email, login };
}

it('tài khoản dùng mật khẩu tạm phải đổi trước khi làm việc khác', async () => {
  const { login } = await account(true);
  const first = await login('Mat-khau-cu-1').expect(200);
  expect(first.body.user.mustChangePassword).toBe(true);
  const token = 'Bearer ' + first.body.accessToken;
  const blocked = await as(token, 'get', '/orders/mine').expect(403);
  expect(blocked.body.code).toBe('PASSWORD_CHANGE_REQUIRED');
  await as(token, 'get', '/auth/me').expect(200);
  const change = (currentPassword: string, newPassword: string) =>
    as(token, 'post', '/auth/change-password').send({
      currentPassword,
      newPassword,
    });
  await change('sai-mat-khau', 'Mat-khau-moi-1').expect(400);
  await change('Mat-khau-cu-1', 'Mat-khau-cu-1').expect(400);
  await change('Mat-khau-cu-1', 'á'.repeat(40)).expect(400);
  const changed = await change('Mat-khau-cu-1', 'Mat-khau-moi-1').expect(200);
  expect(changed.body.user.mustChangePassword).toBe(false);
  await as('Bearer ' + changed.body.accessToken, 'get', '/orders/mine').expect(
    200,
  );
  // Phiên cũ bị thu hồi, phiên mới dùng được.
  const refresh = (cookies: unknown) =>
    c
      .api()
      .post('/api/auth/refresh')
      .set('X-Vcraft-Session', '1')
      .set('Cookie', cookies as string[]);
  await refresh(first.headers['set-cookie']).expect(401);
  await refresh(changed.headers['set-cookie']).expect(200);
  await login('Mat-khau-cu-1').expect(401);
});

it('đổi và đặt lại mật khẩu thu hồi JWT cũ và liên kết trước đó', async () => {
  const { email, login } = await account();
  const first = await login('Mat-khau-cu-1').expect(200);
  const old = 'Bearer ' + first.body.accessToken;
  const link = async () => {
    const res = await c
      .api()
      .post('/api/auth/forgot-password')
      .send({ email })
      .expect(200);
    return new URL(res.body.previewUrl).searchParams.get('token');
  };
  const reset = (token: string | null) =>
    c
      .api()
      .post('/api/auth/reset-password')
      .send({ token, newPassword: 'Mat-khau-moi-2' });
  const stale = await link();
  const changed = await as(old, 'post', '/auth/change-password')
    .send({
      currentPassword: 'Mat-khau-cu-1',
      newPassword: 'Mat-khau-moi-1',
    })
    .expect(200);
  await as(old, 'get', '/auth/me').expect(401);
  await reset(stale).expect(400);
  await reset(await link()).expect(200);
  await as('Bearer ' + changed.body.accessToken, 'get', '/auth/me').expect(401);
});

it('đăng nhập dọn phiên đã hết hạn của chính người đó', async () => {
  const { email, login } = await account();
  const { id: userId } = await c.db.user.findUniqueOrThrow({
    where: { email },
  });
  await c.db.authSession.create({
    data: { userId, refreshTokenHash: randomUUID(), expiresAt: new Date(0) },
  });
  await login('Mat-khau-cu-1').expect(200);
  expect(await c.db.authSession.count({ where: { userId } })).toBe(1);
});

it('BQL không tự khóa được tài khoản của mình', async () => {
  const { body } = await as(c.auth.admin, 'get', '/auth/me').expect(200);
  await as(c.auth.admin, 'patch', '/admin/users/' + body.id + '/status')
    .send({ status: 'LOCKED' })
    .expect(400);
});

it('khóa chủ xưởng thì ẩn xưởng, tranh và chặn mua, nhưng QR vẫn mở được', async () => {
  const slug = await slugOf(c.workshopId);
  const batch = await c.db.productionBatch.create({
    data: {
      artworkId: c.artworkId,
      batchCode: 'QR-' + randomUUID().slice(0, 8).toUpperCase(),
      quantity: 1,
      publicVisible: true,
    },
  });
  const check = async (status: number) => {
    await c
      .api()
      .get('/api/workshops/' + slug)
      .expect(status);
    await c
      .api()
      .get('/api/artworks/' + c.artworkId)
      .expect(status);
    await c
      .api()
      .get('/api/public/trace/' + batch.batchCode)
      .expect(200);
  };
  await check(200);
  await c.db.user.update({
    where: { id: c.ownerId },
    data: { status: 'LOCKED' },
  });
  await check(404);
  const list = await c.api().get('/api/artworks?workshopId=' + c.workshopId);
  expect(list.body.items).toEqual([]);
  await c.checkout().expect(409);
  expect(await c.stock()).toBe(10);
});

it('từ chối xưởng cần lý do, chủ xưởng gửi duyệt lại được', async () => {
  const review = (body: object) =>
    as(
      c.auth.admin,
      'patch',
      '/admin/workshops/' + c.workshopId + '/review',
    ).send(body);
  await as(c.auth.owner, 'post', '/workshops/me/resubmit').expect(409);
  await review({ approvalStatus: 'REJECTED' }).expect(400);
  await review({ approvalStatus: 'REJECTED', note: 'Thiếu địa chỉ' }).expect(
    200,
  );
  const mine = await as(c.auth.owner, 'get', '/workshops/me').expect(200);
  expect(mine.body.reviewNote).toBe('Thiếu địa chỉ');
  const again = await as(c.auth.owner, 'post', '/workshops/me/resubmit').expect(
    200,
  );
  expect(again.body.approvalStatus).toBe('PENDING');
  await review({ approvalStatus: 'APPROVED' }).expect(200);
  const { body } = await c
    .api()
    .get('/api/workshops/' + (await slugOf(c.workshopId)))
    .expect(200);
  expect(body).not.toHaveProperty('reviewNote');
  expect(body).not.toHaveProperty('approvedById');
});

it('chứng nhận chỉ công khai sau khi BQL xác minh, đổi ảnh phải xác minh lại', async () => {
  const slug = await slugOf(c.workshopId);
  const shown = async () =>
    (
      await c
        .api()
        .get('/api/workshops/' + slug)
        .expect(200)
    ).body.certificates;
  const { body: cert } = await as(
    c.auth.owner,
    'post',
    '/workshops/me/certificates',
  )
    .send({ name: 'OCOP 4 sao', issuer: 'UBND tỉnh', issuedOn: '2025-01-01' })
    .expect(201);
  const image = (token: string) =>
    png().then((data) =>
      as(
        token,
        'put',
        '/workshops/me/certificates/' + cert.id + '/image',
      ).attach('image', data, 'chung-nhan.png'),
    );
  const verify = (token: string) =>
    as(token, 'patch', '/admin/workshops/certificates/' + cert.id).send({
      verified: true,
    });
  expect(await shown()).toEqual([]);
  await verify(c.auth.owner).expect(403);
  await verify(c.auth.admin).expect(200);
  expect(await shown()).toMatchObject([{ id: cert.id, name: 'OCOP 4 sao' }]);
  expect((await image(c.auth.outsider)).status).toBe(404);
  const uploaded = await image(c.auth.owner);
  expect(uploaded.status).toBe(200);
  expect(uploaded.body).toMatchObject({ verifiedAt: null });
  expect(uploaded.body).not.toHaveProperty('imageKey');
  expect(await shown()).toEqual([]);
  const stored = c.files.size;
  expect(stored).toBeGreaterThan(0);
  await image(c.auth.owner);
  expect(c.files.size).toBe(stored);
  const path = '/workshops/me/certificates/' + cert.id;
  await as(c.auth.outsider, 'delete', path).expect(404);
  await as(c.auth.owner, 'delete', path).expect(204);
  expect(c.files.size).toBe(0);
});

it('lô chỉ đi tới, tự ghi thời gian, và giữ tranh không bị xóa', async () => {
  const { body: batch } = await as(c.auth.owner, 'post', '/batches')
    .send({ artworkId: c.artworkId, quantity: 5 })
    .expect(201);
  const update = (body: object) =>
    as(c.auth.owner, 'patch', '/batches/' + batch.id).send(body);
  const started = await update({ status: 'IN_PROGRESS' }).expect(200);
  expect(started.body.startedAt).not.toBeNull();
  expect(started.body.completedAt).toBeNull();
  // Lô chưa ghi công đoạn nào thì chưa thể gọi là hoàn thành.
  await update({ status: 'COMPLETED' }).expect(409);
  const steps = '/batches/' + batch.id + '/steps';
  const step = {
    title: 'In tranh',
    occurredAt: new Date().toISOString(),
    kind: 'PRINTING',
  };
  const { body: first } = await as(c.auth.owner, 'post', steps)
    .send(step)
    .expect(201);
  const done = await update({ status: 'COMPLETED' }).expect(200);
  // Nhật ký khóa lại sau khi hoàn thành, nhưng vẫn ẩn hoặc hiện được trang QR.
  await as(c.auth.owner, 'post', steps).send(step).expect(409);
  await as(c.auth.owner, 'patch', steps + '/' + first.id)
    .send({ title: 'Sửa lại' })
    .expect(409);
  await as(c.auth.owner, 'delete', steps + '/' + first.id).expect(409);
  await as(c.auth.owner, 'post', steps + '/' + first.id + '/images')
    .attach('images', await png(), 'a.png')
    .expect(409);
  await update({ quantity: 6 }).expect(409);
  await update({ publicVisible: true }).expect(200);
  await c
    .api()
    .get('/api/public/trace/' + batch.batchCode.toLowerCase())
    .expect(200);
  expect(done.body.startedAt).toBe(started.body.startedAt);
  expect(done.body.completedAt).not.toBeNull();
  await update({ status: 'PLANNED' }).expect(409);
  await update({ quantity: 99_999_999_999 }).expect(400);
  await as(c.auth.owner, 'delete', '/artworks/' + c.artworkId).expect(409);
  const list = await as(c.auth.owner, 'get', '/batches').expect(200);
  expect(list.body).toMatchObject({
    items: [{ id: batch.id }],
    meta: { total: 1 },
  });
});

it('chủ xưởng đọc được bản nháp của mình, người khác thì không', async () => {
  await c.db.artwork.update({
    where: { id: c.artworkId },
    data: { status: 'DRAFT' },
  });
  const path = '/artworks/mine/' + c.artworkId;
  await as(c.auth.owner, 'get', path).expect(200);
  await as(c.auth.outsider, 'get', path).expect(404);
  await c
    .api()
    .get('/api/artworks/' + c.artworkId)
    .expect(404);
});

it('tìm tranh không cần gõ dấu, ký tự đặc biệt được hiểu nguyên văn', async () => {
  const mark = randomUUID().slice(0, 8);
  await c.db.artwork.update({
    where: { id: c.artworkId },
    data: { title: 'Đám cưới chuột ' + mark },
  });
  const total = async (q: string) =>
    (await c.api().get('/api/artworks').query({ q }).expect(200)).body.meta
      .total;
  expect(await total('dam cuoi chuot ' + mark)).toBe(1);
  expect(await total('ĐÁM CƯỚI CHUỘT ' + mark)).toBe(1);
  expect(await total('%' + mark)).toBe(0);
});

it.each(['page=99999999999', 'page=0', 'q=%00', 'q=' + 'a'.repeat(201)])(
  'trả 400 cho truy vấn ?%s',
  async (query) => {
    await c
      .api()
      .get('/api/artworks?' + query)
      .expect(400);
  },
);

it('gửi đủ header bảo mật', async () => {
  const { headers } = await c.api().get('/api/artworks').expect(200);
  expect(headers['x-content-type-options']).toBe('nosniff');
  expect(headers).not.toHaveProperty('x-powered-by');
});

it('BQL xem đơn của mọi xưởng', async () => {
  const { body } = await c.checkout().expect(201);
  const list = await as(c.auth.admin, 'get', '/admin/orders').expect(200);
  expect(list.body.items).toContainEqual(
    expect.objectContaining({ id: body.id }),
  );
  await as(c.auth.owner, 'get', '/admin/orders').expect(403);
});
