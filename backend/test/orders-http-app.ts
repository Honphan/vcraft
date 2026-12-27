import { securityConfig } from '../src/config/security.js';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { JwtAuthGuard } from '../src/common/guards/jwt-auth.guard.js';
import { RolesGuard } from '../src/common/guards/roles.guard.js';
import type { PrismaClient } from '../src/generated/prisma/client.js';
import { AllocationsController } from '../src/modules/allocations/allocations.controller.js';
import { AllocationsService } from '../src/modules/allocations/allocations.service.js';
import { ArtworksController } from '../src/modules/artworks/artworks.controller.js';
import { ArtworksService } from '../src/modules/artworks/artworks.service.js';
import { AuthController } from '../src/modules/auth/auth.controller.js';
import { AuthService } from '../src/modules/auth/auth.service.js';
import { MailService } from '../src/modules/auth/mail.service.js';
import { JwtStrategy } from '../src/modules/auth/strategies/jwt.strategy.js';
import { BidsController } from '../src/modules/bids/bids.controller.js';
import { BidsService } from '../src/modules/bids/bids.service.js';
import { OrdersController } from '../src/modules/orders/orders.controller.js';
import { OrdersService } from '../src/modules/orders/orders.service.js';
import { RfqsService } from '../src/modules/rfqs/rfqs.service.js';
import { RfqsController } from '../src/modules/rfqs/rfqs.controller.js';
import { WorkshopsService } from '../src/modules/workshops/workshops.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { ImageProcessingService } from '../src/storage/image-processing.service.js';

// Each HTTP instance uses one independent, schema-scoped connection. Never
// bootstrap AppModule here: its Prisma provider would load the development DB.
export async function ordersHttpApp(
  client: PrismaClient,
  orders: OrdersService,
  secret: string,
) {
  const module = await Test.createTestingModule({
    controllers: [
      AuthController,
      ArtworksController,
      OrdersController,
      RfqsController,
      BidsController,
      AllocationsController,
    ],
    providers: [
      { provide: PrismaService, useValue: client },
      { provide: OrdersService, useValue: orders },
      { provide: ImageProcessingService, useValue: {} },
      {
        provide: ConfigService,
        useValue: new ConfigService({
          security: securityConfig({}),
          jwt: { accessSecret: secret, refreshSecret: secret + '-refresh' },
          mail: {
            host: '',
            port: 587,
            secure: false,
            user: '',
            pass: '',
            from: 'vCraft Test <no-reply@vcraft.vn>',
            resetTtlMinutes: 15,
            allowDevPreview: true,
          },
        }),
      },
      {
        provide: JwtService,
        useValue: new JwtService({ secret, signOptions: { expiresIn: '5m' } }),
      },
      JwtStrategy,
      MailService,
      AuthService,
      WorkshopsService,
      RfqsService,
      BidsService,
      AllocationsService,
      ArtworksService,
    ],
  }).compile();
  const app = module.createNestApplication();
  app.setGlobalPrefix('api');
  app.enableCors({ origin: 'http://localhost:3000' });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  const reflector = app.get(Reflector);
  app.useGlobalGuards(new JwtAuthGuard(reflector), new RolesGuard(reflector));
  await app.listen(0, '127.0.0.1');
  return app;
}
