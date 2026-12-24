import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';

/**
 * PrismaClient dùng chung toàn app (Prisma 7 + driver adapter pg).
 * Inject PrismaService vào service bất kỳ: this.prisma.workshop.findMany(...)
 */
@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  constructor(config: ConfigService) {
    super({
      omit: {
        rfq: { referenceImagePublicId: true },
        artworkImage: { cloudinaryPublicId: true },
        workshopImage: { cloudinaryPublicId: true },
        productionStepImage: { cloudinaryPublicId: true },
      },
      adapter: new PrismaPg({
        connectionString: config.getOrThrow<string>('databaseUrl'),
      }),
    });
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
