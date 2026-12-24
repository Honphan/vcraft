import {
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  mkdir,
  readdir,
  readFile,
  rename,
  rm,
  writeFile,
} from 'node:fs/promises';
import { join, resolve } from 'node:path';

type Task = { publicId: string; authenticated: boolean; cloud: string };
type Destroy = (
  id: string,
  authenticated: boolean,
) => Promise<{ result?: string }>;

// Không phụ thuộc PostgreSQL. Mỗi tác vụ nằm trên volume riêng, ngoài /uploads.
export class CloudinaryCleanup implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(CloudinaryCleanup.name);
  private timer?: NodeJS.Timeout;
  private running?: Promise<void>;
  private readonly busy = new Set<string>();

  constructor(
    private readonly cloud: string,
    private readonly destroy: Destroy,
    private readonly directory = resolve('cloudinary-cleanup'),
  ) {}

  async onModuleInit() {
    await mkdir(this.directory, { recursive: true, mode: 0o700 });
    this.timer = setInterval(() => void this.retry(), 60_000);
    this.timer.unref();
    void this.retry();
  }

  async onModuleDestroy() {
    clearInterval(this.timer);
    await this.running;
  }

  async enqueue(publicId: string, authenticated: boolean) {
    const name = randomUUID() + '.json';
    const path = join(this.directory, name);
    const task = { publicId, authenticated, cloud: this.cloud };
    try {
      await mkdir(this.directory, { recursive: true, mode: 0o700 });
      await writeFile(path + '.tmp', JSON.stringify(task), {
        flag: 'wx',
        mode: 0o600,
        flush: true,
      });
      await rename(path + '.tmp', path);
    } catch {
      this.logger.error(
        'Không ghi được hàng đợi dọn ảnh. Kiểm tra volume cloudinary-cleanup.',
      );
      // Vẫn thử xóa ngay cả khi ổ đĩa đầy.
    }
    await this.execute(name, task);
  }

  private async execute(name: string, task: Task) {
    if (this.busy.has(name) || task.cloud !== this.cloud) return;
    this.busy.add(name);
    try {
      const { result } = await this.destroy(task.publicId, task.authenticated);
      if (result !== 'ok' && result !== 'not found') throw new Error();
      await rm(join(this.directory, name), { force: true });
    } catch {
      this.logger.warn(`Chưa dọn được ảnh, tác vụ ${name}`);
    } finally {
      this.busy.delete(name);
    }
  }

  retry() {
    return (this.running ??= this.scan()
      .catch(() => {
        this.logger.error('Không đọc được hàng đợi dọn ảnh');
      })
      .finally(() => {
        this.running = undefined;
      }));
  }

  private async scan() {
    for (const name of await readdir(this.directory)) {
      if (!/^[a-f0-9-]{36}\.json$/.test(name)) continue;
      try {
        const task: Task = JSON.parse(
          await readFile(join(this.directory, name), 'utf8'),
        );
        if (
          typeof task.cloud !== 'string' ||
          typeof task.publicId !== 'string' ||
          !task.publicId ||
          typeof task.authenticated !== 'boolean'
        )
          throw new Error();
        await this.execute(name, task);
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT')
          this.logger.warn(`Không đọc được tác vụ ${name}`);
      }
    }
  }
}
