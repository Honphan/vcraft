import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { configureApi, docsEnabled } from './configure-api.js';
import { resolve } from 'node:path';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const config = app.get(ConfigService);

  configureApi(app);
  app.enableCors({
    origin: config.get<string[]>('corsOrigins'),
    credentials: true,
  });
  app.enableShutdownHooks();

  // Ảnh do LocalStorageProvider lưu: http://localhost:3000/uploads/...
  if (config.get('storage.driver') === 'local')
    app.useStaticAssets(
      resolve(config.get<string>('upload.dir') ?? 'uploads'),
      {
        prefix: '/uploads/',
        maxAge: '30d',
        immutable: true,
      },
    );

  const port = config.get<number>('port') ?? 3000;
  await app.listen(port);
  Logger.log(`API: http://localhost:${port}/api`, 'Bootstrap');
  if (docsEnabled())
    Logger.log(`Docs: http://localhost:${port}/api/docs`, 'Bootstrap');
}

await bootstrap();
