import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Public } from '../../common/decorators/public.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';
import { UserRole } from '../../generated/prisma/enums.js';
import { ApiImageUpload } from '../../storage/upload-api.js';
import { imageUploadOptions } from '../../storage/upload.config.js';
import { CreateNewsDto, UpdateNewsDto } from './dto/news.dto.js';
import { NewsService } from './news.service.js';

@ApiTags('news')
@Public()
@Controller('news')
export class NewsController {
  constructor(private readonly news: NewsService) {}

  @Get()
  list(@Query() query: PaginationQueryDto) {
    return this.news.list(query, true);
  }

  @Get(':slug')
  findBySlug(@Param('slug') slug: string) {
    return this.news.findPublishedBySlug(slug);
  }
}

@ApiTags('admin / news')
@ApiBearerAuth()
@Roles(UserRole.ADMIN)
@Controller('admin/news')
export class AdminNewsController {
  constructor(private readonly news: NewsService) {}

  @Get()
  list(@Query() query: PaginationQueryDto) {
    return this.news.list(query, false);
  }

  @Post()
  create(@CurrentUser('id') userId: string, @Body() dto: CreateNewsDto) {
    return this.news.create(userId, dto);
  }

  @Patch(':id')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateNewsDto) {
    return this.news.update(id, dto);
  }

  /** Thêm hoặc thay ảnh bìa. */
  @Put(':id/cover')
  @ApiImageUpload(true)
  @UseInterceptors(FileInterceptor('image', imageUploadOptions))
  setCover(
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.news.setCover(id, file);
  }

  @Delete(':id/cover')
  removeCover(@Param('id', ParseUUIDPipe) id: string) {
    return this.news.removeCover(id);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.news.remove(id);
  }
}
