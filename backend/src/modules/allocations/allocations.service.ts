import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AuthUser } from '../../common/types/auth-user.js';
import { Prisma } from '../../generated/prisma/client.js';
import {
  AllocationStatus,
  BidStatus,
  RfqStatus,
  UserRole,
} from '../../generated/prisma/enums.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { RfqsService } from '../rfqs/rfqs.service.js';
import { bumpVersion, lockRfq } from '../rfqs/rfq-lock.js';
import type {
  AcceptBidsDto,
  UpdateAllocationStatusDto,
} from './dto/allocations.dto.js';

@Injectable()
export class AllocationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly rfqs: RfqsService,
  ) {}

  accept(buyerId: string, rfqId: string, { version, items }: AcceptBidsDto) {
    return this.prisma.$transaction(
      async (tx) => {
        // Cùng thứ tự khóa với BidsService.withdraw: RFQ trước, sau đó mới tới bid.
        const [rfq] = await tx.$queryRaw<
          { status: RfqStatus; version: number; quantity: number }[]
        >`
          SELECT status, version, quantity FROM rfqs
          WHERE id = ${rfqId}::uuid AND buyer_id = ${buyerId}::uuid
          FOR UPDATE
        `;
        if (!rfq) throw new NotFoundException('Không tìm thấy yêu cầu báo giá');
        if (rfq.status !== RfqStatus.BIDDING || rfq.version !== version)
          throw new ConflictException(
            'Yêu cầu hoặc danh sách báo giá đã thay đổi, vui lòng tải lại',
          );

        const bids = await tx.$queryRaw<
          { id: string; status: BidStatus; offeredQuantity: number }[]
        >`
          SELECT id, status, offered_quantity AS "offeredQuantity" FROM bids
          WHERE rfq_id = ${rfqId}::uuid ORDER BY id FOR UPDATE
        `;
        const byId = new Map(bids.map((bid) => [bid.id, bid]));
        let total = 0;
        for (const { bidId, allocatedQuantity } of items) {
          const bid = byId.get(bidId);
          if (!bid)
            throw new BadRequestException('Báo giá không thuộc yêu cầu này');
          if (bid.status !== BidStatus.SUBMITTED)
            throw new ConflictException(
              'Báo giá được chọn không còn ở trạng thái chờ',
            );
          if (allocatedQuantity > bid.offeredQuantity)
            throw new BadRequestException(
              'Số lượng phân bổ vượt số lượng xưởng đã chào',
            );
          total += allocatedQuantity;
        }
        if (total !== rfq.quantity)
          throw new BadRequestException(
            'Tổng số lượng phân bổ phải bằng số lượng yêu cầu',
          );
        if (
          await tx.orderAllocation.findFirst({
            where: { bid: { rfqId } },
            select: { id: true },
          })
        )
          throw new ConflictException('Yêu cầu đã có phân bổ');

        const accepted = await this.rfqs.transition(
          tx,
          rfqId,
          version,
          RfqStatus.BIDDING,
          RfqStatus.ACCEPTED,
        );
        const submitted = { rfqId, status: BidStatus.SUBMITTED };
        const selected = await tx.bid.updateMany({
          where: { ...submitted, id: { in: items.map((item) => item.bidId) } },
          data: { status: BidStatus.ACCEPTED },
        });
        if (selected.count !== items.length)
          throw new ConflictException('Danh sách báo giá đã thay đổi');
        const rejected = await tx.bid.updateMany({
          where: submitted,
          data: { status: BidStatus.REJECTED },
        });
        const pendingCount = bids.filter(
          (bid) => bid.status === BidStatus.SUBMITTED,
        ).length;
        if (selected.count + rejected.count !== pendingCount)
          throw new ConflictException('Không thể cập nhật đầy đủ các báo giá');
        const created = await tx.orderAllocation.createMany({
          data: items.map(({ bidId, allocatedQuantity }) => ({
            bidId,
            allocatedQuantity,
          })),
          skipDuplicates: true,
        });
        if (created.count !== items.length)
          throw new ConflictException('Không thể tạo đủ phân bổ cho các xưởng');
        return accepted;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
    );
  }

  listForRfq(rfqId: string, user: AuthUser) {
    return this.prisma.orderAllocation.findMany({
      where: {
        bid: {
          rfqId,
          ...(user.role === UserRole.ARTISAN && {
            workshop: { ownerId: user.id },
          }),
        },
      },
      include: {
        bid: {
          include: {
            workshop: { select: { id: true, name: true, slug: true } },
          },
        },
      },
    });
  }

  /** Xưởng cập nhật tiến độ phần việc được giao. */
  updateStatus(ownerId: string, id: string, dto: UpdateAllocationStatusDto) {
    return this.prisma.$transaction(async (tx) => {
      // Chỉ định tuyến trước khi khóa. Kiểm tra lại quyền và trạng thái dưới khóa.
      const route = await tx.orderAllocation.findFirst({
        where: { id, bid: { workshop: { ownerId } } },
        select: { bidId: true, bid: { select: { rfqId: true } } },
      });
      if (!route) throw new NotFoundException('Không tìm thấy phân bổ');
      const rfq = await lockRfq(tx, route.bid.rfqId);
      if (rfq.status !== RfqStatus.IN_PRODUCTION)
        throw new ConflictException(
          'Chỉ cập nhật tiến độ khi yêu cầu đang sản xuất',
        );
      const [bid] = await tx.$queryRaw<{ status: BidStatus }[]>`
        SELECT b.status FROM bids b JOIN workshops w ON w.id = b.workshop_id
        WHERE b.id = ${route.bidId}::uuid AND b.rfq_id = ${rfq.id}::uuid AND w.owner_id = ${ownerId}::uuid
        FOR UPDATE OF b FOR SHARE OF w
      `;
      if (!bid) throw new NotFoundException('Không tìm thấy phân bổ');
      if (bid.status !== BidStatus.ACCEPTED)
        throw new ConflictException('Báo giá chưa được chấp nhận');
      const from =
        dto.status === AllocationStatus.IN_PRODUCTION
          ? AllocationStatus.ASSIGNED
          : AllocationStatus.IN_PRODUCTION;
      // UPDATE lấy khóa hàng phân bổ và kiểm tra trạng thái nguồn trong cùng câu lệnh.
      const [updated] = await tx.orderAllocation.updateManyAndReturn({
        where: { id, bidId: route.bidId, status: from },
        data: { status: dto.status },
      });
      if (!updated)
        throw new ConflictException(
          'Phần việc đã thay đổi hoặc không thể chuyển sang trạng thái này',
        );
      await bumpVersion(tx, rfq);
      return updated;
    });
  }
}
