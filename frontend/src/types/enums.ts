/**
 * Enum đồng bộ với backend/prisma/schema.prisma.
 * Khi sửa enum ở backend nhớ sửa cả file này.
 */
export const UserRole = { ADMIN: 'ADMIN', ARTISAN: 'ARTISAN', BUYER: 'BUYER' } as const
export type UserRole = (typeof UserRole)[keyof typeof UserRole]

export const UserStatus = { PENDING: 'PENDING', ACTIVE: 'ACTIVE', LOCKED: 'LOCKED' } as const
export type UserStatus = (typeof UserStatus)[keyof typeof UserStatus]

export const WorkshopApproval = {
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
} as const
export type WorkshopApproval = (typeof WorkshopApproval)[keyof typeof WorkshopApproval]

export const ArtworkStatus = { DRAFT: 'DRAFT', PUBLISHED: 'PUBLISHED', ARCHIVED: 'ARCHIVED' } as const
export type ArtworkStatus = (typeof ArtworkStatus)[keyof typeof ArtworkStatus]

export const BatchStatus = {
  PLANNED: 'PLANNED',
  IN_PROGRESS: 'IN_PROGRESS',
  COMPLETED: 'COMPLETED',
} as const
export type BatchStatus = (typeof BatchStatus)[keyof typeof BatchStatus]

export const StepKind = {
  WOODBLOCK_CARVING: 'WOODBLOCK_CARVING',
  PAPER_COATING: 'PAPER_COATING',
  COLOR_PREPARATION: 'COLOR_PREPARATION',
  PRINTING: 'PRINTING',
  DRYING: 'DRYING',
  FINISHING: 'FINISHING',
  OTHER: 'OTHER',
} as const
export type StepKind = (typeof StepKind)[keyof typeof StepKind]

export const RfqStatus = {
  DRAFT: 'DRAFT',
  SENT: 'SENT',
  BIDDING: 'BIDDING',
  ACCEPTED: 'ACCEPTED',
  IN_PRODUCTION: 'IN_PRODUCTION',
  DELIVERED: 'DELIVERED',
  CANCELLED: 'CANCELLED',
} as const
export type RfqStatus = (typeof RfqStatus)[keyof typeof RfqStatus]

export const BidStatus = {
  SUBMITTED: 'SUBMITTED',
  ACCEPTED: 'ACCEPTED',
  REJECTED: 'REJECTED',
  WITHDRAWN: 'WITHDRAWN',
  CANCELLED: 'CANCELLED',
} as const
export type BidStatus = (typeof BidStatus)[keyof typeof BidStatus]

export const AllocationStatus = {
  ASSIGNED: 'ASSIGNED',
  IN_PRODUCTION: 'IN_PRODUCTION',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
} as const
export type AllocationStatus = (typeof AllocationStatus)[keyof typeof AllocationStatus]

export const OrderStatus = {
  PENDING: 'PENDING',
  CONFIRMED: 'CONFIRMED',
  PROCESSING: 'PROCESSING',
  SHIPPING: 'SHIPPING',
  DELIVERED: 'DELIVERED',
  CANCELLED: 'CANCELLED',
} as const
export type OrderStatus = (typeof OrderStatus)[keyof typeof OrderStatus]

export const PaymentMethod = { COD: 'COD', BANK_TRANSFER: 'BANK_TRANSFER' } as const
export type PaymentMethod = (typeof PaymentMethod)[keyof typeof PaymentMethod]

export const PaymentStatus = { UNPAID: 'UNPAID', PAID: 'PAID', REFUNDED: 'REFUNDED' } as const
export type PaymentStatus = (typeof PaymentStatus)[keyof typeof PaymentStatus]

export const RefundStatus = {
  PENDING_ADMIN: 'PENDING_ADMIN',
  AWAITING_WORKSHOP: 'AWAITING_WORKSHOP',
  WORKSHOP_SUBMITTED: 'WORKSHOP_SUBMITTED',
  REFUNDED: 'REFUNDED',
  REJECTED: 'REJECTED',
} as const
export type RefundStatus = (typeof RefundStatus)[keyof typeof RefundStatus]

/** Nhãn riêng cho đơn mua lẻ: PENDING ở đây là chờ xưởng, không phải chờ duyệt. */
export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING: 'Chờ xác nhận',
  CONFIRMED: 'Đã xác nhận',
  PROCESSING: 'Đang chuẩn bị',
  SHIPPING: 'Đang giao',
  DELIVERED: 'Đã giao',
  CANCELLED: 'Đã huỷ',
}

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  COD: 'Thanh toán khi nhận hàng (COD)',
  BANK_TRANSFER: 'Chuyển khoản',
}

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  UNPAID: 'Chưa thanh toán',
  PAID: 'Đã thanh toán',
  REFUNDED: 'Đã hoàn tiền',
}

export const REFUND_STATUS_LABELS: Record<RefundStatus, string> = {
  PENDING_ADMIN: 'Chờ BQL duyệt',
  AWAITING_WORKSHOP: 'Chờ xưởng hoàn tiền',
  WORKSHOP_SUBMITTED: 'Chờ BQL duyệt hoàn tất',
  REFUNDED: 'Đã hoàn tiền',
  REJECTED: 'Từ chối hoàn tiền',
}

/** Nhãn tiếng Việt để hiển thị */
export const LABELS: Record<string, string> = {
  ADMIN: 'Ban quản lý',
  ARTISAN: 'Nghệ nhân',
  BUYER: 'Khách hàng',
  PENDING: 'Chờ duyệt',
  ACTIVE: 'Hoạt động',
  LOCKED: 'Đã khoá',
  APPROVED: 'Đã duyệt',
  REJECTED: 'Từ chối',
  PUBLISHED: 'Đang trưng bày',
  ARCHIVED: 'Lưu trữ',
  PLANNED: 'Lên kế hoạch',
  IN_PROGRESS: 'Đang làm',
  COMPLETED: 'Hoàn thành',
  WOODBLOCK_CARVING: 'Khắc ván',
  PAPER_COATING: 'Quét điệp',
  COLOR_PREPARATION: 'Chế màu',
  PRINTING: 'In tranh',
  DRYING: 'Phơi tranh',
  FINISHING: 'Hoàn thiện',
  OTHER: 'Khác',
  DRAFT: 'Nháp',
  SENT: 'Đã gửi',
  BIDDING: 'Đang chào giá',
  ACCEPTED: 'Đã chấp nhận',
  IN_PRODUCTION: 'Đang sản xuất',
  DELIVERED: 'Đã giao',
  CANCELLED: 'Đã huỷ',
  SUBMITTED: 'Đã gửi giá',
  WITHDRAWN: 'Đã rút',
  ASSIGNED: 'Đã giao việc',
  PENDING_ADMIN: 'Chờ BQL duyệt',
  AWAITING_WORKSHOP: 'Chờ xưởng hoàn tiền',
  WORKSHOP_SUBMITTED: 'Chờ BQL duyệt hoàn tất',
  REFUNDED: 'Đã hoàn tiền',
}
