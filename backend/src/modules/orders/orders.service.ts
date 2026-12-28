import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  Optional,
  ServiceUnavailableException,
  ValidationPipe,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { CartItemDto, PreviewCartDto } from './dto/preview-cart.dto.js';
import type {
  ConfirmRefundDto,
  ForwardRefundDto,
  RefundReasonDto,
  RequestRefundDto,
  SubmitWorkshopRefundDto,
} from './dto/refund.dto.js';
import type { AssignOrderItemBatchDto } from './dto/assign-item-batch.dto.js';
import { createHash, randomInt } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import QRCode from 'qrcode';
import { Prisma } from '../../generated/prisma/client.js';
import {
  ArtworkStatus,
  BatchStatus,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  RefundImageKind,
  RefundStatus,
  UserRole,
  UserStatus,
  WorkshopApproval,
} from '../../generated/prisma/enums.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { buildTraceQrDataUrl } from '../production-batches/qr.service.js';
import { ImageProcessingService } from '../../storage/image-processing.service.js';
import { REFUND_IMAGE_LIMIT } from '../../storage/upload.config.js';
import { CreateOrderDto } from './dto/create-order.dto.js';
import { CancelOrderDto } from './dto/cancel-order.dto.js';
import { ConfirmPaymentDto } from './dto/confirm-payment.dto.js';
import {
  overdueUnpaid,
  paymentConfirmationDeadline,
  PENDING_CONFIRMATION_WINDOW_MS,
  PAYMENT_WINDOW_MS,
} from './expiry-filter.js';
import { PaymentReceipts } from './payment-receipts.js';
import { vietQrPayload } from './viet-qr.js';
import { bankAccountOf } from '../workshops/banks.js';
import type { AuthUser } from '../../common/types/auth-user.js';
import { openWorkshop } from '../../common/utils/open-workshop.js';
import { paginate } from '../../common/dto/paginated-response.js';
import type {
  ListOrdersQueryDto,
  ListRefundOrdersQueryDto,
} from './dto/list-orders-query.dto.js';

const transitions = {
  confirm: ['PENDING', 'CONFIRMED'],
  process: ['CONFIRMED', 'PROCESSING'],
  ship: ['PROCESSING', 'SHIPPING'],
  deliver: ['SHIPPING', 'DELIVERED'],
} as const;

const referenceUsed = 'Mã giao dịch này đã dùng để xác nhận một đơn khác';

function stateConflict() {
  return new ConflictException({
    statusCode: 409,
    code: 'ORDER_STATE_CONFLICT',
    message: 'Trạng thái đơn hoặc thanh toán không phù hợp, vui lòng tải lại',
  });
}

// Bỏ 0, 1, I, L, O vì dễ đọc nhầm khi khách gõ lại nội dung chuyển khoản.
const codeAlphabet = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

/** "VC261227K7M2QX": ngắn và không có dấu gạch, vì nhiều ngân hàng bỏ ký tự này. */
function generateOrderCode(now: Date) {
  // Ngày theo giờ Việt Nam, giống ngày khách thấy trên đơn.
  const ymd = new Date(now.getTime() + 7 * 60 * 60 * 1000)
    .toISOString()
    .slice(2, 10)
    .replaceAll('-', '');
  const suffix = Array.from(
    { length: 6 },
    () => codeAlphabet[randomInt(codeAlphabet.length)],
  ).join('');
  return `VC${ymd}${suffix}`;
}

const cancellable: Record<UserRole, OrderStatus[]> = {
  BUYER: ['PENDING'],
  ARTISAN: ['PENDING', 'CONFIRMED'],
  ADMIN: ['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPING'],
};

const orderInclude = {
  refunds: {
    orderBy: [
      { resolvedAt: { sort: 'desc', nulls: 'first' } },
      { requestedAt: 'desc' },
    ],
    take: 1,
    include: {
      images: {
        where: { returnId: null },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        select: { id: true, kind: true, sortOrder: true },
      },
    },
  },
  workshop: {
    select: {
      name: true,
      slug: true,
      contactPhone: true,
      bankBin: true,
      bankAccountNumber: true,
      bankAccountHolder: true,
    },
  },
  items: {
    orderBy: { artworkId: 'asc' },
    include: {
      artwork: { select: { title: true, slug: true } },
      batch: {
        select: {
          id: true,
          batchCode: true,
          status: true,
          completedAt: true,
          publicVisible: true,
        },
      },
    },
  },
} satisfies Prisma.OrderInclude;
type OrderWithItems = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;
type CheckoutInput = Pick<
  CreateOrderDto,
  | 'items'
  | 'receiverName'
  | 'receiverPhone'
  | 'deliveryAddress'
  | 'note'
  | 'paymentMethod'
>;

const standardShippingFee = new Prisma.Decimal('30000.00');
const freeShippingFrom = new Prisma.Decimal('1000000.00');
/** Phí vận chuyển của một đơn (một xưởng), tính trên tiền tranh. */
export const shippingFeeFor = (subtotal: Prisma.Decimal) =>
  subtotal.greaterThanOrEqualTo(freeShippingFrom)
    ? new Prisma.Decimal(0)
    : standardShippingFee;
const maxMoney = new Prisma.Decimal('999999999999.99');
const maxAttempts = 3;

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);
  private readonly validation = new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
  });

  constructor(
    private readonly prisma: PrismaService,
    private readonly receipts: PaymentReceipts = new PaymentReceipts(),
    @Optional() private readonly images?: ImageProcessingService,
    @Optional() private readonly config?: ConfigService,
  ) {}

  async list(user: AuthUser, { page, limit, status }: ListOrdersQueryDto) {
    // Danh sách, quyền sở hữu xưởng và tổng số đơn cùng một ảnh chụp dữ liệu.
    return this.prisma.$transaction(
      async (tx) => {
        const where: Prisma.OrderWhereInput = { status };
        if (user.role === UserRole.BUYER) {
          where.buyerId = user.id;
        } else if (user.role === UserRole.ARTISAN) {
          const workshop = await tx.workshop.findUnique({
            where: { ownerId: user.id },
            select: { id: true },
          });
          if (!workshop)
            throw new NotFoundException('Bạn chưa tạo hồ sơ xưởng');
          where.workshopId = workshop.id;
        } else if (user.role !== UserRole.ADMIN) {
          throw new ForbiddenException();
        }

        const total = await tx.order.count({ where });
        const skip = (page - 1) * limit;
        const orders =
          skip >= total
            ? []
            : await tx.order.findMany({
                where,
                include: orderInclude,
                orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
                skip,
                take: limit,
              });
        return paginate(
          orders.map((order) => this.toResponse(order, user.role)),
          total,
          page,
          limit,
        );
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
  }

  async detail(user: AuthUser, id: string) {
    const where: Prisma.OrderWhereInput = { id };
    if (user.role === UserRole.BUYER) where.buyerId = user.id;
    else if (user.role === UserRole.ARTISAN)
      where.workshop = { ownerId: user.id };
    else if (user.role !== UserRole.ADMIN) throw new ForbiddenException();

    const order = await this.prisma.order.findFirst({
      where,
      include: orderInclude,
    });
    if (!order) throw new NotFoundException('Không tìm thấy đơn hàng');
    const result = await this.toResponseWithQr(order, user.role);
    if (user.role !== UserRole.ADMIN) return result;
    const refundHistory = await this.prisma.refundReturn.findMany({
      where: { refund: { orderId: id } },
      orderBy: { returnedAt: 'desc' },
      include: {
        images: { select: { id: true }, orderBy: { sortOrder: 'asc' } },
      },
    });
    return {
      ...result,
      refundHistory: refundHistory.map(({ images, ...entry }) => ({
        ...entry,
        images: images.map((image) => ({
          id: image.id,
          url:
            '/api/orders/' +
            id +
            '/refunds/' +
            entry.refundId +
            '/images/' +
            image.id,
        })),
      })),
    };
  }

  /** Dùng khi vừa đặt xong và ở trang chi tiết. Danh sách không cần tạo ảnh QR cho từng đơn. */
  private async toResponseWithQr(
    order: OrderWithItems,
    viewerRole: UserRole = UserRole.BUYER,
  ) {
    const response = this.toResponse(order, viewerRole);
    if (response.bankTransfer)
      response.bankTransfer.qr = await this.transferQr(response.bankTransfer);
    const frontendUrl =
      this.config?.get<string>('frontendUrl') ??
      process.env.FRONTEND_URL ??
      'http://localhost:5173';
    for (const item of response.items) {
      if (item.batch?.publicVisible) {
        item.batch.qr = await buildTraceQrDataUrl(
          frontendUrl,
          item.batch.batchCode,
        );
      }
    }
    if (response.refund?.transferContent && response.refund.bank)
      response.refund.transferQr = await this.transferQr({
        bank: response.refund.bank,
        amount: response.totalAmount,
        content: response.refund.transferContent,
      });
    return response;
  }

  /**
   * Xưởng gắn hoặc đổi lô sản xuất cụ thể cho một tranh trong đơn trước khi giao hàng.
   * Sau khi đơn đã chuyển sang SHIPPING / DELIVERED / CANCELLED thì khoá để giữ minh bạch truy xuất.
   */
  async assignItemBatch(
    ownerId: string,
    orderId: string,
    itemId: string,
    dto: AssignOrderItemBatchDto,
  ) {
    const editableStatuses: OrderStatus[] = [
      OrderStatus.PENDING,
      OrderStatus.CONFIRMED,
      OrderStatus.PROCESSING,
    ];
    const updated = await this.mutateOrder(async (tx) => {
      const order = await this.lockOwned(tx, ownerId, orderId);
      if (
        !editableStatuses.includes(order.status) ||
        (order.refunds?.[0] && !order.refunds[0].resolvedAt) ||
        order.paymentStatus === PaymentStatus.REFUNDED
      )
        throw stateConflict();

      const item = order.items.find(
        (entry) => entry.id === itemId.toLowerCase(),
      );
      if (!item)
        throw new NotFoundException('Không tìm thấy sản phẩm trong đơn hàng');

      if (dto.batchId !== null) {
        // Mọi xưởng phải giữ khóa lô trước khi tính lại số lượng đã phân bổ.
        await tx.$queryRaw`SELECT id FROM production_batches WHERE id=${dto.batchId}::uuid AND artwork_id=${item.artworkId}::uuid FOR UPDATE`;
        const batch = await tx.productionBatch.findFirst({
          where: {
            id: dto.batchId,
            artworkId: item.artworkId,
            artwork: { workshopId: order.workshopId },
          },
          select: { id: true, status: true, quantity: true },
        });
        if (!batch)
          throw new BadRequestException(
            'Lô sản xuất không tồn tại hoặc không thuộc tác phẩm này của xưởng',
          );
        if (batch.status !== BatchStatus.COMPLETED)
          throw new ConflictException('Chỉ được gắn lô đã hoàn thành');
        const assigned = await tx.orderItem.aggregate({
          where: {
            batchId: batch.id,
            id: { not: item.id },
            order: { status: { not: OrderStatus.CANCELLED } },
          },
          _sum: { quantity: true },
        });
        if ((assigned._sum.quantity ?? 0) + item.quantity > batch.quantity)
          throw new ConflictException('Lô không còn đủ số lượng cho đơn hàng');
      }

      await tx.orderItem.update({
        where: { id: item.id },
        data: { batchId: dto.batchId },
      });
      return tx.order.findUniqueOrThrow({
        where: { id: orderId },
        include: orderInclude,
      });
    });
    return this.toResponseWithQr(updated, UserRole.ARTISAN);
  }

  private async lockOwned(
    tx: Prisma.TransactionClient,
    ownerId: string,
    id: string,
  ) {
    const locked = await tx.$queryRaw<{ id: string }[]>`
      SELECT o.id FROM orders o JOIN workshops w ON w.id=o.workshop_id
      WHERE o.id=${id}::uuid AND w.owner_id=${ownerId}::uuid
      FOR UPDATE OF o`;
    if (!locked.length) throw new NotFoundException('Không tìm thấy đơn hàng');
    return tx.order.findUniqueOrThrow({ where: { id }, include: orderInclude });
  }

  async advance(ownerId: string, id: string, action: keyof typeof transitions) {
    const [from, to] = transitions[action];
    return this.mutateOrder(async (tx) => {
      const order = await this.lockOwned(tx, ownerId, id);
      const now = new Date();
      if (
        order.status !== from ||
        (order.refunds?.[0] && !order.refunds[0].resolvedAt) ||
        order.paymentStatus === PaymentStatus.REFUNDED
      )
        throw stateConflict();
      if (action === 'ship') {
        const missing = order.items.filter((item) => !item.batchId);
        if (
          missing.length &&
          (await tx.productionBatch.findFirst({
            where: { artworkId: { in: missing.map((item) => item.artworkId) } },
            select: { id: true },
          }))
        )
          throw new ConflictException(
            'Cần chọn lô đã hoàn thành cho từng tranh có quản lý lô trước khi giao',
          );
        if (
          order.items.some(
            (item) => item.batch && item.batch.status !== BatchStatus.COMPLETED,
          )
        )
          throw new ConflictException('Lô sản xuất chưa hoàn thành');
      }
      if (
        action === 'confirm' &&
        order.paymentStatus === PaymentStatus.UNPAID &&
        order.expiresAt &&
        order.expiresAt <= now
      )
        throw stateConflict();
      if (
        action === 'process' &&
        order.paymentMethod === PaymentMethod.BANK_TRANSFER &&
        order.paymentStatus !== PaymentStatus.PAID
      )
        throw stateConflict();
      // Khách thấy tài khoản ngay khi đặt, nên xác nhận đơn cũng là xác nhận đã nhận tiền.
      if (
        action === 'confirm' &&
        order.paymentMethod === PaymentMethod.BANK_TRANSFER
      )
        throw new ConflictException(
          'Đơn chuyển khoản được xác nhận khi xưởng ghi nhận đã nhận tiền',
        );
      const updated = await tx.order.updateMany({
        where: { id, status: from, paymentStatus: order.paymentStatus },
        data: {
          status: to,
          ...(action === 'confirm' && { confirmedAt: now }),
        },
      });
      if (updated.count !== 1) throw stateConflict();
      return this.toResponse(
        await tx.order.findUniqueOrThrow({
          where: { id },
          include: orderInclude,
        }),
        UserRole.ARTISAN,
      );
    });
  }

  async confirmPayment(ownerId: string, id: string, dto: ConfirmPaymentDto) {
    const result = await this.mutateOrder(async (tx) => {
      const order = await this.lockOwned(tx, ownerId, id);
      const bank = order.paymentMethod === PaymentMethod.BANK_TRANSFER;
      const reference = dto.reference?.trim() || null;
      if (dto.receivedAmount !== order.totalAmount.toFixed(2))
        throw new BadRequestException(
          'Số tiền thực nhận phải bằng tổng tiền đơn hàng gồm phí giao hàng',
        );
      if (bank && !reference)
        throw new BadRequestException('Cần mã giao dịch chuyển khoản');
      if (order.status === 'CANCELLED' || order.paymentStatus === 'REFUNDED')
        throw stateConflict();
      if (order.paymentStatus === 'PAID') {
        if (
          bank &&
          order.paymentReference &&
          order.paymentReference !== reference
        )
          throw new ConflictException('Đơn đã ghi nhận mã giao dịch khác');
        return { order, fresh: false };
      }
      const payable: OrderStatus[] = bank
        ? ['PENDING', 'CONFIRMED']
        : ['DELIVERED'];
      if (!payable.includes(order.status)) throw stateConflict();
      const paidAt = new Date();
      if (
        bank &&
        order.expiresAt &&
        paymentConfirmationDeadline(order.expiresAt) <= paidAt
      )
        throw new ConflictException(
          'Đã quá thời hạn xác nhận giao dịch chuyển khoản',
        );
      if (
        bank &&
        (await tx.order.findFirst({
          where: { paymentReference: reference },
          select: { id: true },
        }))
      )
        throw new ConflictException(referenceUsed);
      await this.receipts.prepare({
        orderId: order.id,
        actorId: ownerId,
        amount: dto.receivedAmount,
        reference,
        method: order.paymentMethod,
        paidAt,
      });
      const updated = await tx.order
        .updateMany({
          where: {
            id,
            status: order.status,
            paymentStatus: PaymentStatus.UNPAID,
          },
          data: {
            ...(order.status === OrderStatus.PENDING && {
              status: OrderStatus.CONFIRMED,
              confirmedAt: paidAt,
            }),
            paymentStatus: PaymentStatus.PAID,
            paidAt,
            paymentReference: bank ? reference : null,
          },
        })
        .catch((error: unknown) => {
          // Hai đơn cùng ghi một mã đồng thời: unique index chặn đơn đến sau.
          if (
            error instanceof Prisma.PrismaClientKnownRequestError &&
            error.code === 'P2002'
          )
            throw new ConflictException(referenceUsed);
          throw error;
        });
      if (updated.count !== 1) throw stateConflict();
      return {
        order: await tx.order.findUniqueOrThrow({
          where: { id },
          include: orderInclude,
        }),
        fresh: true,
      };
    });
    if (result.fresh && result.order.paidAt)
      await this.receipts.finalize(result.order.id, result.order.paidAt);
    return this.toResponse(result.order, UserRole.ARTISAN);
  }

  async preview({ items }: PreviewCartDto) {
    const rows = await this.prisma.artwork.findMany({
      where: {
        id: {
          in: items
            .map((i) => i.artworkId)
            .filter((id) => !id.startsWith('art-')),
        },
        status: ArtworkStatus.PUBLISHED,
        workshop: openWorkshop,
      },
      select: {
        id: true,
        workshopId: true,
        displayPrice: true,
        saleEnabled: true,
        stockQuantity: true,
        workshop: {
          select: {
            name: true,
            bankBin: true,
            bankAccountNumber: true,
            bankAccountHolder: true,
          },
        },
      },
    });
    const byId = new Map(rows.map((row) => [row.id, row]));
    const groups = new Map<string, CartItemDto[]>();
    const rfqItems: CartItemDto[] = [];
    const unavailable: CartItemDto[] = [];
    for (const item of items) {
      const artwork = byId.get(item.artworkId);
      if (item.artworkId.startsWith('art-')) rfqItems.push(item);
      else if (!artwork) unavailable.push(item);
      else if (!artwork.saleEnabled || !artwork.displayPrice?.greaterThan(0))
        rfqItems.push(item);
      else if (artwork.stockQuantity < item.quantity) unavailable.push(item);
      else {
        const group = groups.get(artwork.workshopId) ?? [];
        group.push(item);
        groups.set(artwork.workshopId, group);
      }
    }
    const checkoutGroups: {
      workshopId: string;
      workshopName: string;
      /** Xưởng đã khai tài khoản nhận tiền nên khách chọn được chuyển khoản */
      acceptsBankTransfer: boolean;
      items: CartItemDto[];
      subtotal: string;
      shippingFee: string;
      totalAmount: string;
    }[] = [];
    for (const [workshopId, group] of groups) {
      for (let i = 0; i < group.length; i += 20) {
        const part = group.slice(i, i + 20);
        const subtotal = part.reduce(
          (sum, item) =>
            sum.add(byId.get(item.artworkId)!.displayPrice!.mul(item.quantity)),
          new Prisma.Decimal(0),
        );
        const shippingFee = shippingFeeFor(subtotal);
        const { workshop } = byId.get(part[0].artworkId)!;
        checkoutGroups.push({
          workshopId,
          workshopName: workshop.name,
          acceptsBankTransfer: bankAccountOf(workshop) !== null,
          items: part,
          subtotal: subtotal.toFixed(2),
          shippingFee: shippingFee.toFixed(2),
          totalAmount: subtotal.add(shippingFee).toFixed(2),
        });
      }
    }
    return { checkoutGroups, rfqItems, unavailable };
  }

  async create(
    buyerId: string,
    dto: CreateOrderDto,
    idempotencyKey: string | undefined,
  ) {
    if (
      typeof idempotencyKey !== 'string' ||
      idempotencyKey.length < 1 ||
      idempotencyKey.length > 128 ||
      /[^A-Za-z0-9._:-]/.test(idempotencyKey)
    ) {
      throw new BadRequestException(
        'Idempotency-Key bắt buộc, dài 1–128 ký tự và không chứa khoảng trắng',
      );
    }
    const validated = (await this.validation.transform(dto, {
      type: 'body',
      metatype: CreateOrderDto,
    })) as CreateOrderDto;
    // Thứ tự field và item cố định, chỉ lấy dữ liệu khách được quyền cung cấp.
    const input: CheckoutInput = {
      items: validated.items
        .map(({ artworkId, quantity }) => ({ artworkId, quantity }))
        .sort((a, b) =>
          a.artworkId < b.artworkId ? -1 : a.artworkId > b.artworkId ? 1 : 0,
        ),
      receiverName: validated.receiverName,
      receiverPhone: validated.receiverPhone,
      deliveryAddress: validated.deliveryAddress,
      note: validated.note ?? null,
      paymentMethod: validated.paymentMethod,
    };
    const fingerprint = createHash('sha256')
      .update(JSON.stringify(input))
      .digest('hex');

    try {
      // Replay phải đi trước điều kiện bán hiện tại: giữ snapshot của đơn đã tạo.
      const existing = await this.findExisting(buyerId, idempotencyKey);
      if (existing) return await this.replay(existing, fingerprint);

      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
          const order = await this.prisma.$transaction(
            (tx) =>
              this.createInTransaction(
                tx,
                buyerId,
                input,
                idempotencyKey,
                fingerprint,
              ),
            {
              isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
              maxWait: 5000,
              timeout: 10000,
            },
          );
          return { order: await this.toResponseWithQr(order), created: true };
        } catch (error) {
          if (error instanceof HttpException) throw error;
          const unique = this.uniqueTarget(error);
          if (unique === 'idempotency') {
            // PostgreSQL đã rollback transaction thua; không đọc bằng tx đã abort.
            const winner = await this.findExisting(buyerId, idempotencyKey);
            if (winner) return await this.replay(winner, fingerprint);
          } else if (unique !== 'orderCode' && !this.isRetryable(error)) {
            throw error;
          }
          if (attempt === maxAttempts) {
            throw new ServiceUnavailableException(
              'Hệ thống đang bận, vui lòng gửi lại với cùng Idempotency-Key',
            );
          }
          this.logger.warn(
            `Retry checkout transaction, attempt ${attempt + 1}/${maxAttempts}`,
          );
          await delay(50 * 2 ** (attempt - 1) + Math.floor(Math.random() * 25));
        }
      }
      throw new ServiceUnavailableException('Không thể hoàn tất checkout');
    } catch (error) {
      if (error instanceof HttpException) throw error;
      // Chỉ trả thông báo chung, không ghi chi tiết lỗi DB vào log.
      this.logger.error('Checkout database operation failed');
      throw new InternalServerErrorException(
        'Không thể tạo đơn hàng, vui lòng thử lại với cùng Idempotency-Key',
      );
    }
  }

  async cancel(user: AuthUser, id: string, dto: CancelOrderDto) {
    if (!cancellable[user.role]?.includes(dto.expectedStatus)) {
      throw new BadRequestException(
        'Trạng thái yêu cầu hủy không hợp lệ với vai trò này',
      );
    }
    const reason = dto.reason?.trim() || null;
    if (user.role === UserRole.ADMIN && !reason) {
      throw new BadRequestException('Quản trị viên phải ghi lý do hủy');
    }
    const order = await this.cancelAndRestore(
      id,
      user,
      dto.expectedStatus,
      reason,
    );
    if (!order) throw new NotFoundException('Không tìm thấy đơn hàng');
    return this.toResponse(order, user.role);
  }

  // Chỉ worker nội bộ được gọi nhánh hết hạn, không lấy actor từ request body.
  async expireOverdue(id: string) {
    return Boolean(
      await this.cancelAndRestore(
        id,
        null,
        null,
        'Hết hạn chờ xác nhận hoặc thanh toán',
      ),
    );
  }

  private async cancelAndRestore(
    id: string,
    actor: AuthUser | null,
    expectedStatus: OrderStatus | null,
    cancelReason: string | null,
  ): Promise<OrderWithItems | null> {
    const scope: Prisma.OrderWhereInput = { id };
    if (actor?.role === UserRole.BUYER) scope.buyerId = actor.id;
    if (actor?.role === UserRole.ARTISAN)
      scope.workshop = { ownerId: actor.id };

    return this.mutateOrder(async (tx) => {
      const now = new Date();
      // UPDATE khóa hàng và kiểm tra lại điều kiện sau khi chờ transaction khác.
      const changed = await tx.order.updateMany({
        where: {
          ...scope,
          ...(expectedStatus === null
            ? overdueUnpaid(now)
            : { status: expectedStatus, paymentStatus: PaymentStatus.UNPAID }),
        },
        data: {
          status: OrderStatus.CANCELLED,
          cancelledAt: now,
          cancelReason,
        },
      });
      if (!changed.count && actor === null) return null;
      const order = await tx.order.findFirst({
        where: scope,
        include: orderInclude,
      });
      if (!order) throw new NotFoundException('Không tìm thấy đơn hàng');
      if (!changed.count) {
        if (order.status === OrderStatus.CANCELLED) return order;
        throw stateConflict();
      }

      await this.restoreStock(tx, order);
      return order;
    });
  }

  private async restoreStock(
    tx: Prisma.TransactionClient,
    order: OrderWithItems,
  ) {
    // orderInclude sắp theo artworkId, cùng thứ tự khóa với checkout.
    for (const item of order.items) {
      const restored = await tx.artwork.updateMany({
        where: {
          id: item.artworkId,
          workshopId: order.workshopId,
          stockQuantity: { lte: 2147483647 - item.quantity },
        },
        data: { stockQuantity: { increment: item.quantity } },
      });
      if (restored.count !== 1)
        throw new ConflictException('Không thể hoàn kho cho tác phẩm');
    }
  }

  async pendingRefunds({
    page,
    limit,
    status,
    refundStatus,
  }: ListRefundOrdersQueryDto) {
    const isResolvedFilter =
      refundStatus === RefundStatus.REFUNDED ||
      refundStatus === RefundStatus.REJECTED;
    const where: Prisma.OrderWhereInput = {
      status,
      ...(isResolvedFilter
        ? { refunds: { some: { status: refundStatus } } }
        : {
            paymentStatus: 'PAID',
            refunds: {
              some: {
                resolvedAt: null,
                ...(refundStatus && { status: refundStatus }),
              },
            },
          }),
    };
    const [total, orders] = await this.prisma.$transaction(
      [
        this.prisma.order.count({ where }),
        this.prisma.order.findMany({
          where,
          include: orderInclude,
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
          skip: (page - 1) * limit,
          take: limit,
        }),
      ],
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
    return paginate(
      orders.map((order) => this.toResponse(order, UserRole.ADMIN)),
      total,
      page,
      limit,
    );
  }

  async workshopRefunds(
    ownerId: string,
    { page, limit, status, refundStatus }: ListRefundOrdersQueryDto,
  ) {
    return this.prisma.$transaction(
      async (tx) => {
        const workshop = await tx.workshop.findUnique({
          where: { ownerId },
          select: { id: true },
        });
        if (!workshop) throw new NotFoundException('Bạn chưa tạo hồ sơ xưởng');
        if (refundStatus === RefundStatus.PENDING_ADMIN)
          return paginate([], 0, page, limit);

        const isResolvedFilter =
          refundStatus === RefundStatus.REFUNDED ||
          refundStatus === RefundStatus.REJECTED;
        const where: Prisma.OrderWhereInput = {
          workshopId: workshop.id,
          status,
          ...(isResolvedFilter
            ? {
                refunds: {
                  some: {
                    forwardedAt: { not: null },
                    status: refundStatus,
                  },
                },
              }
            : {
                paymentStatus: 'PAID',
                refunds: {
                  some: {
                    resolvedAt: null,
                    status: refundStatus ?? {
                      in: [
                        RefundStatus.AWAITING_WORKSHOP,
                        RefundStatus.WORKSHOP_SUBMITTED,
                      ],
                    },
                  },
                },
              }),
        };

        const total = await tx.order.count({ where });
        const skip = (page - 1) * limit;
        const orders =
          skip >= total
            ? []
            : await tx.order.findMany({
                where,
                include: orderInclude,
                orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
                skip,
                take: limit,
              });
        return paginate(
          orders.map((order) => this.toResponse(order, UserRole.ARTISAN)),
          total,
          page,
          limit,
        );
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
  }

  private async validateRefundFiles(files: Express.Multer.File[]) {
    if (!files.length) return [];
    if (files.length > REFUND_IMAGE_LIMIT)
      throw new BadRequestException(`Tối đa ${REFUND_IMAGE_LIMIT} ảnh mỗi lần`);
    if (!this.images)
      throw new ServiceUnavailableException('Chưa cấu hình kho ảnh riêng tư');
    return Promise.all(
      files.map((file) => this.images!.validateRefundImage(file)),
    );
  }

  private async storeRefundBuffers(
    buffers: Buffer[],
    orderId: string,
    folder: 'evidence' | 'proof',
  ) {
    if (!buffers.length) return [];
    if (!this.images)
      throw new ServiceUnavailableException('Chưa cấu hình kho ảnh riêng tư');
    const keys: string[] = [];
    try {
      for (const buffer of buffers) {
        const stored = await this.images.storePrivate(
          buffer,
          `refunds/${orderId}/${folder}`,
        );
        keys.push(stored.publicId ?? stored.key);
      }
      return keys;
    } catch (error) {
      await this.cleanupPrivateKeys(keys);
      throw error;
    }
  }

  private async cleanupPrivateKeys(keys: string[]) {
    if (!keys.length || !this.images) return;
    await Promise.allSettled(
      keys.map((key) => this.images!.removeReference(key)),
    );
  }

  // Cùng khóa với advance và confirmPayment. Đọc lại yêu cầu sau khi có khóa.
  private async lockPaidOrder(
    tx: Prisma.TransactionClient,
    id: string,
    buyerId?: string,
  ) {
    const scope = buyerId
      ? Prisma.sql`AND buyer_id = ${buyerId}::uuid`
      : Prisma.empty;
    const rows = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM orders WHERE id = ${id}::uuid ${scope} FOR UPDATE`;
    if (!rows.length) throw new NotFoundException('Không tìm thấy đơn hàng');
    const order = await tx.order.findUniqueOrThrow({
      where: { id },
      include: orderInclude,
    });
    if (order.paymentStatus !== 'PAID' || order.status === 'CANCELLED')
      throw stateConflict();
    return order;
  }

  async requestRefund(
    user: AuthUser,
    id: string,
    dto: RequestRefundDto,
    files: Express.Multer.File[] = [],
  ) {
    if (user.role !== UserRole.BUYER && user.role !== UserRole.ADMIN)
      throw new ForbiddenException();

    // Kiểm tra quyền và trạng thái đơn trước để tránh lộ thông tin hay ghi file rác khi 404/409.
    const preview = await this.prisma.order.findFirst({
      where: { id, ...(user.role === UserRole.BUYER && { buyerId: user.id }) },
      include: orderInclude,
    });
    if (!preview) throw new NotFoundException('Không tìm thấy đơn hàng');
    if (
      preview.paymentStatus !== PaymentStatus.PAID ||
      preview.status === OrderStatus.CANCELLED ||
      (preview.refunds[0] && !preview.refunds[0].resolvedAt)
    )
      throw stateConflict();

    if (user.role === UserRole.BUYER && files.length < 1)
      throw new BadRequestException(
        'Vui lòng tải lên ít nhất 1 ảnh minh chứng',
      );
    const buffers = await this.validateRefundFiles(files);

    const storedKeys = await this.storeRefundBuffers(buffers, id, 'evidence');
    try {
      const updated = await this.mutateOrder(async (tx) => {
        const order = await this.lockPaidOrder(
          tx,
          id,
          user.role === UserRole.BUYER ? user.id : undefined,
        );
        if (order.refunds[0] && !order.refunds[0].resolvedAt)
          throw stateConflict();
        const refund = await tx.orderRefund.create({
          data: {
            orderId: id,
            status: RefundStatus.PENDING_ADMIN,
            requestedBy: user.id,
            reason: dto.reason,
            bankBin: dto.bankBin,
            bankAccountNumber: dto.bankAccountNumber,
            bankAccountHolder: dto.bankAccountHolder,
            ...(storedKeys.length > 0 && {
              images: {
                create: storedKeys.map((storageKey, sortOrder) => ({
                  kind: RefundImageKind.BUYER_EVIDENCE,
                  storageKey,
                  sortOrder,
                })),
              },
            }),
          },
          include: {
            images: {
              orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
              select: { id: true, kind: true, sortOrder: true },
            },
          },
        });
        return { ...order, refunds: [refund] };
      });
      return this.toResponseWithQr(updated, user.role);
    } catch (error) {
      await this.cleanupPrivateKeys(storedKeys);
      throw error;
    }
  }

  /** Ban quản lý chấp nhận yêu cầu hoàn tiền và chuyển sang xưởng thực hiện. */
  async forwardRefund(
    adminId: string,
    id: string,
    refundId: string,
    dto: ForwardRefundDto,
  ) {
    const updated = await this.mutateOrder(async (tx) => {
      const order = await this.lockPaidOrder(tx, id);
      const current = order.refunds[0];
      if (
        !current ||
        current.id !== refundId.toLowerCase() ||
        current.status !== RefundStatus.PENDING_ADMIN
      )
        throw stateConflict();
      if (!bankAccountOf(current))
        throw new ConflictException(
          'Thiếu tài khoản nhận tiền. Hãy từ chối và yêu cầu khách gửi lại thông tin.',
        );
      await tx.orderRefund.update({
        where: { id: current.id },
        data: {
          status: RefundStatus.AWAITING_WORKSHOP,
          forwardedBy: adminId,
          forwardedAt: new Date(),
          adminNote: dto.note ?? null,
        },
      });
      return tx.order.findUniqueOrThrow({
        where: { id },
        include: orderInclude,
      });
    });
    return this.toResponseWithQr(updated, UserRole.ADMIN);
  }

  /** Xưởng hoàn tiền xong và gửi thông tin giao dịch (+ ảnh biên lai) lên lại BQL duyệt. */
  async submitWorkshopRefund(
    ownerId: string,
    id: string,
    refundId: string,
    dto: SubmitWorkshopRefundDto,
    files: Express.Multer.File[] = [],
  ) {
    // Kiểm tra sơ bộ trước khi ghi ảnh.
    const preview = await this.prisma.order.findFirst({
      where: { id, workshop: { ownerId } },
      include: orderInclude,
    });
    if (!preview) throw new NotFoundException('Không tìm thấy đơn hàng');
    const previewRefund = preview.refunds[0];
    if (
      preview.paymentStatus !== PaymentStatus.PAID ||
      preview.status === OrderStatus.CANCELLED ||
      !previewRefund ||
      previewRefund.id !== refundId.toLowerCase() ||
      previewRefund.status !== RefundStatus.AWAITING_WORKSHOP
    )
      throw stateConflict();
    if (
      (preview.status === OrderStatus.SHIPPING ||
        preview.status === OrderStatus.DELIVERED) &&
      dto.goodsReturned !== true
    )
      throw new BadRequestException(
        'Cần xác nhận xưởng đã nhận lại tranh trước khi gửi thông tin hoàn tiền',
      );

    if (!files.length)
      throw new BadRequestException(
        'Cần ít nhất một ảnh biên lai chuyển khoản',
      );
    const buffers = await this.validateRefundFiles(files);
    const storedKeys = await this.storeRefundBuffers(buffers, id, 'proof');
    try {
      const updated = await this.mutateOrder(async (tx) => {
        const order = await this.lockOwned(tx, ownerId, id);
        const current = order.refunds[0];
        if (
          order.paymentStatus !== PaymentStatus.PAID ||
          order.status === OrderStatus.CANCELLED ||
          !current ||
          current.id !== refundId.toLowerCase() ||
          current.status !== RefundStatus.AWAITING_WORKSHOP
        )
          throw stateConflict();
        if (
          (order.status === OrderStatus.SHIPPING ||
            order.status === OrderStatus.DELIVERED) &&
          dto.goodsReturned !== true
        )
          throw new BadRequestException(
            'Cần xác nhận xưởng đã nhận lại tranh trước khi gửi thông tin hoàn tiền',
          );
        try {
          await tx.orderRefund.update({
            where: { id: current.id },
            data: {
              status: RefundStatus.WORKSHOP_SUBMITTED,
              workshopSubmittedBy: ownerId,
              workshopSubmittedAt: new Date(),
              reference: dto.reference,
              workshopNote: dto.note ?? null,
              goodsReturned: dto.goodsReturned === true,
              ...(storedKeys.length > 0 && {
                images: {
                  create: storedKeys.map((storageKey, sortOrder) => ({
                    kind: RefundImageKind.WORKSHOP_PROOF,
                    storageKey,
                    sortOrder,
                  })),
                },
              }),
            },
          });
        } catch (error) {
          if (
            error instanceof Prisma.PrismaClientKnownRequestError &&
            error.code === 'P2002'
          )
            throw new ConflictException('Mã giao dịch hoàn tiền đã sử dụng');
          throw error;
        }
        return tx.order.findUniqueOrThrow({
          where: { id },
          include: orderInclude,
        });
      });
      return this.toResponseWithQr(updated, UserRole.ARTISAN);
    } catch (error) {
      await this.cleanupPrivateKeys(storedKeys);
      throw error;
    }
  }

  /** Ban quản lý yêu cầu xưởng kiểm tra và gửi lại thông tin giao dịch hoàn tiền. */
  async returnRefundToWorkshop(
    adminId: string,
    id: string,
    refundId: string,
    reason: string,
  ) {
    const updated = await this.mutateOrder(async (tx) => {
      const order = await this.lockPaidOrder(tx, id);
      const current = order.refunds[0];
      if (
        !current ||
        current.id !== refundId.toLowerCase() ||
        current.status !== RefundStatus.WORKSHOP_SUBMITTED
      )
        throw stateConflict();
      if (
        !current.reference ||
        !current.workshopSubmittedAt ||
        !current.workshopSubmittedBy
      )
        throw stateConflict();
      const entry = await tx.refundReturn.create({
        data: {
          refundId: current.id,
          reference: current.reference,
          note: current.workshopNote,
          goodsReturned: current.goodsReturned,
          submittedAt: current.workshopSubmittedAt,
          submittedBy: current.workshopSubmittedBy,
          reason,
          returnedBy: adminId,
        },
      });
      await tx.orderRefundImage.updateMany({
        where: {
          refundId: current.id,
          kind: RefundImageKind.WORKSHOP_PROOF,
          returnId: null,
        },
        data: { returnId: entry.id },
      });
      await tx.orderRefund.update({
        where: { id: current.id },
        data: {
          status: RefundStatus.AWAITING_WORKSHOP,
          workshopSubmittedBy: null,
          workshopSubmittedAt: null,
          reference: null,
          workshopNote: null,
          goodsReturned: false,
          adminNote: reason,
        },
      });
      return tx.order.findUniqueOrThrow({
        where: { id },
        include: orderInclude,
      });
    });
    return this.toResponseWithQr(updated, UserRole.ADMIN);
  }

  async resolveRefund(
    adminId: string,
    id: string,
    refundId: string,
    dto: ConfirmRefundDto | RefundReasonDto,
  ) {
    return this.mutateOrder(async (tx) => {
      const order = await this.lockPaidOrder(tx, id);
      const current = order.refunds[0];
      if (
        !current ||
        current.id !== refundId.toLowerCase() ||
        current.resolvedAt
      )
        throw stateConflict();
      const resolved = { resolvedBy: adminId, resolvedAt: new Date() };
      if ('reason' in dto) {
        if (
          current.status !== RefundStatus.PENDING_ADMIN &&
          current.status !== RefundStatus.AWAITING_WORKSHOP
        )
          throw stateConflict();
        await tx.orderRefund.update({
          where: { id: current.id },
          data: {
            status: RefundStatus.REJECTED,
            ...resolved,
            rejection: dto.reason,
          },
        });
        const updated = await tx.order.findUniqueOrThrow({
          where: { id },
          include: orderInclude,
        });
        return this.toResponse(updated, UserRole.ADMIN);
      }
      if (current.status !== RefundStatus.WORKSHOP_SUBMITTED)
        throw stateConflict();
      if (
        !current.images.some(
          (image) => image.kind === RefundImageKind.WORKSHOP_PROOF,
        )
      )
        throw new ConflictException(
          'Yêu cầu xưởng gửi lại biên lai trước khi xác nhận',
        );
      if (dto.refundedAmount !== order.totalAmount.toFixed(2))
        throw new BadRequestException(
          'Phải hoàn toàn bộ tổng tiền gồm phí vận chuyển',
        );
      const reference = dto.reference?.trim() || current.reference;
      if (!reference)
        throw new BadRequestException('Cần mã giao dịch hoàn tiền');
      const goodsReturned = dto.goodsReturned ?? current.goodsReturned;
      if (
        (order.status === 'SHIPPING' || order.status === 'DELIVERED') &&
        goodsReturned !== true
      )
        throw new BadRequestException(
          'Cần xác nhận đã nhận lại hàng trước khi hoàn kho',
        );
      try {
        await tx.orderRefund.update({
          where: { id: current.id },
          data: {
            status: RefundStatus.REFUNDED,
            ...resolved,
            reference,
            amount: order.totalAmount,
            goodsReturned,
          },
        });
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2002'
        )
          throw new ConflictException('Mã giao dịch hoàn tiền đã sử dụng');
        throw error;
      }
      await this.restoreStock(tx, order);
      const updated = await tx.order.update({
        where: { id },
        data: {
          status: 'CANCELLED',
          paymentStatus: 'REFUNDED',
          cancelledAt: resolved.resolvedAt,
          cancelReason: current.reason,
        },
        include: orderInclude,
      });
      return this.toResponse(updated, UserRole.ADMIN);
    });
  }

  async refundImage(
    user: AuthUser,
    orderId: string,
    refundId: string,
    imageId: string,
  ) {
    if (!this.images)
      throw new ServiceUnavailableException('Chưa cấu hình kho ảnh riêng tư');
    const image = await this.prisma.orderRefundImage.findFirst({
      where: {
        id: imageId,
        refundId,
        refund: { orderId },
      },
      omit: { storageKey: false },
      include: {
        refund: {
          select: {
            status: true,
            forwardedAt: true,
            order: {
              select: {
                buyerId: true,
                workshop: { select: { ownerId: true } },
              },
            },
          },
        },
      },
    });
    if (!image) throw new NotFoundException('Không tìm thấy ảnh');

    if (image.returnId && user.role !== UserRole.ADMIN)
      throw new NotFoundException('Không tìm thấy ảnh');
    const { refund } = image;
    const allowed =
      user.role === UserRole.ADMIN ||
      (user.role === UserRole.BUYER &&
        refund.order.buyerId === user.id &&
        (image.kind === RefundImageKind.BUYER_EVIDENCE ||
          refund.status === RefundStatus.WORKSHOP_SUBMITTED ||
          refund.status === RefundStatus.REFUNDED)) ||
      (user.role === UserRole.ARTISAN &&
        refund.order.workshop.ownerId === user.id &&
        refund.forwardedAt !== null &&
        (refund.status === RefundStatus.AWAITING_WORKSHOP ||
          refund.status === RefundStatus.WORKSHOP_SUBMITTED ||
          (refund.status === RefundStatus.REFUNDED &&
            image.kind === RefundImageKind.WORKSHOP_PROOF)));

    if (!allowed) throw new NotFoundException('Không tìm thấy ảnh');
    return this.images.streamPrivate(image.storageKey);
  }

  private async mutateOrder<T>(
    operation: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    for (let attempt = 1; ; attempt++) {
      try {
        return await this.prisma.$transaction(operation, {
          isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
          maxWait: 5000,
          timeout: 10000,
        });
      } catch (error) {
        if (error instanceof HttpException) throw error;
        if (!this.isRetryable(error)) {
          this.logger.error('Order update failed');
          throw new InternalServerErrorException('Không thể cập nhật đơn hàng');
        }
        if (attempt >= maxAttempts)
          throw new ServiceUnavailableException(
            'Hệ thống đang bận, vui lòng thử lại',
          );
        await delay(50 * 2 ** (attempt - 1) + Math.floor(Math.random() * 25));
      }
    }
  }

  private findExisting(buyerId: string, idempotencyKey: string) {
    return this.prisma.order.findUnique({
      where: { buyerId_idempotencyKey: { buyerId, idempotencyKey } },
      include: orderInclude,
    });
  }

  private async replay(order: OrderWithItems, fingerprint: string) {
    if (order.requestFingerprint !== fingerprint) {
      throw new ConflictException({
        statusCode: 409,
        code: 'IDEMPOTENCY_CONFLICT',
        message: 'Idempotency-Key đã được dùng cho nội dung checkout khác',
      });
    }
    return { order: await this.toResponseWithQr(order), created: false };
  }

  private async createInTransaction(
    tx: Prisma.TransactionClient,
    buyerId: string,
    input: CheckoutInput,
    idempotencyKey: string,
    requestFingerprint: string,
  ) {
    const ids = input.items.map((item) => item.artworkId);
    // Chỉ định tuyến tới xưởng; mọi điều kiện quyết định được đọc lại dưới khóa.
    const candidates = await tx.artwork.findMany({
      where: { id: { in: ids } },
      select: { id: true, workshopId: true },
    });
    if (candidates.length !== ids.length)
      throw new NotFoundException('Không tìm thấy tác phẩm');
    const workshopId = candidates[0].workshopId;
    if (candidates.some((artwork) => artwork.workshopId !== workshopId)) {
      throw new BadRequestException(
        'Mỗi đơn mua trực tiếp chỉ gồm tranh của một xưởng',
      );
    }

    const createdAt = new Date();
    // Giữ unique key trước khi tranh chấp kho; tổng 0 chỉ tồn tại trong tx chưa commit.
    const order = await tx.order.create({
      data: {
        orderCode: generateOrderCode(createdAt),
        buyerId,
        workshopId,
        receiverName: input.receiverName,
        receiverPhone: input.receiverPhone,
        deliveryAddress: input.deliveryAddress,
        note: input.note,
        paymentMethod: input.paymentMethod,
        paymentStatus: PaymentStatus.UNPAID,
        status: OrderStatus.PENDING,
        shippingFee: standardShippingFee,
        totalAmount: new Prisma.Decimal(0),
        createdAt,
        expiresAt: new Date(
          createdAt.getTime() +
            (input.paymentMethod === PaymentMethod.BANK_TRANSFER
              ? PAYMENT_WINDOW_MS
              : PENDING_CONFIRMATION_WINDOW_MS),
        ),
        idempotencyKey,
        requestFingerprint,
      },
    });
    // INSERT Order đã giữ FK KEY SHARE; NO KEY UPDATE tránh deadlock nâng khóa.
    const [workshop] = await tx.$queryRaw<
      {
        id: string;
        approvalStatus: WorkshopApproval;
        ownerStatus: UserStatus;
        hasBankAccount: boolean;
      }[]
    >`
      SELECT w.id, w.approval_status AS "approvalStatus", u.status AS "ownerStatus",
        w.bank_account_number IS NOT NULL AS "hasBankAccount"
      FROM workshops w JOIN users u ON u.id = w.owner_id
      WHERE w.id = ${workshopId}::uuid
      FOR NO KEY UPDATE OF w FOR SHARE OF u
    `;
    if (!workshop) throw new NotFoundException('Không tìm thấy xưởng');
    if (workshop.approvalStatus !== WorkshopApproval.APPROVED) {
      throw new ConflictException('Xưởng chưa được duyệt để bán trực tiếp');
    }
    if (workshop.ownerStatus !== UserStatus.ACTIVE)
      throw new ConflictException('Xưởng đang tạm ngừng nhận đơn');
    if (
      input.paymentMethod === PaymentMethod.BANK_TRANSFER &&
      !workshop.hasBankAccount
    )
      throw new ConflictException(
        'Xưởng chưa có tài khoản nhận chuyển khoản, vui lòng chọn thanh toán khi nhận hàng',
      );
    const locked = await tx.$queryRaw<{ id: string }[]>(Prisma.sql`
      SELECT "id" FROM "artworks"
      WHERE "id" IN (${Prisma.join(ids.map((id) => Prisma.sql`${id}::uuid`))})
      ORDER BY "id" FOR UPDATE
    `);
    if (locked.length !== ids.length)
      throw new NotFoundException('Không tìm thấy tác phẩm');
    const artworks = await tx.artwork.findMany({
      where: { id: { in: ids } },
    });
    const byId = new Map(artworks.map((artwork) => [artwork.id, artwork]));
    let subtotal = new Prisma.Decimal(0);

    for (const item of input.items) {
      const artwork = byId.get(item.artworkId);
      if (!artwork) throw new NotFoundException('Không tìm thấy tác phẩm');
      if (artwork.workshopId !== workshopId) {
        throw new BadRequestException(
          'Mỗi đơn mua trực tiếp chỉ gồm tranh của một xưởng',
        );
      }
      if (
        artwork.status !== ArtworkStatus.PUBLISHED ||
        !artwork.saleEnabled ||
        artwork.displayPrice == null ||
        !artwork.displayPrice.isFinite() ||
        !artwork.displayPrice.greaterThan(0)
      ) {
        throw new ConflictException('Tác phẩm chưa đủ điều kiện bán trực tiếp');
      }
      const unitPrice = artwork.displayPrice;
      const lineTotal = unitPrice.mul(item.quantity);
      subtotal = subtotal.add(lineTotal);
      const totalAmount = subtotal.add(shippingFeeFor(subtotal));
      if (
        [unitPrice, lineTotal, totalAmount].some(
          (money) =>
            !money.isFinite() ||
            money.greaterThan(maxMoney) ||
            money.decimalPlaces() > 2,
        )
      ) {
        throw new BadRequestException(
          'Giá trị đơn hàng vượt giới hạn tiền cho phép',
        );
      }
      const { count } = await tx.artwork.updateMany({
        where: {
          id: artwork.id,
          workshopId,
          stockQuantity: { gte: item.quantity },
        },
        data: { stockQuantity: { decrement: item.quantity } },
      });
      if (count !== 1) {
        throw new ConflictException({
          statusCode: 409,
          code: 'OUT_OF_STOCK',
          message: 'Tác phẩm không còn đủ tồn kho',
        });
      }
      await tx.orderItem.create({
        data: {
          orderId: order.id,
          artworkId: artwork.id,
          quantity: item.quantity,
          unitPrice,
          lineTotal,
        },
      });
    }
    // Phí chỉ chốt được sau khi cộng đủ giá đọc dưới khóa.
    const shippingFee = shippingFeeFor(subtotal);
    return tx.order.update({
      where: { id: order.id },
      data: { shippingFee, totalAmount: subtotal.add(shippingFee) },
      include: orderInclude,
    });
  }

  /** Ảnh VietQR đã điền sẵn tài khoản, số tiền và nội dung. */
  private transferQr({
    bank,
    amount,
    content,
  }: {
    bank: ReturnType<typeof bankAccountOf>;
    amount: string;
    content: string;
  }) {
    // VietQR chỉ nhận số tiền nguyên; đơn lẻ xu thì khách nhập tay.
    if (!bank || !amount.endsWith('.00')) return null;
    return QRCode.toDataURL(
      vietQrPayload({
        bin: bank.bin,
        accountNumber: bank.accountNumber,
        amount: amount.slice(0, -3),
        content,
      }),
      { width: 360, margin: 2 },
    );
  }

  private bankTransfer(order: OrderWithItems) {
    if (
      order.paymentMethod !== 'BANK_TRANSFER' ||
      order.paymentStatus !== 'UNPAID' ||
      !['PENDING', 'CONFIRMED'].includes(order.status)
    )
      return null;
    const now = new Date();
    const overdue = !!order.expiresAt && order.expiresAt <= now;
    const confirmBy =
      order.expiresAt && paymentConfirmationDeadline(order.expiresAt);
    // Hết cả thời gian đối soát: chờ worker hủy.
    if (confirmBy && confirmBy <= now) return null;
    const account = bankAccountOf(order.workshop);
    const ready = !overdue && account !== null;
    return {
      confirmation: 'MANUAL',
      ready,
      /** Hết hạn chuyển tiền nhưng xưởng vẫn còn đối soát được tới confirmBy */
      overdue,
      bank: ready ? account : null,
      amount: order.totalAmount.toFixed(2),
      currency: 'VND',
      content: order.orderCode,
      qr: null as string | null,
      payBy: order.expiresAt,
      confirmBy,
      instructions: overdue
        ? 'Đã quá hạn chuyển khoản, vui lòng không chuyển thêm. Nếu bạn đã chuyển, hãy gọi xưởng để đối soát trước khi đơn tự huỷ.'
        : ready
          ? 'Chuyển đúng tổng tiền và giữ nguyên nội dung. Xưởng sẽ xác nhận đơn sau khi nhận được tiền.'
          : 'Xưởng chưa có tài khoản nhận tiền. Vui lòng liên hệ xưởng trước khi chuyển khoản.',
    };
  }

  private toResponse(
    order: OrderWithItems,
    viewerRole: UserRole = UserRole.BUYER,
  ) {
    const refund = order.refunds?.[0];
    const isAdmin = viewerRole === UserRole.ADMIN;
    const isBuyer = viewerRole === UserRole.BUYER;
    const isArtisan = viewerRole === UserRole.ARTISAN;
    const forwarded = Boolean(refund?.forwardedAt);
    const refundBank = refund ? bankAccountOf(refund) : null;
    const canSeeBuyerDetails =
      isAdmin ||
      isBuyer ||
      (isArtisan &&
        forwarded &&
        (refund?.status === RefundStatus.AWAITING_WORKSHOP ||
          refund?.status === RefundStatus.WORKSHOP_SUBMITTED));
    const canSeeAdminNote = isAdmin || (isArtisan && forwarded);
    const canSeeTransfer =
      (isArtisan || isAdmin) &&
      refund?.status === RefundStatus.AWAITING_WORKSHOP &&
      refundBank !== null;
    const canSeeWorkshopSubmission =
      isAdmin ||
      (isArtisan && forwarded) ||
      (isBuyer && refund?.status === RefundStatus.REFUNDED);
    const canSeeProofImages =
      isAdmin ||
      (isArtisan && forwarded) ||
      (isBuyer &&
        (refund?.status === RefundStatus.WORKSHOP_SUBMITTED ||
          refund?.status === RefundStatus.REFUNDED));
    const allImages = refund?.images ?? [];
    const evidenceImages = allImages
      .filter((img) => img.kind === RefundImageKind.BUYER_EVIDENCE)
      .map((img) => ({
        id: img.id,
        url: `/api/orders/${order.id}/refunds/${refund!.id}/images/${img.id}`,
      }));
    const proofImages = allImages
      .filter((img) => img.kind === RefundImageKind.WORKSHOP_PROOF)
      .map((img) => ({
        id: img.id,
        url: `/api/orders/${order.id}/refunds/${refund!.id}/images/${img.id}`,
      }));

    return {
      id: order.id,
      orderCode: order.orderCode,
      buyerId: order.buyerId,
      workshopId: order.workshopId,
      workshop: {
        name: order.workshop?.name,
        slug: order.workshop?.slug,
        contactPhone: order.workshop?.contactPhone ?? null,
      },
      receiverName: order.receiverName,
      receiverPhone: order.receiverPhone,
      deliveryAddress: order.deliveryAddress,
      note: order.note,
      shippingFee: order.shippingFee.toFixed(2),
      totalAmount: order.totalAmount.toFixed(2),
      status: order.status,
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      expiresAt: order.expiresAt,
      confirmedAt: order.confirmedAt,
      paidAt: order.paidAt,
      bankTransfer: this.bankTransfer(order),
      refund: refund
        ? {
            id: refund.id,
            status: refund.status,
            requestedAt: refund.requestedAt,
            reason: refund.reason,
            bank:
              canSeeBuyerDetails && (!isArtisan || canSeeTransfer)
                ? refundBank
                : null,
            transferContent: canSeeTransfer ? `HOAN ${order.orderCode}` : null,
            transferQr: null as string | null,
            evidenceImages: canSeeBuyerDetails ? evidenceImages : [],
            forwardedAt: refund.forwardedAt,
            adminNote: canSeeAdminNote ? refund.adminNote : null,
            workshopSubmittedAt: refund.workshopSubmittedAt,
            workshopNote: canSeeWorkshopSubmission ? refund.workshopNote : null,
            reference: canSeeWorkshopSubmission ? refund.reference : null,
            goodsReturned: refund.goodsReturned,
            proofImages: canSeeProofImages ? proofImages : [],
            resolvedAt: refund.resolvedAt,
            rejection: refund.rejection,
            amount: refund.amount?.toFixed(2) ?? null,
          }
        : null,
      cancelledAt: order.cancelledAt,
      cancelReason: order.cancelReason,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
      items: order.items.map((item) => ({
        id: item.id,
        orderId: item.orderId,
        artworkId: item.artworkId,
        artwork: item.artwork,
        batchId:
          viewerRole === UserRole.BUYER && !item.batch?.publicVisible
            ? null
            : (item.batchId ?? null),
        batch:
          item.batch &&
          (viewerRole !== UserRole.BUYER || item.batch.publicVisible)
            ? {
                id: item.batch.id,
                batchCode: item.batch.batchCode,
                status: item.batch.status,
                completedAt: item.batch.completedAt,
                publicVisible: item.batch.publicVisible,
                qr: null as string | null,
              }
            : null,
        quantity: item.quantity,
        unitPrice: item.unitPrice.toFixed(2),
        lineTotal: item.lineTotal.toFixed(2),
      })),
    };
  }

  private errorNodes(error: unknown): Record<string, unknown>[] {
    const nodes: Record<string, unknown>[] = [];
    const pending: unknown[] = [error];
    const seen = new Set<unknown>();
    while (pending.length && nodes.length < 32) {
      const value = pending.shift();
      if (!value || typeof value !== 'object' || seen.has(value)) continue;
      seen.add(value);
      const node = value as Record<string, unknown>;
      nodes.push(node);
      for (const field of [
        'meta',
        'cause',
        'driverAdapterError',
        'constraint',
      ]) {
        pending.push(node[field]);
      }
    }
    return nodes;
  }

  private isRetryable(error: unknown) {
    return this.errorNodes(error).some((node) =>
      [node.code, node.originalCode].some(
        (code) => code === 'P2034' || code === '40001' || code === '40P01',
      ),
    );
  }

  private uniqueTarget(error: unknown): 'idempotency' | 'orderCode' | null {
    const nodes = this.errorNodes(error);
    if (
      !nodes.some(
        (node) =>
          node.code === 'P2002' ||
          node.originalCode === '23505' ||
          node.code === '23505',
      )
    )
      return null;
    for (const node of nodes) {
      for (const value of [
        node.target,
        node.fields,
        node.index,
        node.constraint,
      ]) {
        if (value === 'orders_buyer_id_idempotency_key_key')
          return 'idempotency';
        if (value === 'orders_order_code_key') return 'orderCode';
        if (!Array.isArray(value)) continue;
        const fields = value.map((field: unknown) =>
          field === 'buyerId'
            ? 'buyer_id'
            : field === 'idempotencyKey'
              ? 'idempotency_key'
              : field,
        );
        if (
          fields.length === 2 &&
          fields.includes('buyer_id') &&
          fields.includes('idempotency_key')
        )
          return 'idempotency';
        if (
          fields.length === 1 &&
          (fields[0] === 'orderCode' || fields[0] === 'order_code')
        )
          return 'orderCode';
      }
    }
    return null;
  }
}
