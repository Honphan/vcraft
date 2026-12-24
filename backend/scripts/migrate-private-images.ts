import 'dotenv/config';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { buffer } from 'node:stream/consumers';
import { configuration } from '../src/config/configuration.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import {
  CloudinaryStorageProvider,
  toCloudinaryPublicId,
} from '../src/storage/cloudinary-storage.provider.js';

const config = new ConfigService(configuration());
const db = new PrismaService(config);
const apply = process.argv.includes('--apply');
type Legacy = {
  id: string;
  parent: string;
  key: string | null;
  kind: 'step' | 'rfq';
};
const folder = config.getOrThrow<string>('storage.cloudinary.folder');
const cloud = config.getOrThrow<string>('storage.cloudinary.cloudName');

// Không tải URL do người dùng nhập. Chỉ dùng public_id do ứng dụng đã tạo.
async function migrate(storage: CloudinaryStorageProvider, row: Legacy) {
  const { id, parent, key, kind } = row;
  const step = kind === 'step';
  if (!key) throw new Error();
  const prefix = (step ? 'steps/' : 'rfqs/') + parent + '/';
  const old = toCloudinaryPublicId(key, folder);
  const base = toCloudinaryPublicId(prefix + 'asset', folder).slice(0, -5);
  if (
    !old.startsWith(base) ||
    !/^[a-f0-9-]{36}(-large)?$/i.test(old.slice(base.length))
  )
    throw new Error();
  const original = step ? old.replace(/-large$/, '') + '-large' : old;
  let data: Buffer;
  if (step) {
    const res = await fetch(storage.publicUrl(original), {
      headers: { Accept: 'image/webp' },
      redirect: 'error',
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok || res.headers.get('content-type') !== 'image/webp')
      throw new Error();
    data = Buffer.from(await res.arrayBuffer());
  } else {
    data = await buffer(await storage.readPrivate(original));
  }
  const newKey = prefix + randomUUID() + '.webp';
  try {
    const uploaded = await storage.putPrivate(newKey, data);
    const changed = step
      ? await db.$executeRaw`UPDATE production_step_images SET cloudinary_public_id=${uploaded.publicId}, legacy_url=NULL
          WHERE id=${id}::uuid AND cloudinary_public_id=${key} AND legacy_url IS NOT NULL`
      : await db.$executeRaw`UPDATE rfqs SET reference_image_public_id=${uploaded.publicId}, legacy_reference_image_url=NULL, version=version+1
          WHERE id=${id}::uuid AND reference_image_public_id=${key} AND legacy_reference_image_url IS NOT NULL`;
    if (changed !== 1) throw new Error();
  } catch (error) {
    await storage.delete(newKey, true);
    throw error;
  }
  if (step) {
    await Promise.all(
      ['thumb', 'medium', 'large'].map((size) =>
        storage.delete(original.replace(/-large$/, '-' + size)),
      ),
    );
  } else await storage.delete(original, true);
}

async function main() {
  const rows = await db.$queryRaw<Legacy[]>`
    SELECT id, step_id AS parent, cloudinary_public_id AS key, 'step' AS kind FROM production_step_images
    WHERE legacy_url IS NOT NULL AND legacy_url LIKE ${'https://res.cloudinary.com/' + cloud + '/image/upload/%'}
    UNION ALL
    SELECT id, id AS parent, reference_image_public_id AS key, 'rfq' AS kind FROM rfqs
    WHERE legacy_reference_image_url IS NOT NULL AND reference_image_public_id IS NOT NULL
      AND legacy_reference_image_url LIKE ${'https://res.cloudinary.com/' + cloud + '/image/authenticated/%'}`;
  const [count] = await db.$queryRaw<{ total: bigint }[]>`SELECT
    (SELECT count(*) FROM production_step_images WHERE legacy_url IS NOT NULL)
    + (SELECT count(*) FROM rfqs WHERE legacy_reference_image_url IS NOT NULL) AS total`;
  console.log(
    'Ảnh cũ:',
    Number(count.total),
    'Thuộc Cloudinary đã cấu hình:',
    rows.length,
  );
  if (!apply) return;
  const storage = new CloudinaryStorageProvider(config);
  let migrated = 0;
  for (const row of rows) {
    try {
      await migrate(storage, row);
      migrated++;
    } catch {
      console.error('Cần kiểm tra bản ghi', row.kind, row.id);
      process.exitCode = 1;
    }
  }
  console.log(
    'Đã chuyển:',
    migrated,
    'Cần kiểm tra thủ công:',
    Number(count.total) - migrated,
  );
}

await main()
  .catch(() => {
    console.error('Không thể di chuyển ảnh. Kiểm tra cấu hình và migration.');
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
