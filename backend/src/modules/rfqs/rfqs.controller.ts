import { LimitRequests } from '../../common/guards/rate-limit.guard.js';
import { ApiImageUpload } from '../../storage/upload-api.js';
import {
  Body,
  Controller,
  Delete,
  Put,
  UploadedFile,
  UseInterceptors,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { imageUploadOptions } from '../../storage/upload.config.js';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import type { AuthUser } from '../../common/types/auth-user.js';
import { RfqStatus, UserRole } from '../../generated/prisma/enums.js';
import {
  ChangeRfqStatusDto,
  CreateRfqDto,
  CreateRfqsDto,
  InviteWorkshopsDto,
  ListRfqsQueryDto,
  SendRfqDto,
  UpdateRfqDto,
  VersionedDto,
} from './dto/rfqs.dto.js';
import { RfqsService } from './rfqs.service.js';

@ApiTags('rfqs (yêu cầu báo giá)')
@ApiBearerAuth()
@Controller('rfqs')
export class RfqsController {
  constructor(private readonly rfqs: RfqsService) {}

  @Roles(UserRole.BUYER)
  @Post()
  @LimitRequests('rfq')
  create(@CurrentUser('id') userId: string, @Body() dto: CreateRfqDto) {
    return this.rfqs.create(userId, dto);
  }

  @Roles(UserRole.BUYER)
  @Post('bulk')
  @LimitRequests('rfq')
  createMany(@CurrentUser('id') userId: string, @Body() dto: CreateRfqsDto) {
    return this.rfqs.createMany(userId, dto);
  }

  @Roles(UserRole.BUYER)
  @Get('mine')
  listMine(
    @CurrentUser('id') userId: string,
    @Query() query: ListRfqsQueryDto,
  ) {
    return this.rfqs.listMine(userId, query);
  }

  @Roles(UserRole.ARTISAN)
  @Get('invited')
  listInvited(
    @CurrentUser('id') userId: string,
    @Query() query: ListRfqsQueryDto,
  ) {
    return this.rfqs.listInvited(userId, query);
  }

  @Get(':id')
  findOne(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.rfqs.findOne(user, id);
  }

  @Roles(UserRole.BUYER)
  @Patch(':id')
  update(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateRfqDto,
  ) {
    return this.rfqs.update(userId, id, dto);
  }

  @Roles(UserRole.BUYER, UserRole.ADMIN, UserRole.ARTISAN)
  @Get(':id/reference-image')
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  referenceImage(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.rfqs.referenceImage(user, id);
  }

  @Roles(UserRole.BUYER)
  @Post(':id/reference-image')
  @ApiImageUpload(true)
  @UseInterceptors(FileInterceptor('image', imageUploadOptions))
  addReference(
    @CurrentUser('id') buyerId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.rfqs.saveReference(buyerId, id, file, false);
  }

  @Roles(UserRole.BUYER)
  @Put(':id/reference-image')
  @ApiImageUpload(true)
  @UseInterceptors(FileInterceptor('image', imageUploadOptions))
  replaceReference(
    @CurrentUser('id') buyerId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.rfqs.saveReference(buyerId, id, file, true);
  }

  @Roles(UserRole.BUYER)
  @Delete(':id/reference-image')
  removeReference(
    @CurrentUser('id') buyerId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.rfqs.removeReference(buyerId, id);
  }

  @Roles(UserRole.BUYER)
  @Post(':id/send')
  @LimitRequests('rfq')
  send(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SendRfqDto,
  ) {
    return this.rfqs.send(userId, id, dto);
  }

  @Roles(UserRole.BUYER)
  @Post(':id/complete')
  @HttpCode(HttpStatus.OK)
  complete(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: VersionedDto,
  ) {
    return this.rfqs.changeStatus(user, id, {
      version: dto.version,
      status: RfqStatus.DELIVERED,
    });
  }

  @Roles(UserRole.BUYER, UserRole.ADMIN)
  @Patch(':id/status')
  changeStatus(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ChangeRfqStatusDto,
  ) {
    return this.rfqs.changeStatus(user, id, dto);
  }
}

/** BQL theo dõi và điều phối đơn sỉ của cả làng. */
@ApiTags('admin / rfqs')
@ApiBearerAuth()
@Roles(UserRole.ADMIN)
@Controller('admin/rfqs')
export class AdminRfqsController {
  constructor(private readonly rfqs: RfqsService) {}

  @Get()
  list(@Query() query: ListRfqsQueryDto) {
    return this.rfqs.listForAdmin(query);
  }

  @Post(':id/invitations')
  invite(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: InviteWorkshopsDto,
  ) {
    return this.rfqs.invite(user, id, dto);
  }
}
