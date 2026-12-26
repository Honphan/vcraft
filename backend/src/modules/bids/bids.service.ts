import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { bumpVersion, lockRfq, type LockedRfq } from '../rfqs/rfq-lock.js';
import { paginate } from '../../common/dto/paginated-response.js';
import type { AuthUser } from '../../common/types/auth-user.js';
import {
  BidStatus,
  RfqStatus,
  UserRole,
} from '../../generated/prisma/enums.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { buyerContact, isWon, RfqsService } from '../rfqs/rfqs.service.js';
import { WorkshopsService } from '../workshops/workshops.service.js';
import type { CreateBidDto, ListMyBidsQueryDto } from './dto/bids.dto.js';

@Injectable()
export class BidsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly workshops: WorkshopsService,
    private readonly rfqs: RfqsService,
  ) {}

  private requireOpen(rfq: LockedRfq) {
    if (rfq.status !== RfqStatus.SENT && rfq.status !== RfqStatus.BIDDING)
      throw new ConflictException('Yêu cầu không còn nhận thay đổi báo giá');
  }

  submit(ownerId: string, rfqId: string, dto: CreateBidDto) {
    return this.prisma.$transaction(async (tx) => {
      const rfq = await lockRfq(tx, rfqId);
      const [workshop] = await tx.$queryRaw<{ id: string }[]>`
        SELECT w.id FROM workshops w
        JOIN users u ON u.id = w.owner_id
        JOIN rfq_invitations i ON i.workshop_id = w.id
        WHERE i.rfq_id = ${rfqId}::uuid AND w.owner_id = ${ownerId}::uuid
          AND w.approval_status = 'APPROVED' AND u.status = 'ACTIVE' AND u.role = 'ARTISAN'
        FOR SHARE OF w, u, i
      `;
      if (!workshop)
        throw new ForbiddenException(
          'Xưởng chưa được mời hoặc không đủ điều kiện báo giá',
        );
      this.requireOpen(rfq);
      // RFQ đã được khóa. Chỉ mở lại báo giá đã rút, giữ nguyên liên kết và ID.
      const workshopId = workshop.id;
      const existing = await tx.bid.findUnique({
        where: { rfqId_workshopId: { rfqId, workshopId } },
        select: { id: true, status: true },
      });
      if (existing && existing.status !== BidStatus.WITHDRAWN)
        throw new ConflictException('Xưởng đã gửi báo giá cho yêu cầu này');
      const data = {
        unitPrice: dto.unitPrice,
        offeredQuantity: dto.offeredQuantity,
        leadDays: dto.leadDays,
        message: dto.message ?? null,
        status: BidStatus.SUBMITTED,
      };
      const bid = existing
        ? await tx.bid.update({
            where: { id: existing.id, status: BidStatus.WITHDRAWN },
            data,
          })
        : await tx.bid.create({ data: { rfqId, workshopId, ...data } });
      if (rfq.status === RfqStatus.SENT) {
        await this.rfqs.transition(
          tx,
          rfq.id,
          rfq.version,
          rfq.status,
          RfqStatus.BIDDING,
        );
      } else {
        await bumpVersion(tx, rfq);
      }
      return bid;
    });
  }

  /** Khách chủ RFQ hoặc BQL xem các báo giá đã nhận. */
  async listForRfq(user: AuthUser, rfqId: string) {
    const isAdmin = user.role === UserRole.ADMIN;
    if (isAdmin) await this.rfqs.findOne(user, rfqId);
    else await this.rfqs.requireOwnRfq(user.id, rfqId);
    const bids = await this.prisma.bid.findMany({
      where: { rfqId },
      include: {
        workshop: {
          select: { id: true, name: true, slug: true, contactPhone: true },
        },
        allocation: true,
      },
      orderBy: [{ unitPrice: 'asc' }, { leadDays: 'asc' }],
    });
    // Khách chỉ thấy số điện thoại của xưởng đã chọn.
    return bids.map((bid) =>
      isAdmin || isWon(bid)
        ? bid
        : { ...bid, workshop: { ...bid.workshop, contactPhone: undefined } },
    );
  }

  async listMine(ownerId: string, { page, limit }: ListMyBidsQueryDto) {
    const { id: workshopId } = await this.workshops.requireOwnWorkshop(ownerId);
    const where = { workshopId };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.bid.findMany({
        where,
        include: {
          rfq: {
            select: {
              id: true,
              title: true,
              quantity: true,
              status: true,
              requiredDate: true,
              deliveryAddress: true,
              buyer: { select: buyerContact },
            },
          },
          allocation: true,
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.bid.count({ where }),
    ]);
    return paginate(
      items.map((bid) =>
        isWon(bid) ? bid : { ...bid, rfq: { ...bid.rfq, buyer: undefined } },
      ),
      total,
      page,
      limit,
    );
  }

  withdraw(ownerId: string, bidId: string) {
    return this.prisma.$transaction(async (tx) => {
      // Chỉ đọc để tìm RFQ. Luôn khóa RFQ trước khi khóa và kiểm tra lại bid.
      const route = await tx.bid.findFirst({
        where: { id: bidId, workshop: { ownerId } },
        select: { rfqId: true },
      });
      if (!route) throw new NotFoundException('Không tìm thấy báo giá');
      const rfq = await lockRfq(tx, route.rfqId);
      this.requireOpen(rfq);
      const [bid] = await tx.$queryRaw<
        { workshopId: string; status: BidStatus }[]
      >`
        SELECT b.workshop_id AS "workshopId", b.status
        FROM bids b JOIN workshops w ON w.id = b.workshop_id
        WHERE b.id = ${bidId}::uuid AND b.rfq_id = ${rfq.id}::uuid AND w.owner_id = ${ownerId}::uuid
        FOR UPDATE OF b FOR SHARE OF w
      `;
      if (!bid) throw new NotFoundException('Không tìm thấy báo giá');
      if (bid.status !== BidStatus.SUBMITTED)
        throw new ConflictException('Chỉ rút được báo giá đang chờ');
      const withdrawn = await tx.bid.update({
        where: {
          id: bidId,
          rfqId: rfq.id,
          workshopId: bid.workshopId,
          status: BidStatus.SUBMITTED,
        },
        data: { status: BidStatus.WITHDRAWN },
      });
      await bumpVersion(tx, rfq);
      return withdrawn;
    });
  }
}
