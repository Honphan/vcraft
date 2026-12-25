import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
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
import {
  bumpVersion,
  lockRfq,
  requireEligibleWorkshops,
} from '../rfqs/rfq-lock.js';
import type {
  AcceptBidsDto,
  AllocateBidsDto,
  AllocateWorkshopsDto,
  UpdateAllocationStatusDto,
} from './dto/allocations.dto.js';

@Injectable()
export class AllocationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly rfqs: RfqsService,
  ) {}

  accept(buyerId: string, rfqId: string, { version, bidIds }: AcceptBidsDto) {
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
        let capacity = 0;
        for (const bidId of bidIds) {
          const bid = byId.get(bidId);
          if (!bid)
            throw new BadRequestException('Báo giá không thuộc yêu cầu này');
          if (bid.status !== BidStatus.SUBMITTED)
            throw new ConflictException('Báo giá không còn ở trạng thái chờ');
          capacity += bid.offeredQuantity;
        }
        if (bidIds.length > rfq.quantity || capacity < rfq.quantity)
          throw new BadRequestException(
            'Số lượng yêu cầu không thể phân bổ cho các báo giá đã chọn',
          );
        await requireEligibleWorkshops(tx, bidIds);
        const accepted = await this.rfqs.transition(
          tx,
          rfqId,
          version,
          RfqStatus.BIDDING,
          RfqStatus.ACCEPTED,
        );
        const submitted = { rfqId, status: BidStatus.SUBMITTED };
        const selected = await tx.bid.updateMany({
          where: { ...submitted, id: { in: bidIds } },
          data: { status: BidStatus.ACCEPTED },
        });
        if (selected.count !== bidIds.length)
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
        return accepted;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
    );
  }

  async acceptedBids(buyerId: string, id: string) {
    const rfq = await this.prisma.rfq.findUnique({
      where: { id, buyerId },
      select: {
        id: true,
        version: true,
        status: true,
        quantity: true,
        bids: {
          where: { status: BidStatus.ACCEPTED },
          select: {
            id: true,
            workshopId: true,
            offeredQuantity: true,
            allocation: true,
          },
        },
      },
    });
    if (!rfq) throw new NotFoundException('Không tìm thấy yêu cầu báo giá');
    return rfq;
  }

  select(user: AuthUser, rfqId: string, dto: AllocateBidsDto) {
    // BQL được điều phối mọi yêu cầu nên không giới hạn theo khách.
    const buyerId = user.role === UserRole.ADMIN ? null : user.id;
    return this.saveAllocations(buyerId, rfqId, dto, 'selection');
  }

  allocate(buyerId: string, rfqId: string, dto: AllocateBidsDto) {
    return this.saveAllocations(buyerId, rfqId, dto, 'bid');
  }

  allocateWorkshops(buyerId: string, rfqId: string, dto: AllocateWorkshopsDto) {
    return this.saveAllocations(buyerId, rfqId, dto, 'workshop');
  }

  private saveAllocations(
    buyerId: string | null,
    rfqId: string,
    { version, items }: AllocateBidsDto | AllocateWorkshopsDto,
    source: 'bid' | 'workshop' | 'selection',
  ) {
    return this.prisma.$transaction(async (tx) => {
      const rfq = await lockRfq(tx, rfqId);
      if (buyerId !== null && rfq.buyerId !== buyerId)
        throw new ForbiddenException();
      const selecting = source === 'selection';
      const firstSelection = selecting && rfq.status === RfqStatus.BIDDING;
      if (
        (!firstSelection && rfq.status !== RfqStatus.ACCEPTED) ||
        rfq.version !== version
      )
        throw new ConflictException(
          'Yêu cầu chưa được chấp nhận hoặc đã thay đổi',
        );
      const eligibleStatuses = firstSelection
        ? [BidStatus.SUBMITTED]
        : selecting
          ? [BidStatus.ACCEPTED, BidStatus.REJECTED]
          : [BidStatus.ACCEPTED];
      const bids = await tx.$queryRaw<
        { id: string; workshopId: string; offeredQuantity: number }[]
      >`
        SELECT id, workshop_id AS "workshopId", offered_quantity AS "offeredQuantity" FROM bids
        WHERE rfq_id=${rfqId}::uuid AND status::text = ANY(${eligibleStatuses}::text[]) ORDER BY id FOR UPDATE`;
      if (
        !selecting &&
        (await tx.orderAllocation.findFirst({
          where: { bid: { rfqId } },
          select: { id: true },
        }))
      )
        throw new ConflictException('Yêu cầu đã có phân bổ');
      const startProduction = source === 'workshop';
      const remaining = new Map(
        bids.map((bid) => [startProduction ? bid.workshopId : bid.id, bid]),
      );
      const matched = items.map((item) => {
        const key = 'workshopId' in item ? item.workshopId : item.bidId;
        const bid = remaining.get(key);
        if (!bid)
          throw new BadRequestException(
            'Báo giá chưa được chấp nhận hoặc bị trùng',
          );
        remaining.delete(key);
        return { bid, allocatedQuantity: item.allocatedQuantity };
      });
      const total = matched.reduce(
        (sum, item) => sum + item.allocatedQuantity,
        0,
      );
      if ((!selecting && remaining.size) || total !== rfq.quantity)
        throw new BadRequestException(
          'Phải phân bổ đủ tổng số lượng cho tất cả báo giá đã chấp nhận',
        );
      if (
        matched.some(
          ({ bid, allocatedQuantity }) =>
            allocatedQuantity > bid.offeredQuantity,
        )
      )
        throw new BadRequestException('Vượt số lượng xưởng đã chào');
      const ids = matched.map(({ bid }) => bid.id);
      await requireEligibleWorkshops(tx, ids);
      if (selecting) {
        // Chỉ được sửa trước khi sản xuất. Không thay thế phần việc đã bắt đầu.
        const existing = await tx.orderAllocation.findMany({
          where: { bid: { rfqId } },
          select: { status: true },
        });
        if (existing.some((row) => row.status !== AllocationStatus.ASSIGNED))
          throw new ConflictException(
            'Không thể thay đổi phần việc đã bắt đầu',
          );
        await tx.orderAllocation.deleteMany({
          where: { bid: { rfqId }, status: AllocationStatus.ASSIGNED },
        });
        const selected = await tx.bid.updateMany({
          where: { rfqId, id: { in: ids } },
          data: { status: BidStatus.ACCEPTED },
        });
        const rejected = await tx.bid.updateMany({
          where: { rfqId, id: { in: [...remaining.keys()] } },
          data: { status: BidStatus.REJECTED },
        });
        if (selected.count !== ids.length || rejected.count !== remaining.size)
          throw new ConflictException('Danh sách báo giá đã thay đổi');
      }
      const created = await tx.orderAllocation.createMany({
        data: matched.map(({ bid, allocatedQuantity }) => ({
          bidId: bid.id,
          allocatedQuantity,
          status: startProduction
            ? AllocationStatus.IN_PRODUCTION
            : AllocationStatus.ASSIGNED,
        })),
        skipDuplicates: true,
      });
      if (created.count !== items.length)
        throw new ConflictException('Không thể tạo đủ phân bổ');
      if (firstSelection) {
        return this.rfqs.transition(
          tx,
          rfqId,
          version,
          rfq.status,
          RfqStatus.ACCEPTED,
        );
      }
      if (startProduction) {
        const updated = await this.rfqs.transition(
          tx,
          rfqId,
          version,
          rfq.status,
          RfqStatus.IN_PRODUCTION,
        );
        return {
          id: rfqId,
          status: updated.status,
          version: updated.version,
          items,
        };
      }
      await bumpVersion(tx, rfq);
      return { id: rfqId, version: version + 1, items };
    });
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
