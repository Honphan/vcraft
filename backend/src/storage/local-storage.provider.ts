import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import type { StorageProvider, StoredFile } from './storage.provider.js';

/** Lưu file vào thư mục UPLOAD_DIR, phục vụ tĩnh tại /uploads/* (xem main.ts). */
@Injectable()
export class LocalStorageProvider implements StorageProvider {
  private readonly logger = new Logger(LocalStorageProvider.name);
  private readonly root: string;
  private readonly baseUrl: string;

  constructor(config: ConfigService) {
    this.root = resolve(config.get<string>('upload.dir') ?? 'uploads');
    this.baseUrl = config.get<string>('upload.publicBaseUrl') ?? '';
  }

  async put(key: string, data: Buffer): Promise<StoredFile> {
    const target = this.resolveKey(key);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, data);
    return { key, url: this.publicUrl(key) };
  }

  async delete(key: string): Promise<void> {
    try {
      await rm(this.resolveKey(key), { force: true });
    } catch (err) {
      this.logger.warn(`Không xoá được file ${key}: ${String(err)}`);
    }
  }

  publicUrl(key: string): string {
    return `${this.baseUrl}/uploads/${key}`;
  }

  /** Chặn path traversal (../) ra ngoài thư mục upload. */
  private resolveKey(key: string): string {
    const target = resolve(this.root, key);
    if (!target.startsWith(this.root)) {
      throw new Error(`Storage key không hợp lệ: ${key}`);
    }
    return target;
  }
}
