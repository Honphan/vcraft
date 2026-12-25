import type { ConfigService } from '@nestjs/config';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buffer } from 'node:stream/consumers';
import { LocalStorageProvider } from './local-storage.provider.js';

let folder: string;
const create = (dir: string, privateDir: string) => {
  const values: Record<string, string> = {
    'upload.dir': join(folder, dir),
    'upload.privateDir': join(folder, privateDir),
    'upload.publicBaseUrl': 'http://localhost:3000',
  };
  return new LocalStorageProvider({
    get: (name: string) => values[name],
  } as unknown as ConfigService);
};

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'vcraft-storage-'));
});
afterEach(() => rm(folder, { recursive: true, force: true }));

describe('LocalStorageProvider', () => {
  it('lưu ảnh riêng tư ngoài thư mục công khai, đọc lại và xóa được', async () => {
    const storage = create('uploads', 'private-uploads');
    await storage.put('steps/a.webp', Buffer.from('public'));
    await expect(
      storage.putPrivate('steps/a.webp', Buffer.from('private')),
    ).resolves.toEqual({ key: 'steps/a.webp' });

    const read = async () =>
      (await buffer(await storage.readPrivate('steps/a.webp'))).toString();
    expect(await read()).toBe('private');

    // Xóa ảnh công khai cùng khóa không được đụng tới ảnh riêng tư
    await storage.delete('steps/a.webp');
    expect(await readdir(join(folder, 'uploads', 'steps'))).toEqual([]);
    expect(await read()).toBe('private');

    await storage.delete('steps/a.webp', true);
    await expect(storage.readPrivate('steps/a.webp')).rejects.toMatchObject({
      status: 404,
    });
  });

  it('chặn khóa thoát khỏi thư mục, kể cả thư mục trùng tiền tố', async () => {
    const storage = create('uploads', 'private-uploads');
    for (const key of ['../x.webp', '../private-uploads-old/x.webp', '']) {
      await expect(storage.putPrivate(key, Buffer.from('x'))).rejects.toThrow(
        'không hợp lệ',
      );
      await expect(storage.readPrivate(key)).rejects.toThrow('không hợp lệ');
    }
    await expect(
      storage.put('../uploads-old/x.webp', Buffer.from('x')),
    ).rejects.toThrow('không hợp lệ');
  });

  it.each([
    ['uploads', 'uploads'],
    ['uploads', 'uploads/private'],
    ['data/uploads', 'data'],
  ])('từ chối cấu hình lồng nhau %s và %s', (dir, privateDir) => {
    expect(() => create(dir, privateDir)).toThrow('không được lồng nhau');
  });
});
