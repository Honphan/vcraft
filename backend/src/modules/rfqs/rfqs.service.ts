import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  NotImplementedException,
} from '@nestjs/common';
import { paginate } from '../../common/dto/paginated-response.js';
import type { AuthUser } from '../../common/types/auth-user.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { RfqStatus, UserRole } from '../../generated/prisma/enums.js';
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

  async update(buyerId: string, id: string, dto: UpdateRfqDto) {
    const rfq = await this.requireOwnRfq(buyerId, id);
    if (rfq.status !== RfqStatus.DRAFT) {
      throw new ConflictException('Chỉ sửa được yêu cầu ở trạng thái nháp');
    }
    return this.prisma.rfq.update({ where: { id }, data: dto });
  }

  /**
   * DRAFT → SENT: tạo rfq_invitations cho các xưởng phù hợp.
   * TODO:
   *  1. requireOwnRfq + assertTransition(DRAFT, SENT)
   *  2. Chọn xưởng: dto.workshopIds (phải APPROVED) hoặc tự gợi ý
   *     (cùng artworkId / theme, xưởng đang hoạt động)
   *  3. Trong $transaction: createMany invitations (skipDuplicates)
   *     + this.transition(tx, id, dto.version, DRAFT, SENT)
   */
  send(_buyerId: string, _id: string, _dto: SendRfqDto): Promise<unknown> {
    throw new NotImplementedException('Gửi yêu cầu báo giá: chưa cài đặt');
  }

  /** IN_PRODUCTION / DELIVERED / CANCELLED — chuyển trạng thái đơn thuần. */
  async changeStatus(user: AuthUser, id: string, dto: ChangeRfqStatusDto) {
    const rfq = await this.prisma.rfq.findUnique({ where: { id } });
    if (!rfq) throw new NotFoundException('Không tìm thấy yêu cầu báo giá');
    if (user.role !== UserRole.ADMIN && rfq.buyerId !== user.id) {
      throw new ForbiddenException();
    }
    // TODO: khi IN_PRODUCTION / DELIVERED cần cập nhật order_allocations tương ứng
    return this.prisma.$transaction((tx) =>
      this.transition(tx, id, dto.version, rfq.status, dto.status),
    );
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
          bids: { where: { workshopId: workshop.id } },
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
        artwork: { select: { id: true, title: true, slug: true, coverUrl: true } },
        invitations: {
          include: { workshop: { select: { id: true, name: true, slug: true } } },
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
    const rfq = await this.prisma.rfq.findFirst({ where: { id, buyerId } });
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
