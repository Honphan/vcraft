import { ApiImageUpload } from '../../storage/upload-api.js';
import type { AuthUser } from '../../common/types/auth-user.js';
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
  Query,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Public } from '../../common/decorators/public.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { UserRole } from '../../generated/prisma/enums.js';
import {
  imageUploadOptions,
  MAX_IMAGES_PER_REQUEST,
} from '../../storage/upload.config.js';
import {
  AdminListWorkshopsQueryDto,
  CreateWorkshopDto,
  ListWorkshopsQueryDto,
  ReviewWorkshopDto,
  UpdateWorkshopDto,
} from './dto/workshops.dto.js';
import { WorkshopsService } from './workshops.service.js';

@ApiTags('workshops')
@Controller('workshops')
export class WorkshopsController {
  constructor(private readonly workshops: WorkshopsService) {}

  // Lưu ý thứ tự: route tĩnh (map, me) phải khai báo trước ':slug'

  @Public()
  @Get()
  list(@Query() query: ListWorkshopsQueryDto) {
    return this.workshops.listPublic(query);
  }

  @Public()
  @Get('map')
  mapPins() {
    return this.workshops.mapPins();
  }

  @ApiBearerAuth()
  @Roles(UserRole.ARTISAN)
  @Get('me')
  findMine(@CurrentUser('id') userId: string) {
    return this.workshops.findMine(userId);
  }

  @ApiBearerAuth()
  @Roles(UserRole.ARTISAN)
  @Post('me')
  createMine(
    @CurrentUser('id') userId: string,
    @Body() dto: CreateWorkshopDto,
  ) {
    return this.workshops.createMine(userId, dto);
  }

  @ApiBearerAuth()
  @Roles(UserRole.ARTISAN)
  @Patch('me')
  updateMine(
    @CurrentUser('id') userId: string,
    @Body() dto: UpdateWorkshopDto,
  ) {
    return this.workshops.updateMine(userId, dto);
  }

  @ApiBearerAuth()
  @ApiImageUpload()
  @Roles(UserRole.ARTISAN)
  @Post('me/images')
  @UseInterceptors(
    FilesInterceptor('images', MAX_IMAGES_PER_REQUEST, imageUploadOptions),
  )
  addImages(
    @CurrentUser() user: AuthUser,
    @UploadedFiles() files: Express.Multer.File[],
  ) {
    return this.workshops.addImages(user, files ?? []);
  }

  @ApiBearerAuth()
  @Roles(UserRole.ARTISAN)
  @Delete('me/images/:imageId')
  @HttpCode(HttpStatus.NO_CONTENT)
  removeImage(
    @CurrentUser('id') userId: string,
    @Param('imageId', ParseUUIDPipe) imageId: string,
  ) {
    return this.workshops.removeImage(userId, imageId);
  }

  @Public()
  @Get(':slug')
  findBySlug(@Param('slug') slug: string) {
    return this.workshops.findBySlug(slug);
  }
}

@ApiTags('admin / workshops')
@ApiBearerAuth()
@Roles(UserRole.ADMIN)
@Controller('admin/workshops')
export class AdminWorkshopsController {
  constructor(private readonly workshops: WorkshopsService) {}

  @Get()
  list(@Query() query: AdminListWorkshopsQueryDto) {
    return this.workshops.listForAdmin(query);
  }

  @Post(':id/images')
  @ApiImageUpload()
  @UseInterceptors(
    FilesInterceptor('images', MAX_IMAGES_PER_REQUEST, imageUploadOptions),
  )
  addImages(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFiles() files: Express.Multer.File[],
  ) {
    return this.workshops.addImages(user, files ?? [], id);
  }

  @Patch(':id/review')
  review(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('id') adminId: string,
    @Body() dto: ReviewWorkshopDto,
  ) {
    return this.workshops.review(id, adminId, dto);
  }
}
