import { useApi } from './e2e-context.js';
const c = useApi();
import sharp from 'sharp';
const png = () =>
  sharp({
    create: { width: 600, height: 400, channels: 3, background: 'green' },
  })
    .png()
    .toBuffer();
const upload = (data: Buffer, token = c.auth.owner) =>
  c
    .api()
    .post('/api/artworks/' + c.artworkId + '/images')
    .set('Authorization', token)
    .attach('images', data, 'photo.png');
async function empty() {
  expect(c.files.size).toBe(0);
  expect(
    await c.db.artworkImage.count({ where: { artworkId: c.artworkId } }),
  ).toBe(0);
  expect(
    (await c.db.artwork.findUniqueOrThrow({ where: { id: c.artworkId } }))
      .coverUrl,
  ).toBeNull();
}
it('kiểm tra dữ liệu ảnh và MIME, không tin đuôi tệp', async () => {
  const bytes = await png();
  const send = (filename: string, contentType: string) =>
    c
      .api()
      .post('/api/artworks/' + c.artworkId + '/images')
      .set('Authorization', c.auth.owner)
      .attach('images', bytes, { filename, contentType });
  await send('anh.jpg', 'image/jpeg').expect(415);
  await empty();
  await send('anh.bin', 'image/png').expect(201);
});
it('UP-01 ảnh giả mang tên PNG', async () => {
  await upload(Buffer.from('invalid image')).expect(422);
  await empty();
});
it('UP-02 file vượt 10 MiB', async () => {
  await upload(Buffer.alloc(10 * 1024 * 1024 + 1)).expect(413);
  await empty();
});
it('chấp nhận đúng 10 MiB, chỉ trả URL và xóa đủ biến thể bằng khóa nội bộ', async () => {
  const data = Buffer.alloc(10 * 1024 * 1024);
  (await png()).copy(data);
  const { body } = await upload(data).expect(201);
  expect(body[0].url).toMatch(/-large.webp$/);
  expect(body[0]).not.toHaveProperty('cloudinaryPublicId');
  expect(c.files.size).toBe(3);
  await c
    .api()
    .delete('/api/artworks/' + c.artworkId + '/images/' + body[0].id)
    .set('Authorization', c.auth.owner)
    .expect(204);
  expect(c.files.size).toBe(0);
});

it('xóa ảnh bìa thì chuyển sang ảnh kế tiếp, hết ảnh thì bỏ bìa', async () => {
  const data = await png();
  const { body } = await upload(data).attach('images', data, 'b.png');
  const cover = async () =>
    (await c.db.artwork.findUniqueOrThrow({ where: { id: c.artworkId } }))
      .coverUrl;
  const remove = (id: string) =>
    c
      .api()
      .delete('/api/artworks/' + c.artworkId + '/images/' + id)
      .set('Authorization', c.auth.owner)
      .expect(204);
  expect(await cover()).toBe(body[0].url);
  await remove(body[0].id);
  expect(await cover()).toBe(body[1].url);
  await remove(body[1].id);
  expect(await cover()).toBeNull();
});

it('nhận 10 ảnh từ ImageUploader và chặn ảnh thứ 11', async () => {
  const data = await png();
  const add = (count: number) => {
    const req = c
      .api()
      .post('/api/artworks/' + c.artworkId + '/images')
      .set('Authorization', c.auth.owner);
    for (let i = 0; i < count; i++) req.attach('images', data, 'photo.png');
    return req;
  };
  await add(11).expect(400);
  await empty();
  const { body } = await add(10).expect(201);
  expect(body).toHaveLength(10);
  await add(1).expect(409);
  expect(c.files.size).toBe(30);
});

it('UP-03 không upload vào tranh xưởng khác', async () => {
  await upload(await png(), c.auth.outsider).expect(404);
  await empty();
});
it('UP-04 cùng URL trả 404 sau khi ẩn lô', async () => {
  const { body: batch } = await c
    .api()
    .post('/api/batches')
    .set('Authorization', c.auth.owner)
    .send({
      quantity: 1,
      artworkId: c.artworkId,
      batchCode: c.artworkId.toUpperCase(),
      publicVisible: true,
    })
    .expect(201);
  const path = '/api/batches/' + batch.id;
  const { body: step } = await c
    .api()
    .post(path + '/steps')
    .set('Authorization', c.auth.owner)
    .send({
      title: 'In tranh',
      occurredAt: new Date().toISOString(),
      kind: 'PRINTING',
    })
    .expect(201);
  await c
    .api()
    .get(path + '/qr')
    .set('Authorization', c.auth.owner)
    .expect(200)
    .expect('Content-Type', /image\/png/);
  const add = (token: string) =>
    c
      .api()
      .post(path + '/steps/' + step.id + '/images')
      .set('Authorization', token);
  const data = await png();
  await add(c.auth.buyer).attach('images', data, 'file.png').expect(403);
  await add(c.auth.outsider).attach('images', data, 'file.png').expect(404);
  const { body } = await add(c.auth.admin)
    .attach('images', data, 'file.png')
    .expect(201);
  const url = '/api/v1/trace/images/' + body[0].id;
  const trace = '/api/public/trace/' + batch.batchCode;
  await c.api().get(trace).expect(200);
  const setStatus = (status: 'DRAFT' | 'ARCHIVED') =>
    c.db.artwork.update({ where: { id: c.artworkId }, data: { status } });
  await setStatus('DRAFT');
  await c.api().get(trace).expect(404);
  await c.api().get(url).expect(404);
  await setStatus('ARCHIVED');
  const result = await c.api().get(trace).expect(200);
  expect(result.body.artwork.status).toBe('ARCHIVED');
  expect(result.body.steps[0].images[0]).toMatchObject({ id: body[0].id, url });
  const extra = (count: number) => {
    const req = add(c.auth.owner);
    for (let i = 0; i < count; i++) req.attach('images', data, 'file.png');
    return req;
  };
  await extra(7).expect(400);
  await extra(6).expect(409);
  expect(c.files.size).toBe(1);
  const full = await extra(5).expect(201);
  expect(full.body).toHaveLength(6);
  await extra(1).expect(409);
  expect(c.files.size).toBe(6);
  expect(body[0].url).toBe(url);
  expect(body[0]).not.toHaveProperty('cloudinaryPublicId');
  await c
    .api()
    .get(url)
    .expect(200)
    .expect('Cache-Control', /no-store/);
  await c
    .api()
    .patch(path)
    .set('Authorization', c.auth.owner)
    .send({ publicVisible: false })
    .expect(200);
  await c.api().get(url).expect(404);
  await c.api().get(trace).expect(404);
  expect(
    (await c.db.productionBatch.findUniqueOrThrow({ where: { id: batch.id } }))
      .publicVisible,
  ).toBe(false);
  expect(
    await c.db.productionStepImage.count({ where: { stepId: step.id } }),
  ).toBe(6);
});
it('UP-05 lỗi PostgreSQL sau upload phải dọn các biến thể', async () => {
  const put = vi.spyOn(c.files, 'set');
  await c.db.$executeRawUnsafe(
    'ALTER TABLE artwork_images ADD CONSTRAINT e2e_reject_image CHECK (false) NOT VALID',
  );
  try {
    const result = await upload(await png());
    expect([400, 500]).toContain(result.status);
    expect(put).toHaveBeenCalledTimes(3);
    await empty();
  } finally {
    put.mockRestore();
    await c.db.$executeRawUnsafe(
      'ALTER TABLE artwork_images DROP CONSTRAINT e2e_reject_image',
    );
  }
});

it('ảnh bìa tin tức: thêm, thay, bỏ và dọn kho khi xóa bài', async () => {
  const { body: post } = await c
    .api()
    .post('/api/admin/news')
    .set('Authorization', c.auth.admin)
    .send({
      title: 'Tin có ảnh bìa',
      body: 'Nội dung bài tin',
      isPublished: true,
    })
    .expect(201);
  expect(post.coverUrl).toBeNull();
  const path = '/api/admin/news/' + post.id;
  const data = await png();
  const put = (token = c.auth.admin, image = data) =>
    c
      .api()
      .put(path + '/cover')
      .set('Authorization', token)
      .attach('image', image, 'cover.png');

  await put(c.auth.owner).expect(403);
  await put(c.auth.admin, Buffer.from('invalid image')).expect(422);
  expect(c.files.size).toBe(0);

  const first = await put().expect(200);
  expect(first.body.coverUrl).toMatch(/-large.webp$/);
  expect(first.body).not.toHaveProperty('coverPublicId');
  expect(c.files.size).toBe(3);

  const second = await put().expect(200);
  expect(second.body.coverUrl).not.toBe(first.body.coverUrl);
  expect(c.files.size).toBe(3);
  const shown = await c
    .api()
    .get('/api/news/' + post.slug)
    .expect(200);
  expect(shown.body.coverUrl).toBe(second.body.coverUrl);
  expect(shown.body).not.toHaveProperty('coverPublicId');

  const cleared = await c
    .api()
    .delete(path + '/cover')
    .set('Authorization', c.auth.admin)
    .expect(200);
  expect(cleared.body.coverUrl).toBeNull();
  expect(c.files.size).toBe(0);

  await put().expect(200);
  await c.api().delete(path).set('Authorization', c.auth.admin).expect(204);
  expect(c.files.size).toBe(0);
  await put().expect(404);
  expect(c.files.size).toBe(0);
});
