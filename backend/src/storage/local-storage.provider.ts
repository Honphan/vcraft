import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { mkdir, open, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';
import type { Readable } from 'node:stream';
import type { StorageProvider, StoredFile } from './storage.provider.js';

const isInside = (parent: string, child: string) =>
  child === parent ||
  child.startsWith(parent.endsWith(sep) ? parent : parent + sep);

/**
 * Lưu ảnh công khai vào UPLOAD_DIR, phục vụ tĩnh tại /uploads/* (xem main.ts).
 * Ảnh riêng tư nằm ở PRIVATE_UPLOAD_DIR, chỉ đọc được qua API kiểm quyền.
 */
@Injectable()
export class LocalStorageProvider implements StorageProvider {
  private readonly logger = new Logger(LocalStorageProvider.name);
  private readonly root: string;
  private readonly privateRoot: string;
  private readonly baseUrl: string;

  constructor(config: ConfigService) {
    this.root = resolve(config.get<string>('upload.dir') ?? 'uploads');
    this.privateRoot = resolve(
      config.get<string>('upload.privateDir') ?? 'private-uploads',
    );
    if (
      isInside(this.root, this.privateRoot) ||
      isInside(this.privateRoot, this.root)
    ) {
      throw new Error('PRIVATE_UPLOAD_DIR và UPLOAD_DIR không được lồng nhau');
    }
    this.baseUrl = config.get<string>('upload.publicBaseUrl') ?? '';
  }

  async put(key: string, data: Buffer): Promise<StoredFile> {
    const target = this.resolveKey(this.root, key);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, data);
    return { key, url: this.publicUrl(key) };
  }

  async putPrivate(key: string, data: Buffer): Promise<{ key: string }> {
    const target = this.resolveKey(this.privateRoot, key);
    await mkdir(dirname(target), { recursive: true, mode: 0o700 });
    await writeFile(target, data, { mode: 0o600 });
    return { key };
  }

  async readPrivate(key: string): Promise<Readable> {
    try {
      const file = await open(this.resolveKey(this.privateRoot, key));
      return file.createReadStream();
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT')
        throw new NotFoundException('Không tìm thấy ảnh');
      throw err;
    }
  }

  async delete(key: string, authenticated = false): Promise<void> {
    try {
      const root = authenticated ? this.privateRoot : this.root;
      await rm(this.resolveKey(root, key), { force: true });
    } catch (err) {
      this.logger.warn(`Không xoá được file ${key}: ${String(err)}`);
    }
  }

  publicUrl(key: string): string {
    return `${this.baseUrl}/uploads/${key}`;
  }

  /** Chặn path traversal (../) ra ngoài thư mục lưu ảnh. */
  private resolveKey(root: string, key: string): string {
    const target = resolve(root, key);
    if (target === root || !isInside(root, target)) {
      throw new Error(`Storage key không hợp lệ: ${key}`);
    }
    return target;
  }
}
