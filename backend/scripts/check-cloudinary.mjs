// Kiểm thử thủ công sau khi build. Không dùng ảnh hoặc bản ghi của người dùng.
import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { buffer } from 'node:stream/consumers';
import { ConfigService } from '@nestjs/config';
import { v2 as cloudinary } from 'cloudinary';
import sharp from 'sharp';
import { configuration } from '../dist/config/configuration.js';
import {
  CloudinaryStorageProvider,
  toCloudinaryPublicId,
} from '../dist/storage/cloudinary-storage.provider.js';

const config = configuration();
if (config.storage.driver !== 'cloudinary')
  throw new Error('Cần cấu hình STORAGE_DRIVER=cloudinary');
const storage = new CloudinaryStorageProvider(new ConfigService(config));
const data = await sharp({
  create: { width: 400, height: 400, channels: 3, background: '#396951' },
})
  .webp()
  .toBuffer();

async function checkImage(privateImage, cleanup = true) {
  const key = 'checks/' + randomUUID() + '.webp';
  const label = privateImage ? 'riêng tư' : 'công khai';
  let uploaded = false;
  try {
    const file = privateImage
      ? await storage.putPrivate(key, data)
      : await storage.put(key, data, 'image/webp');
    uploaded = true;
    let bytes;
    if (privateImage) {
      bytes = await buffer(await storage.readPrivate(key));
    } else {
      for (const wait of [0, 1000, 3000]) {
        await delay(wait);
        const response = await fetch(file.url, {
          headers: { Accept: 'image/webp' },
          redirect: 'error',
          signal: AbortSignal.timeout(20000),
        });
        console.log(
          'CDN',
          response.status,
          response.headers.get('content-type'),
        );
        if (response.ok) {
          bytes = Buffer.from(await response.arrayBuffer());
          break;
        }
        await response.body?.cancel();
        if (response.status !== 404 && response.status < 500) break;
      }
      if (!bytes) throw new Error();
    }
    const image = await sharp(bytes).metadata();
    if (image.format !== 'webp' || image.width !== 400 || image.height !== 400)
      throw new Error();
    console.log('Đã tải lên và đọc lại ảnh ' + label);
  } catch (error) {
    console.error(
      error.cause?.code ?? error.name,
      'Không thể ' + (uploaded ? 'đọc ảnh ' : 'tải lên ảnh ') + label,
    );
    process.exitCode = 1;
  } finally {
    if (!cleanup) {
      if (uploaded) console.log('Giữ lại ảnh thử ' + label + ': ' + key);
      return;
    }
    // Xóa đúng khóa ngẫu nhiên kể cả khi mất phản hồi sau lúc ghi.
    try {
      const publicId = toCloudinaryPublicId(
        key,
        config.storage.cloudinary.folder,
      );
      const result = await cloudinary.uploader.destroy(publicId, {
        type: privateImage ? 'authenticated' : 'upload',
        resource_type: 'image',
        invalidate: true,
      });
      if (result.result !== 'ok' && result.result !== 'not found')
        throw new Error();
      console.log('Đã dọn ảnh thử ' + label);
    } catch {
      await storage.delete(key, privateImage);
      console.error('Đã yêu cầu dọn lại ảnh thử ' + key);
      process.exitCode = 1;
    }
  }
}

try {
  await cloudinary.api.ping();
  console.log('Kết nối Cloudinary thành công');
  await checkImage(false, false);
  await checkImage(true, true);
} catch (error) {
  console.error(
    'Kiểm tra Cloudinary thất bại',
    error?.error?.http_code ?? error?.code ?? '',
  );
  process.exitCode = 1;
}
