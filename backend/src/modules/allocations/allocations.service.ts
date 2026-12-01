import {
  Injectable,
  NotFoundException,
  NotImplementedException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { RfqsService } from '../rfqs/rfqs.service.js';
import { WorkshopsService } from '../workshops/workshops.service.js';
import type {
  AcceptBidsDto,
  UpdateAllocationStatusDto,
} from './dto/allocations.dto.js';

@Injectable()
export class AllocationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly rfqs: RfqsService,
    private readonly workshops: WorkshopsService,
  ) {}

  /**
   * BIDDING → ACCEPTED: điều phối đơn lớn cho nhiều hộ cùng làm.
   * TODO (trong một $transaction):
   *  1. requireOwnRfq; this.rfqs.transition(tx, rfqId, dto.version, BIDDING, ACCEPTED)
   *     — khoá lạc quan đảm bảo hai lần bấm "chấp nhận" không cùng chạy
   *  2. Kiểm tra mỗi bid thuộc RFQ, đang SUBMITTED,
   *     allocatedQuantity <= offeredQuantity, tổng = rfq.quantity
   *  3. Bid được chọn → ACCEPTED, bid còn lại → REJECTED
   *  4. createMany order_allocations (UQ bid_id)
   */
  accept(_buyerId: string, _rfqId: string, _dto: AcceptBidsDto): Promise<unknown> {
    throw new NotImplementedException('Chấp nhận báo giá & phân bổ: chưa cài đặt');
  }

  listForRfq(rfqId: string) {
    return this.prisma.orderAllocation.findMany({
      where: { bid: { rfqId } },
      include: {
        bid: {
          include: { workshop: { select: { id: true, name: true, slug: true } } },
        },
      },
    });
  }

  /** Xưởng cập nhật tiến độ phần việc được giao. */
  async updateStatus(ownerId: string, id: string, dto: UpdateAllocationStatusDto) {
    const workshop = await this.workshops.requireOwnWorkshop(ownerId);
    const allocation = await this.prisma.orderAllocation.findFirst({
      where: { id, bid: { workshopId: workshop.id } },
    });
    if (!allocation) throw new NotFoundException('Không tìm thấy phân bổ');
    // TODO: khi mọi allocation COMPLETED → gợi ý buyer chuyển RFQ sang DELIVERED
    return this.prisma.orderAllocation.update({
      where: { id },
      data: { status: dto.status },
    });
  }
}
