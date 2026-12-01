import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { resolve } from 'node:path';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const config = app.get(ConfigService);

  app.setGlobalPrefix('api');
  app.enableCors({ origin: config.get<string[]>('corsOrigins'), credentials: true });
  app.enableShutdownHooks();

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // Ảnh do LocalStorageProvider lưu: http://localhost:3000/uploads/...
  app.useStaticAssets(resolve(config.get<string>('upload.dir') ?? 'uploads'), {
    prefix: '/uploads/',
    maxAge: '30d',
    immutable: true,
  });

  const swaggerConfig = new DocumentBuilder()
    .setTitle('vCraft API')
    .setDescription('Triển lãm số làng tranh Đông Hồ')
    .setVersion('0.1.0')
    .addBearerAuth()
    .build();
  SwaggerModule.setup('api/docs', app, () =>
    SwaggerModule.createDocument(app, swaggerConfig),
  );

  const port = config.get<number>('port') ?? 3000;
  await app.listen(port);
  Logger.log(`API: http://localhost:${port}/api — Docs: http://localhost:${port}/api/docs`, 'Bootstrap');
}

await bootstrap();
