import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import type { AuthUser } from '../../common/types/auth-user.js';
import { UserRole } from '../../generated/prisma/enums.js';
import {
  ChangeRfqStatusDto,
  CreateRfqDto,
  ListRfqsQueryDto,
  SendRfqDto,
  UpdateRfqDto,
} from './dto/rfqs.dto.js';
import { RfqsService } from './rfqs.service.js';

@ApiTags('rfqs (yêu cầu báo giá)')
@ApiBearerAuth()
@Controller('rfqs')
export class RfqsController {
  constructor(private readonly rfqs: RfqsService) {}

  @Roles(UserRole.BUYER)
  @Post()
  create(@CurrentUser('id') userId: string, @Body() dto: CreateRfqDto) {
    return this.rfqs.create(userId, dto);
  }

  @Roles(UserRole.BUYER)
  @Get('mine')
  listMine(@CurrentUser('id') userId: string, @Query() query: ListRfqsQueryDto) {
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
  findOne(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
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

  @Roles(UserRole.BUYER)
  @Post(':id/send')
  send(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SendRfqDto,
  ) {
    return this.rfqs.send(userId, id, dto);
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
