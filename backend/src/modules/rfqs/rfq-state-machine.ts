import { ConflictException } from '@nestjs/common';
import { RfqStatus } from '../../generated/prisma/enums.js';

/**
 * Quotation State Machine (đề bài mục 4.2):
 *
 *   DRAFT ──► SENT ──► BIDDING ──► ACCEPTED ──► IN_PRODUCTION ──► DELIVERED
 *     │         │          │           │               │
 *     └─────────┴──────────┴───────────┴───────────────┴──► CANCELLED
 *
 * - DRAFT      : buyer đang soạn yêu cầu
 * - SENT       : đã gửi lời mời tới các xưởng phù hợp
 * - BIDDING    : đã có ít nhất một xưởng chào giá
 * - ACCEPTED   : khách hoặc BQL chọn xưởng và phân bổ số lượng
 * - IN_PRODUCTION / DELIVERED : các xưởng sản xuất và giao hàng
 *
 * Chỉ BQL được hủy khi đang IN_PRODUCTION (kiểm tra trong RfqsService).
 */
export const RFQ_TRANSITIONS: Readonly<
  Record<RfqStatus, readonly RfqStatus[]>
> = {
  [RfqStatus.DRAFT]: [RfqStatus.SENT, RfqStatus.CANCELLED],
  [RfqStatus.SENT]: [RfqStatus.BIDDING, RfqStatus.CANCELLED],
  [RfqStatus.BIDDING]: [RfqStatus.ACCEPTED, RfqStatus.CANCELLED],
  [RfqStatus.ACCEPTED]: [RfqStatus.IN_PRODUCTION, RfqStatus.CANCELLED],
  [RfqStatus.IN_PRODUCTION]: [RfqStatus.DELIVERED, RfqStatus.CANCELLED],
  [RfqStatus.DELIVERED]: [],
  [RfqStatus.CANCELLED]: [],
};

export function canTransition(from: RfqStatus, to: RfqStatus): boolean {
  return RFQ_TRANSITIONS[from].includes(to);
}

export function nextStatuses(from: RfqStatus): readonly RfqStatus[] {
  return RFQ_TRANSITIONS[from];
}

export class InvalidRfqTransitionError extends ConflictException {
  constructor(from: RfqStatus, to: RfqStatus) {
    super(`Không thể chuyển yêu cầu báo giá từ ${from} sang ${to}`);
  }
}

export function assertTransition(from: RfqStatus, to: RfqStatus): void {
  if (!canTransition(from, to)) throw new InvalidRfqTransitionError(from, to);
}

/** Cột thời gian cần ghi khi vào trạng thái mới (nếu có). */
export function timestampFieldFor(
  to: RfqStatus,
): 'sentAt' | 'acceptedAt' | 'deliveredAt' | null {
  switch (to) {
    case RfqStatus.SENT:
      return 'sentAt';
    case RfqStatus.ACCEPTED:
      return 'acceptedAt';
    case RfqStatus.DELIVERED:
      return 'deliveredAt';
    default:
      return null;
  }
}
