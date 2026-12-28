import { ConfigService } from '@nestjs/config';
import type { Express, NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { RejectNullBytesPipe } from './common/pipes/reject-null-bytes.pipe.js';
import type { AppConfig } from './config/configuration.js';
import { ValidationPipe, type INestApplication } from '@nestjs/common';
import {
  DocumentBuilder,
  SwaggerModule,
  type OpenAPIObject,
} from '@nestjs/swagger';

export function docsEnabled() {
  return ['development', 'test'].includes(
    process.env.NODE_ENV ?? 'development',
  );
}

export function apiDocument(app: INestApplication): OpenAPIObject {
  const config = new DocumentBuilder()
    .setTitle('vCraft Dong Ho API')
    .setDescription(
      'API làng tranh Đông Hồ. Gửi Bearer JWT cho các thao tác có biểu tượng khóa.',
    )
    .setVersion('1.0')
    .addBearerAuth()
    .addCookieAuth(
      'vcraft_refresh',
      { type: 'apiKey', in: 'cookie' },
      'session',
    )
    .build();
  const doc = SwaggerModule.createDocument(app, config);
  for (const schema of Object.values(doc.components?.schemas ?? {})) {
    if (!('properties' in schema)) continue;
    schema.additionalProperties = false;
    for (const [field, property] of Object.entries(schema.properties ?? {})) {
      if (
        'type' in property &&
        property.type === 'number' &&
        [
          'version',
          'quantity',
          'delta',
          'offeredQuantity',
          'allocatedQuantity',
          'leadDays',
          'sortOrder',
        ].includes(field)
      )
        property.type = 'integer';
    }
  }
  for (const [path, entry] of Object.entries(doc.paths)) {
    for (const method of ['get', 'post', 'put', 'patch', 'delete'] as const) {
      const op = entry[method];
      if (!op) continue;
      for (const parameter of op.parameters ?? []) {
        if (
          'in' in parameter &&
          parameter.in === 'query' &&
          ['page', 'limit'].includes(parameter.name) &&
          parameter.schema &&
          'type' in parameter.schema
        )
          parameter.schema.type = 'integer';
      }
      const responses = op.responses;
      for (const [code, response] of Object.entries(responses)) {
        if (response && 'description' in response && !response.description)
          response.description =
            code === '204'
              ? 'Thành công, không có nội dung'
              : code === '201'
                ? 'Đã tạo'
                : 'Thành công';
      }
      if (['/api/auth/login', '/api/auth/refresh'].includes(path)) {
        responses[401] = {
          description: 'Thông tin đăng nhập hoặc phiên không hợp lệ',
        };
        responses[403] = { description: 'Tài khoản bị khóa' };
      }
      if (path === '/api/auth/register')
        responses[409] = { description: 'Email đã được đăng ký' };
      if (op.security?.some((s) => s.session)) {
        responses[403] = {
          description:
            'Thiếu X-Vcraft-Session, nguồn không hợp lệ hoặc tài khoản bị khóa',
        };
      } else if (op.security?.length) {
        responses[401] ??= {
          description:
            'Thiếu JWT, phiên hết hạn, tài khoản bị khóa hoặc đã đổi vai trò',
        };
        responses[403] ??= {
          description: 'Không có quyền, hoặc cần đổi mật khẩu tạm trước',
        };
      }
      if (path.includes('{'))
        responses[404] ??= {
          description: 'Không tìm thấy tài nguyên trong phạm vi được phép',
        };
      if (op.parameters?.length || op.requestBody)
        responses[400] ??= { description: 'Tham số hoặc dữ liệu không hợp lệ' };
      if (method !== 'get' && op.security?.length)
        responses[409] ??= { description: 'Xung đột trạng thái hoặc dữ liệu' };
      if (
        method === 'get' &&
        (path.endsWith('/qr') ||
          path.endsWith('/reference-image') ||
          path.endsWith('/images/{imageId}') ||
          path.includes('/trace/images/'))
      ) {
        const mime = path.endsWith('/qr') ? 'image/png' : 'image/webp';
        if (mime === 'image/webp') {
          responses[502] = { description: 'Không đọc được ảnh từ Cloudinary' };
          responses[503] = { description: 'Chưa cấu hình kho ảnh riêng tư' };
        }
        responses[200] = {
          description: 'Nội dung ảnh',
          content: { [mime]: { schema: { type: 'string', format: 'binary' } } },
        };
      }
    }
  }
  return doc;
}

export function configureApi(app: INestApplication) {
  const config = app.get(ConfigService);
  const security = config.getOrThrow<AppConfig['security']>('security');
  // Swagger UI chạy cùng origin với API nên cũng được gửi yêu cầu thay đổi dữ liệu.
  const publicUrl = URL.parse(config.get<string>('upload.publicBaseUrl') ?? '');
  const trusted = new Set([
    ...security.origins,
    ...(publicUrl ? [publicUrl.origin] : []),
  ]);
  const express = app.getHttpAdapter().getInstance() as Express;
  if (security.proxyHops) express.set('trust proxy', security.proxyHops);
  app.use(
    helmet({
      // Swagger chỉ có ở môi trường dev và cần script inline.
      contentSecurityPolicy: docsEnabled() ? false : undefined,
      // Frontend dev chạy khác cổng vẫn phải tải được ảnh /uploads.
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );
  app.enableCors({ origin: security.origins, credentials: true });
  app.use((req: Request, res: Response, next: NextFunction) => {
    const origin = req.headers.origin;
    if (
      origin !== undefined &&
      !trusted.has(origin) &&
      !['GET', 'HEAD', 'OPTIONS'].includes(req.method)
    ) {
      res
        .status(403)
        .json({ statusCode: 403, message: 'Nguồn yêu cầu không được phép' });
      return;
    }
    next();
  });
  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new RejectNullBytesPipe(),
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  if (docsEnabled())
    SwaggerModule.setup('api/docs', app, () => apiDocument(app));
}
