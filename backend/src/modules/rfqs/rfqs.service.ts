import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { paginate } from '../../common/dto/paginated-response.js';
import { openWorkshop } from '../../common/utils/open-workshop.js';
import { searchIds } from '../../common/utils/search.js';
import type { AuthUser } from '../../common/types/auth-user.js';
import { Prisma } from '../../generated/prisma/client.js';
import {
  AllocationStatus,
  BidStatus,
  RfqStatus,
  UserRole,
} from '../../generated/prisma/enums.js';
import {
  bumpVersion,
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
  CreateRfqsDto,
  InviteWorkshopsDto,
  ListRfqsQueryDto,
  SendRfqDto,
  UpdateRfqDto,
} from './dto/rfqs.dto.js';
import { assertTransition, timestampFieldFor } from './rfq-state-machine.js';

type Tx = Prisma.TransactionClient;

/** Liên hệ của khách, chỉ trả cho BQL và xưởng đã được chọn báo giá. */
export const buyerContact = {
  id: true,
  fullName: true,
  email: true,
} satisfies Prisma.UserSelect;

export const isWon = (bid: { status: BidStatus }) =>
  bid.status === BidStatus.ACCEPTED;

const ineligibleWorkshop =
  'Có xưởng không tồn tại hoặc không đủ điều kiện nhận lời mời';

@Injectable()
export class RfqsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly workshops: WorkshopsService,
    private readonly images: ImageProcessingService,
  ) {}

  // ───────────── Buyer ─────────────

  async create(buyerId: string, dto: CreateRfqDto) {
    await this.requirePublicArtworks([dto.artworkId]);
    return this.prisma.rfq.create({ data: { ...dto, buyerId } });
  }

  async createMany(buyerId: string, { items }: CreateRfqsDto) {
    await this.requirePublicArtworks(items.map((item) => item.artworkId));
    return this.prisma.rfq.createManyAndReturn({
      data: items.map((item) => ({ ...item, buyerId })),
    });
  }

  /** Chỉ nhận tranh đang trưng bày, để không lộ bản nháp của xưởng qua ID. */
  private async requirePublicArtworks(ids: (string | null | undefined)[]) {
    const unique = [...new Set(ids.filter((id) => id != null))];
    if (!unique.length) return;
    const count = await this.prisma.artwork.count({
      where: {
        id: { in: unique },
        status: 'PUBLISHED',
        workshop: openWorkshop,
      },
    });
    if (count !== unique.length)
      throw new BadRequestException('Mẫu tranh không tồn tại hoặc đã ẩn');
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

  async update(
    buyerId: string,
    id: string,
    { version, ...fields }: UpdateRfqDto,
  ) {
    await this.requirePublicArtworks([fields.artworkId]);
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
      const recipients = await this.eligibleWorkshops(tx, filter);
      if (workshopIds && recipients.length !== workshopIds.length)
        throw new BadRequestException(ineligibleWorkshop);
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

  /** Giữ quyền nhận lời mời ổn định cho tới khi transaction kết thúc. */
  private eligibleWorkshops(tx: Tx, filter: Prisma.Sql) {
    return tx.$queryRaw<{ id: string }[]>(Prisma.sql`
      SELECT w.id FROM workshops w JOIN users u ON u.id = w.owner_id
      WHERE w.approval_status = 'APPROVED' AND u.status = 'ACTIVE'
        AND u.role = 'ARTISAN' AND ${filter}
      ORDER BY w.id FOR SHARE OF w, u
    `);
  }

  // ───────────── Ban quản lý ─────────────

  /** Mọi yêu cầu đã gửi. Bản nháp là của riêng khách nên không hiện. */
  async listForAdmin(query: ListRfqsQueryDto) {
    const where: Prisma.RfqWhereInput = {
      AND: [
        { status: { not: RfqStatus.DRAFT } },
        // Yêu cầu bị hủy khi còn là bản nháp cũng chưa từng được gửi.
        { sentAt: { not: null } },
      ],
      status: query.status,
      id: await searchIds(
        this.prisma,
        query.q,
        Prisma.sql`rfqs t JOIN users u ON u.id = t.buyer_id`,
        [Prisma.sql`t.title`, Prisma.sql`u.full_name`],
      ),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.rfq.findMany({
        where,
        include: {
          buyer: { select: { id: true, fullName: true } },
          _count: { select: { bids: true, invitations: true } },
        },
        orderBy: [{ sentAt: 'desc' }, { id: 'desc' }],
        skip: query.skip,
        take: query.limit,
      }),
      this.prisma.rfq.count({ where }),
    ]);
    return paginate(items, total, query.page, query.limit);
  }

  async invite(user: AuthUser, id: string, dto: InviteWorkshopsDto) {
    const workshopIds = [
      ...new Set(dto.workshopIds.map((value) => value.toLowerCase())),
    ];
    await this.prisma.$transaction(async (tx) => {
      const rfq = await lockRfq(tx, id);
      if (rfq.version !== dto.version)
        throw new ConflictException('Yêu cầu đã thay đổi, vui lòng tải lại');
      if (rfq.status !== RfqStatus.SENT && rfq.status !== RfqStatus.BIDDING)
        throw new ConflictException(
          'Chỉ mời thêm xưởng khi yêu cầu đang nhận báo giá',
        );
      const eligible = await this.eligibleWorkshops(
        tx,
        Prisma.sql`w.id = ANY(${workshopIds}::uuid[])`,
      );
      if (eligible.length !== workshopIds.length)
        throw new BadRequestException(ineligibleWorkshop);
      const { count } = await tx.rfqInvitation.createMany({
        data: workshopIds.map((workshopId) => ({ rfqId: id, workshopId })),
        skipDuplicates: true,
      });
      if (!count)
        throw new ConflictException('Các xưởng này đã được mời trước đó');
      await bumpVersion(tx, rfq);
    });
    return this.findOne(user, id);
  }

  /** Hủy khi xưởng đã bắt tay vào làm: chỉ BQL, và phải có lý do. */
  private assertCanStopProduction(user: AuthUser, reason?: string) {
    if (user.role !== UserRole.ADMIN)
      throw new ConflictException(
        'Yêu cầu đang sản xuất, hãy liên hệ Ban quản lý để hủy',
      );
    if (!reason)
      throw new BadRequestException(
        'Cần ghi lý do khi hủy yêu cầu đang sản xuất',
      );
  }

  changeStatus(user: AuthUser, id: string, dto: ChangeRfqStatusDto) {
    return this.prisma.$transaction(async (tx) => {
      const rfq = await lockRfq(tx, id);
      // BQL bắt đầu sản xuất hoặc hủy thay khách; chỉ khách xác nhận đã nhận hàng.
      if (
        user.role === UserRole.ADMIN
          ? dto.status === RfqStatus.DELIVERED
          : user.role !== UserRole.BUYER || rfq.buyerId !== user.id
      )
        throw new ForbiddenException();
      if (rfq.version !== dto.version)
        throw new ConflictException(
          'Tiến độ đã thay đổi, vui lòng tải lại yêu cầu',
        );
      assertTransition(rfq.status, dto.status);
      if (
        rfq.status === RfqStatus.IN_PRODUCTION &&
        dto.status === RfqStatus.CANCELLED
      )
        this.assertCanStopProduction(user, dto.reason);
      await this.syncAllocations(tx, rfq, dto.status);
      return this.transition(
        tx,
        id,
        dto.version,
        rfq.status,
        dto.status,
        dto.status === RfqStatus.CANCELLED
          ? { cancelReason: dto.reason }
          : undefined,
      );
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
      // Giữ nguyên phần việc xưởng đã làm xong để BQL đối chiếu công.
      const finished = rows
        .filter((row) => row.status === AllocationStatus.COMPLETED)
        .map((row) => row.bidId);
      await tx.bid.updateMany({
        where: {
          rfqId: rfq.id,
          id: { notIn: finished },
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
          buyer: { select: buyerContact },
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
    return paginate(
      items.map(({ buyer, ...rfq }) => ({
        ...rfq,
        buyer: rfq.bids.some(isWon) ? buyer : undefined,
      })),
      total,
      query.page,
      query.limit,
    );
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
        buyer: { select: buyerContact },
      },
    });
    if (!rfq) throw new NotFoundException('Không tìm thấy yêu cầu báo giá');

    if (user.role === UserRole.ADMIN || rfq.buyerId === user.id) return rfq;
    if (user.role === UserRole.ARTISAN) {
      const workshop = await this.workshops.requireOwnWorkshop(user.id);
      if (rfq.invitations.some((i) => i.workshopId === workshop.id)) {
        // Không cho thấy các xưởng khác; chỉ xưởng đã được chọn mới thấy liên hệ của khách
        const bid = await this.prisma.bid.findUnique({
          where: { rfqId_workshopId: { rfqId: id, workshopId: workshop.id } },
          select: { status: true },
        });
        return {
          ...rfq,
          invitations: undefined,
          buyer: bid && isWon(bid) ? rfq.buyer : undefined,
        };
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
    extra?: Pick<Prisma.RfqUpdateManyMutationInput, 'cancelReason'>,
  ) {
    assertTransition(from, to);
    const stampField = timestampFieldFor(to);
    const { count } = await tx.rfq.updateMany({
      where: { id, version: expectedVersion, status: from },
      data: {
        status: to,
        version: { increment: 1 },
        ...(stampField && { [stampField]: new Date() }),
        ...extra,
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
