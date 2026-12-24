import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { UserRole } from '../../generated/prisma/enums.js';
import { BidsService } from './bids.service.js';
import { CreateBidDto } from './dto/bids.dto.js';

@ApiTags('bids (chào giá)')
@ApiBearerAuth()
@Controller()
export class BidsController {
  constructor(private readonly bids: BidsService) {}

  @Roles(UserRole.ARTISAN)
  @Post('rfqs/:rfqId/bids')
  submit(
    @CurrentUser('id') userId: string,
    @Param('rfqId', ParseUUIDPipe) rfqId: string,
    @Body() dto: CreateBidDto,
  ) {
    return this.bids.submit(userId, rfqId, dto);
  }

  @Roles(UserRole.BUYER)
  @Get('rfqs/:rfqId/bids')
  listForRfq(
    @CurrentUser('id') userId: string,
    @Param('rfqId', ParseUUIDPipe) rfqId: string,
  ) {
    return this.bids.listForRfq(userId, rfqId);
  }

  @Roles(UserRole.ARTISAN)
  @Get('bids/mine')
  listMine(@CurrentUser('id') userId: string) {
    return this.bids.listMine(userId);
  }

  @Roles(UserRole.ARTISAN)
  @Patch('bids/:id/withdraw')
  withdraw(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ) {
    if (
      body !== undefined &&
      (!body ||
        typeof body !== 'object' ||
        Array.isArray(body) ||
        Object.keys(body).length)
    )
      throw new BadRequestException(
        'Rút báo giá không nhận dữ liệu trong body',
      );
    return this.bids.withdraw(userId, id);
  }
}
