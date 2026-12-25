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
import { ArtworksService } from './artworks.service.js';
import {
  AdjustArtworkInventoryDto,
  CreateArtworkDto,
  ListArtworksQueryDto,
  ListMyArtworksQueryDto,
  UpdateArtworkDto,
} from './dto/artworks.dto.js';

@ApiTags('artworks')
@Controller('artworks')
export class ArtworksController {
  constructor(private readonly artworks: ArtworksService) {}

  @Public()
  @Get()
  list(@Query() query: ListArtworksQueryDto) {
    return this.artworks.listPublic(query);
  }

  @ApiBearerAuth()
  @Roles(UserRole.ARTISAN)
  @Get('mine')
  listMine(
    @CurrentUser('id') userId: string,
    @Query() query: ListMyArtworksQueryDto,
  ) {
    return this.artworks.listMine(userId, query);
  }

  @ApiBearerAuth()
  @Roles(UserRole.ARTISAN)
  @Get('mine/:id')
  findMine(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.artworks.findMine(userId, id);
  }

  @Public()
  @Get(':idOrSlug')
  findOne(@Param('idOrSlug') idOrSlug: string) {
    return this.artworks.findPublic(idOrSlug);
  }

  @ApiBearerAuth()
  @Roles(UserRole.ARTISAN)
  @Post()
  create(@CurrentUser('id') userId: string, @Body() dto: CreateArtworkDto) {
    return this.artworks.create(userId, dto);
  }

  @ApiBearerAuth()
  @Roles(UserRole.ARTISAN)
  @Patch(':id')
  update(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateArtworkDto,
  ) {
    return this.artworks.update(userId, id, dto);
  }

  @ApiBearerAuth()
  @Roles(UserRole.ARTISAN)
  @Patch(':id/inventory')
  adjustInventory(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AdjustArtworkInventoryDto,
  ) {
    return this.artworks.adjustInventory(user, id, dto);
  }

  @ApiBearerAuth()
  @Roles(UserRole.ARTISAN)
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.artworks.remove(userId, id);
  }

  @ApiBearerAuth()
  @ApiImageUpload()
  @Roles(UserRole.ARTISAN, UserRole.ADMIN)
  @Post(':id/images')
  @UseInterceptors(
    FilesInterceptor('images', MAX_IMAGES_PER_REQUEST, imageUploadOptions),
  )
  addImages(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFiles() files: Express.Multer.File[],
  ) {
    return this.artworks.addImages(user, id, files ?? []);
  }

  @ApiBearerAuth()
  @Roles(UserRole.ARTISAN)
  @Delete(':id/images/:imageId')
  @HttpCode(HttpStatus.NO_CONTENT)
  removeImage(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('imageId', ParseUUIDPipe) imageId: string,
  ) {
    return this.artworks.removeImage(userId, id, imageId);
  }
}

@ApiTags('admin / artworks')
@ApiBearerAuth()
@Roles(UserRole.ADMIN)
@Controller('admin/artworks')
export class AdminArtworksController {
  constructor(private readonly artworks: ArtworksService) {}
  @Patch(':id/inventory')
  adjust(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AdjustArtworkInventoryDto,
  ) {
    return this.artworks.adjustInventory(user, id, dto);
  }
}
