import {
  ConflictException,
  Injectable,
  NotFoundException,
  NotImplementedException,
} from '@nestjs/common';
import { BidStatus } from '../../generated/prisma/enums.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { RfqsService } from '../rfqs/rfqs.service.js';
import { WorkshopsService } from '../workshops/workshops.service.js';
import type { CreateBidDto } from './dto/bids.dto.js';

@Injectable()
export class BidsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly workshops: WorkshopsService,
    private readonly rfqs: RfqsService,
  ) {}

  /**
   * Xưởng chào giá.
   * TODO:
   *  1. requireOwnWorkshop, kiểm tra xưởng có trong rfq_invitations của RFQ
   *  2. RFQ phải ở SENT hoặc BIDDING
   *  3. Trong $transaction: tạo bid (UQ rfq_id + workshop_id → 409 nếu đã chào giá);
   *     nếu RFQ đang SENT thì this.rfqs.transition(tx, rfqId, rfq.version, SENT, BIDDING)
   */
  submit(_ownerId: string, _rfqId: string, _dto: CreateBidDto): Promise<unknown> {
    throw new NotImplementedException('Chào giá: chưa cài đặt');
  }

  /** Buyer chủ RFQ xem các bid đã nhận. */
  async listForRfq(buyerId: string, rfqId: string) {
    await this.rfqs.requireOwnRfq(buyerId, rfqId);
    return this.prisma.bid.findMany({
      where: { rfqId },
      include: {
        workshop: { select: { id: true, name: true, slug: true } },
        allocation: true,
      },
      orderBy: [{ unitPrice: 'asc' }, { leadDays: 'asc' }],
    });
  }

  async listMine(ownerId: string) {
    const workshop = await this.workshops.requireOwnWorkshop(ownerId);
    return this.prisma.bid.findMany({
      where: { workshopId: workshop.id },
      include: {
        rfq: { select: { id: true, title: true, quantity: true, status: true } },
        allocation: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async withdraw(ownerId: string, bidId: string) {
    const workshop = await this.workshops.requireOwnWorkshop(ownerId);
    const bid = await this.prisma.bid.findFirst({
      where: { id: bidId, workshopId: workshop.id },
    });
    if (!bid) throw new NotFoundException('Không tìm thấy báo giá');
    if (bid.status !== BidStatus.SUBMITTED) {
      throw new ConflictException('Chỉ rút được báo giá đang chờ');
    }
    return this.prisma.bid.update({
      where: { id: bidId },
      data: { status: BidStatus.WITHDRAWN },
    });
  }
}
