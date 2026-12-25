import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ApiExceptionFilter } from './common/filters/api-exception.filter.js';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard.js';
import { PasswordChangeGuard } from './common/guards/password-change.guard.js';
import { RateLimitGuard } from './common/guards/rate-limit.guard.js';
import { RolesGuard } from './common/guards/roles.guard.js';
import { configuration } from './config/configuration.js';
import { validateEnv } from './config/env.validation.js';
import { HealthController } from './health/health.controller.js';
import { AllocationsModule } from './modules/allocations/allocations.module.js';
import { ArtworksModule } from './modules/artworks/artworks.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { BidsModule } from './modules/bids/bids.module.js';
import { NewsModule } from './modules/news/news.module.js';
import { ProductionBatchesModule } from './modules/production-batches/production-batches.module.js';
import { RfqsModule } from './modules/rfqs/rfqs.module.js';
import { UsersModule } from './modules/users/users.module.js';
import { WorkshopsModule } from './modules/workshops/workshops.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { StorageModule } from './storage/storage.module.js';
import { OrdersModule } from './modules/orders/orders.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      ignoreEnvFile: process.env.NODE_ENV === 'test',
      load: [configuration],
      validate: validateEnv,
    }),
    PrismaModule,
    StorageModule,

    // Nghiệp vụ
    AuthModule,
    UsersModule,
    WorkshopsModule,
    ArtworksModule,
    ProductionBatchesModule,
    RfqsModule,
    BidsModule,
    AllocationsModule,
    NewsModule,
    OrdersModule,
  ],
  controllers: [HealthController],
  providers: [
    // Thứ tự quan trọng: xác thực JWT trước, rồi mới kiểm tra vai trò
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: PasswordChangeGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_GUARD, useClass: RateLimitGuard },
    { provide: APP_FILTER, useClass: ApiExceptionFilter },
  ],
})
export class AppModule {}
