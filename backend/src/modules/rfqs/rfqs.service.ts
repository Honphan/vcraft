import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { paginate } from '../../common/dto/paginated-response.js';
import type { AuthUser } from '../../common/types/auth-user.js';
import { Prisma } from '../../generated/prisma/client.js';
import {
  AllocationStatus,
  BidStatus,
  RfqStatus,
  UserRole,
} from '../../generated/prisma/enums.js';
import {
  lockRfq,
  requireEligibleWorkshops,
  type LockedRfq,
} from './rfq-lock.js';
import { ImageProcessingService } from '../../storage/image-processing.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { WorkshopsService } from '../workshops/workshops.service.js';
import type {
  ChangeRfqStatusDto,
  CreateRfqDto,
  ListRfqsQueryDto,
  SendRfqDto,
  UpdateRfqDto,
} from './dto/rfqs.dto.js';
import { assertTransition, timestampFieldFor } from './rfq-state-machine.js';

type Tx = Prisma.TransactionClient;

@Injectable()
export class RfqsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly workshops: WorkshopsService,
    private readonly images: ImageProcessingService,
  ) {}

  // ───────────── Buyer ─────────────

  create(buyerId: string, dto: CreateRfqDto) {
    return this.prisma.rfq.create({ data: { ...dto, buyerId } });
  }

  async listMine(buyerId: string, query: ListRfqsQueryDto) {
    const where: Prisma.RfqWhereInput = { buyerId, status: query.status };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.rfq.findMany({
        where,
        include: { _count: { select: { bids: true, invitations: true } } },
        orderBy: { createdAt: 'desc' },
        skip: query.skip,
        take: query.limit,
      }),
      this.prisma.rfq.count({ where }),
    ]);
    return paginate(items, total, query.page, query.limit);
  }

  private async lockDraft(
    tx: Tx,
    buyerId: string,
    id: string,
    version: number,
  ) {
    const [draft] = await tx.$queryRaw<
      {
        status: RfqStatus;
        version: number;
        artworkId: string | null;
        hasReference: boolean;
      }[]
    >`
      SELECT status, version, artwork_id AS "artworkId", reference_image_url IS NOT NULL AS "hasReference" FROM rfqs
      WHERE id = ${id}::uuid AND buyer_id = ${buyerId}::uuid
      FOR UPDATE
    `;
    if (!draft) throw new NotFoundException('Không tìm thấy yêu cầu báo giá');
    if (draft.status !== RfqStatus.DRAFT || draft.version !== version)
      throw new ConflictException(
        'Yêu cầu đã thay đổi hoặc không còn là bản nháp, vui lòng tải lại',
      );
    return draft;
  }

  update(buyerId: string, id: string, { version, ...fields }: UpdateRfqDto) {
    return this.prisma.$transaction(async (tx) => {
      await this.lockDraft(tx, buyerId, id, version);
      return tx.rfq.update({
        where: { id, buyerId, version, status: RfqStatus.DRAFT },
        data: { ...fields, version: { increment: 1 } },
      });
    });
  }

  async referenceImage(user: AuthUser, id: string) {
    const access: Prisma.RfqWhereInput =
      user.role === UserRole.ADMIN
        ? {}
        : user.role === UserRole.BUYER
          ? { buyerId: user.id }
          : user.role === UserRole.ARTISAN
            ? {
                status: {
                  in: [
                    RfqStatus.SENT,
                    RfqStatus.BIDDING,
                    RfqStatus.ACCEPTED,
                    RfqStatus.IN_PRODUCTION,
                    RfqStatus.DELIVERED,
                  ],
                },
                invitations: {
                  some: {
                    workshop: {
                      ownerId: user.id,
                      approvalStatus: 'APPROVED',
                      owner: { status: 'ACTIVE' },
                    },
                  },
                },
              }
            : { OR: [] };
    const rfq = await this.prisma.rfq.findFirst({
      where: { id, ...access },
      select: { referenceImagePublicId: true },
    });
    if (!rfq?.referenceImagePublicId)
      throw new NotFoundException('Không tìm thấy ảnh');
    return this.images.streamPrivate(rfq.referenceImagePublicId);
  }

  private async referenceDraft(buyerId: string, id: string, existing: boolean) {
    const draft = await this.requireOwnRfq(buyerId, id);
    if (draft.status !== RfqStatus.DRAFT)
      throw new ConflictException('Chỉ được sửa ảnh của bản nháp');
    if (!!draft.referenceImageUrl !== existing)
      throw new ConflictException(
        existing ? 'Chưa có ảnh tham chiếu' : 'Đã có ảnh tham chiếu',
      );
    return draft;
  }

  private async changeReference(
    buyerId: string,
    id: string,
    version: number,
    existing: boolean,
    publicId: string | null,
    url: string | null,
  ) {
    return this.prisma.$transaction(async (tx) => {
      // Mỗi lần thay đổi ảnh đều tăng version, nên bản nháp bị sửa đồng thời sẽ trả 409.
      const draft = await this.lockDraft(tx, buyerId, id, version);
      if (draft.hasReference !== existing)
        throw new ConflictException('Ảnh tham chiếu đã thay đổi');
      await tx.$executeRaw`UPDATE rfqs SET legacy_reference_image_url=NULL WHERE id=${id}::uuid AND legacy_reference_image_url IS NOT NULL`;
      return tx.rfq.update({
        where: { id, buyerId, status: RfqStatus.DRAFT, version },
        data: {
          referenceImagePublicId: publicId,
          referenceImageUrl: url,
          version: { increment: 1 },
        },
        select: { id: true, referenceImageUrl: true, version: true },
      });
    });
  }

  async saveReference(
    buyerId: string,
    id: string,
    file: Express.Multer.File,
    replace: boolean,
  ) {
    const draft = await this.referenceDraft(buyerId, id, replace);
    const stored = await this.images.storeReference(file, id);
    const key = stored.publicId ?? stored.key;
    const result = await this.changeReference(
      buyerId,
      id,
      draft.version,
      replace,
      key,
      `/api/rfqs/${id}/reference-image`,
    ).catch(async (error) => {
      await Promise.allSettled([this.images.removeReference(key)]);
      throw error;
    });
    if (draft.referenceImagePublicId)
      await this.images.removeReference(draft.referenceImagePublicId);
    return result;
  }

  async removeReference(buyerId: string, id: string) {
    const draft = await this.referenceDraft(buyerId, id, true);
    const result = await this.changeReference(
      buyerId,
      id,
      draft.version,
      true,
      null,
      null,
    );
    if (draft.referenceImagePublicId)
      await this.images.removeReference(draft.referenceImagePublicId);
    return result;
  }

  send(buyerId: string, id: string, { version, workshopIds }: SendRfqDto) {
    return this.prisma.$transaction(async (tx) => {
      const { artworkId } = await this.lockDraft(tx, buyerId, id, version);
      const filter = workshopIds
        ? Prisma.sql`w.id = ANY(${workshopIds}::uuid[])`
        : Prisma.sql`EXISTS (
            SELECT 1 FROM artworks a
            WHERE a.workshop_id = w.id AND a.status = 'PUBLISHED'
              AND (${artworkId}::uuid IS NULL OR a.id = ${artworkId}::uuid
                OR a.theme = (SELECT NULLIF(theme, '') FROM artworks
                              WHERE id = ${artworkId}::uuid AND status = 'PUBLISHED'))
          )`;
      // Giữ quyền nhận lời mời ổn định cho tới khi transaction kết thúc.
      const recipients = await tx.$queryRaw<{ id: string }[]>(Prisma.sql`
        SELECT w.id FROM workshops w JOIN users u ON u.id = w.owner_id
        WHERE w.approval_status = 'APPROVED' AND u.status = 'ACTIVE'
          AND u.role = 'ARTISAN' AND ${filter}
        ORDER BY w.id FOR SHARE OF w, u
      `);
      if (workshopIds && recipients.length !== workshopIds.length)
        throw new BadRequestException(
          'Có xưởng không tồn tại hoặc không đủ điều kiện nhận lời mời',
        );
      if (!recipients.length)
        throw new ConflictException(
          'Chưa có xưởng phù hợp để nhận yêu cầu báo giá',
        );
      await tx.rfqInvitation.createMany({
        data: recipients.map(({ id: workshopId }) => ({
          rfqId: id,
          workshopId,
        })),
        skipDuplicates: true,
      });
      return this.transition(tx, id, version, RfqStatus.DRAFT, RfqStatus.SENT);
    });
  }

  changeStatus(user: AuthUser, id: string, dto: ChangeRfqStatusDto) {
    return this.prisma.$transaction(async (tx) => {
      const rfq = await lockRfq(tx, id);
      if (
        !(user.role === UserRole.ADMIN && dto.status === RfqStatus.CANCELLED) &&
        (user.role !== UserRole.BUYER || rfq.buyerId !== user.id)
      )
        throw new ForbiddenException();
      if (rfq.version !== dto.version)
        throw new ConflictException(
          'Tiến độ đã thay đổi, vui lòng tải lại yêu cầu',
        );
      assertTransition(rfq.status, dto.status);
      await this.syncAllocations(tx, rfq, dto.status);
      return this.transition(tx, id, dto.version, rfq.status, dto.status);
    });
  }

  private async syncAllocations(tx: Tx, rfq: LockedRfq, target: RfqStatus) {
    const bids = await tx.$queryRaw<{ id: string; status: BidStatus }[]>`
      SELECT id, status FROM bids WHERE rfq_id = ${rfq.id}::uuid ORDER BY id FOR UPDATE
    `;
    const rows = await tx.$queryRaw<
      {
        id: string;
        bidId: string;
        status: AllocationStatus;
        quantity: number;
      }[]
    >`
      SELECT a.id, a.bid_id AS "bidId", a.status, a.allocated_quantity AS quantity
      FROM order_allocations a JOIN bids b ON b.id = a.bid_id
      WHERE b.rfq_id = ${rfq.id}::uuid ORDER BY a.id FOR UPDATE OF a
    `;
    if (target === RfqStatus.CANCELLED) {
      await tx.bid.updateMany({
        where: {
          rfqId: rfq.id,
          status: { in: [BidStatus.SUBMITTED, BidStatus.ACCEPTED] },
        },
        data: { status: BidStatus.CANCELLED },
      });
    } else {
      const accepted = new Set(
        bids.filter((b) => b.status === BidStatus.ACCEPTED).map((b) => b.id),
      );
      if (
        !rows.length ||
        rows.length !== accepted.size ||
        rows.some((row) => !accepted.has(row.bidId)) ||
        rows.reduce((sum, row) => sum + row.quantity, 0) !== rfq.quantity
      )
        throw new ConflictException(
          'Phân bổ chưa khớp với các báo giá đã chọn và số lượng yêu cầu',
        );
      if (target === RfqStatus.DELIVERED) {
        if (rows.some((row) => row.status !== AllocationStatus.COMPLETED))
          throw new ConflictException(
            'Chưa thể xác nhận giao hàng khi còn xưởng chưa hoàn thành',
          );
        return;
      }
      await requireEligibleWorkshops(tx, [...accepted]);
      if (rows.some((row) => row.status !== AllocationStatus.ASSIGNED))
        throw new ConflictException(
          'Có phần việc không ở trạng thái đã phân bổ',
        );
    }
    const cancelling = target === RfqStatus.CANCELLED;
    const sources: AllocationStatus[] = cancelling
      ? [AllocationStatus.ASSIGNED, AllocationStatus.IN_PRODUCTION]
      : [AllocationStatus.ASSIGNED];
    const ids = rows
      .filter((row) => sources.includes(row.status))
      .map((row) => row.id);
    if (!ids.length) return;
    const { count } = await tx.orderAllocation.updateMany({
      where: { id: { in: ids }, status: { in: sources } },
      data: {
        status: cancelling
          ? AllocationStatus.CANCELLED
          : AllocationStatus.IN_PRODUCTION,
      },
    });
    if (count !== ids.length)
      throw new ConflictException('Không thể đồng bộ đầy đủ tiến độ các xưởng');
  }

  // ───────────── Artisan ─────────────

  /** Các yêu cầu báo giá mà xưởng của tôi được mời. */
  async listInvited(ownerId: string, query: ListRfqsQueryDto) {
    const workshop = await this.workshops.requireOwnWorkshop(ownerId);
    const where: Prisma.RfqWhereInput = {
      status: query.status,
      invitations: { some: { workshopId: workshop.id } },
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.rfq.findMany({
        where,
        include: {
          artwork: { select: { id: true, title: true, slug: true } },
          bids: {
            where: { workshopId: workshop.id },
            include: { allocation: true },
          },
        },
        orderBy: { sentAt: 'desc' },
        skip: query.skip,
        take: query.limit,
      }),
      this.prisma.rfq.count({ where }),
    ]);
    return paginate(items, total, query.page, query.limit);
  }

  // ───────────── Chung ─────────────

  /** Buyer chủ RFQ, admin, hoặc xưởng được mời mới xem được. */
  async findOne(user: AuthUser, id: string) {
    const rfq = await this.prisma.rfq.findUnique({
      where: { id },
      include: {
        artwork: {
          select: { id: true, title: true, slug: true, coverUrl: true },
        },
        invitations: {
          include: {
            workshop: { select: { id: true, name: true, slug: true } },
          },
        },
      },
    });
    if (!rfq) throw new NotFoundException('Không tìm thấy yêu cầu báo giá');

    if (user.role === UserRole.ADMIN || rfq.buyerId === user.id) return rfq;
    if (user.role === UserRole.ARTISAN) {
      const workshop = await this.workshops.requireOwnWorkshop(user.id);
      if (rfq.invitations.some((i) => i.workshopId === workshop.id)) {
        // Nghệ nhân không thấy danh sách xưởng khác được mời
        return { ...rfq, invitations: undefined };
      }
    }
    throw new ForbiddenException();
  }

  async requireOwnRfq(buyerId: string, id: string) {
    const rfq = await this.prisma.rfq.findFirst({
      where: { id, buyerId },
      omit: { referenceImagePublicId: false },
    });
    if (!rfq) throw new NotFoundException('Không tìm thấy yêu cầu báo giá');
    return rfq;
  }

  /**
   * Chuyển trạng thái có khoá lạc quan (optimistic lock):
   * chỉ cập nhật khi version và status trong DB vẫn đúng như client thấy.
   * Nếu ai đó đã đổi trước → 409, client tải lại rồi thử lại.
   * Dùng chung cho send / bids / allocations (truyền tx từ $transaction).
   */
  async transition(
    tx: Tx,
    id: string,
    expectedVersion: number,
    from: RfqStatus,
    to: RfqStatus,
  ) {
    assertTransition(from, to);
    const stampField = timestampFieldFor(to);
    const { count } = await tx.rfq.updateMany({
      where: { id, version: expectedVersion, status: from },
      data: {
        status: to,
        version: { increment: 1 },
        ...(stampField && { [stampField]: new Date() }),
      },
    });
    if (count === 0) {
      throw new ConflictException(
        'Yêu cầu báo giá vừa được cập nhật bởi người khác, vui lòng tải lại',
      );
    }
    return tx.rfq.findUniqueOrThrow({ where: { id } });
  }
}
