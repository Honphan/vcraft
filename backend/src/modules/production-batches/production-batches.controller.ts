import { ApiImageUpload } from '../../storage/upload-api.js';
import type { AuthUser } from '../../common/types/auth-user.js';
import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  StreamableFile,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiProduces, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Public } from '../../common/decorators/public.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { UserRole } from '../../generated/prisma/enums.js';
import {
  imageUploadOptions,
  STEP_IMAGE_LIMIT,
} from '../../storage/upload.config.js';
import {
  CreateBatchDto,
  CreateStepDto,
  ListBatchesQueryDto,
  UpdateBatchDto,
  UpdateStepDto,
} from './dto/production-batches.dto.js';
import { ProductionBatchesService } from './production-batches.service.js';
import { QrService } from './qr.service.js';

@ApiTags('production batches')
@ApiBearerAuth()
@Roles(UserRole.ARTISAN)
@Controller('batches')
export class ProductionBatchesController {
  constructor(
    private readonly batches: ProductionBatchesService,
    private readonly qr: QrService,
  ) {}

  @Get()
  listMine(
    @CurrentUser('id') userId: string,
    @Query() query: ListBatchesQueryDto,
  ) {
    return this.batches.listMine(userId, query);
  }

  @Post()
  create(@CurrentUser('id') userId: string, @Body() dto: CreateBatchDto) {
    return this.batches.create(userId, dto);
  }

  @Get(':id')
  findOne(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.batches.findMine(userId, id);
  }

  @Patch(':id')
  update(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateBatchDto,
  ) {
    return this.batches.update(userId, id, dto);
  }

  /** Ảnh PNG mã QR của lô, để in dán lên sản phẩm. */
  @Get(':id/qr')
  @ApiProduces('image/png')
  @Header('Content-Type', 'image/png')
  async qrCode(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const batch = await this.batches.requireOwnBatch(userId, id);
    return new StreamableFile(await this.qr.toPng(batch.batchCode));
  }

  @Post(':id/steps')
  addStep(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateStepDto,
  ) {
    return this.batches.addStep(userId, id, dto);
  }

  @Patch(':id/steps/:stepId')
  updateStep(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('stepId', ParseUUIDPipe) stepId: string,
    @Body() dto: UpdateStepDto,
  ) {
    return this.batches.updateStep(userId, id, stepId, dto);
  }

  @Delete(':id/steps/:stepId')
  @HttpCode(HttpStatus.NO_CONTENT)
  removeStep(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('stepId', ParseUUIDPipe) stepId: string,
  ) {
    return this.batches.removeStep(userId, id, stepId);
  }

  @Roles(UserRole.ARTISAN, UserRole.ADMIN)
  @Post(':id/steps/:stepId/images')
  @ApiImageUpload(false, STEP_IMAGE_LIMIT)
  @UseInterceptors(
    FilesInterceptor('images', STEP_IMAGE_LIMIT, imageUploadOptions),
  )
  addStepImages(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('stepId', ParseUUIDPipe) stepId: string,
    @UploadedFiles() files: Express.Multer.File[],
  ) {
    return this.batches.addStepImages(user, id, stepId, files ?? []);
  }
}

/** Trang Landing Page khi khách quét QR: /api/public/trace/:batchCode */
@ApiTags('public / trace')
@Public()
@Controller('public/trace')
export class TraceController {
  constructor(
    private readonly batches: ProductionBatchesService,
    private readonly qr: QrService,
  ) {}

  @Get(':batchCode')
  trace(@Param('batchCode') batchCode: string) {
    return this.batches.traceByCode(batchCode);
  }

  /** Ảnh PNG mã QR công khai của lô để khách xem và quét trực tiếp từ trang sản phẩm hoặc đơn hàng. */
  @Get(':batchCode/qr')
  @ApiProduces('image/png')
  @Header('Content-Type', 'image/png')
  @Header('Cache-Control', 'public, max-age=3600')
  async qrCode(@Param('batchCode') batchCode: string) {
    const batch = await this.batches.requirePublicBatch(batchCode);
    return new StreamableFile(await this.qr.toPng(batch.batchCode));
  }
}

@ApiTags('public / trace')
@Public()
@Controller('v1/trace/images')
export class TraceImagesController {
  constructor(private readonly batches: ProductionBatchesService) {}

  @Get(':imageId')
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  image(@Param('imageId', ParseUUIDPipe) imageId: string) {
    return this.batches.traceImage(imageId);
  }
}
