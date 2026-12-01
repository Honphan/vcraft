import { Module } from '@nestjs/common';
import { AdminNewsController, NewsController } from './news.controller.js';
import { NewsService } from './news.service.js';

@Module({
  controllers: [NewsController, AdminNewsController],
  providers: [NewsService],
})
export class NewsModule {}
