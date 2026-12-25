import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import type { AuthUser } from '../../common/types/auth-user.js';
import { UserRole } from '../../generated/prisma/enums.js';
import { RfqsService } from '../rfqs/rfqs.service.js';
import { AllocationsService } from './allocations.service.js';
import {
  AcceptBidsDto,
  AllocateBidsDto,
  AllocateWorkshopsDto,
  UpdateAllocationStatusDto,
} from './dto/allocations.dto.js';

@ApiTags('allocations (điều phối đơn)')
@ApiBearerAuth()
@Controller()
export class AllocationsController {
  constructor(
    private readonly allocations: AllocationsService,
    private readonly rfqs: RfqsService,
  ) {}

  @Roles(UserRole.BUYER)
  @Post('rfqs/:rfqId/accept')
  accept(
    @CurrentUser('id') userId: string,
    @Param('rfqId', ParseUUIDPipe) rfqId: string,
    @Body() dto: AcceptBidsDto,
  ) {
    return this.allocations.accept(userId, rfqId, dto);
  }

  /** Khách tự chọn, hoặc BQL điều phối thay khách. */
  @Roles(UserRole.BUYER, UserRole.ADMIN)
  @Put('rfqs/:rfqId/selection')
  select(
    @CurrentUser() user: AuthUser,
    @Param('rfqId', ParseUUIDPipe) rfqId: string,
    @Body() dto: AllocateBidsDto,
  ) {
    return this.allocations.select(user, rfqId, dto);
  }

  @Roles(UserRole.BUYER)
  @Get('rfqs/:rfqId/accepted-bids')
  acceptedBids(
    @CurrentUser('id') buyerId: string,
    @Param('rfqId', ParseUUIDPipe) rfqId: string,
  ) {
    return this.allocations.acceptedBids(buyerId, rfqId);
  }

  @Roles(UserRole.BUYER)
  @Post('rfqs/:rfqId/assignments')
  allocate(
    @CurrentUser('id') buyerId: string,
    @Param('rfqId', ParseUUIDPipe) rfqId: string,
    @Body() dto: AllocateBidsDto,
  ) {
    return this.allocations.allocate(buyerId, rfqId, dto);
  }

  @Roles(UserRole.BUYER)
  @Post('rfqs/:rfqId/allocations')
  allocateWorkshops(
    @CurrentUser('id') buyerId: string,
    @Param('rfqId', ParseUUIDPipe) rfqId: string,
    @Body() dto: AllocateWorkshopsDto,
  ) {
    return this.allocations.allocateWorkshops(buyerId, rfqId, dto);
  }

  @Get('rfqs/:rfqId/allocations')
  async listForRfq(
    @CurrentUser() user: AuthUser,
    @Param('rfqId', ParseUUIDPipe) rfqId: string,
  ) {
    await this.rfqs.findOne(user, rfqId); // kiểm tra quyền xem RFQ
    return this.allocations.listForRfq(rfqId, user);
  }

  @Roles(UserRole.ARTISAN)
  @Patch('allocations/:id/status')
  updateStatus(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAllocationStatusDto,
  ) {
    return this.allocations.updateStatus(userId, id, dto);
  }
}
