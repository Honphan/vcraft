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
it('UP-01 ảnh giả mang tên PNG', async () => {
  await upload(Buffer.from('invalid image')).expect(422);
  await empty();
});
it('UP-02 file vượt 5 MiB', async () => {
  await upload(Buffer.alloc(5 * 1024 * 1024 + 1)).expect(413);
  await empty();
});
it('UP-03 không upload vào tranh xưởng khác', async () => {
  await upload(await png(), c.auth.outsider).expect(404);
  await empty();
});
it('UP-04 cùng URL trả 404 sau khi ẩn lô', async () => {
  const batch = await c.db.productionBatch.create({
    data: { quantity: 1, artworkId: c.artworkId, batchCode: c.artworkId },
  });
  const step = await c.db.productionStep.create({
    data: {
      title: 'In',
      batchId: batch.id,
      occurredAt: new Date(),
      kind: 'PRINTING',
    },
  });
  const path = '/api/batches/' + batch.id;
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
  expect(
    (await c.db.productionBatch.findUniqueOrThrow({ where: { id: batch.id } }))
      .publicVisible,
  ).toBe(false);
  expect(
    await c.db.productionStepImage.count({ where: { stepId: step.id } }),
  ).toBe(1);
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
