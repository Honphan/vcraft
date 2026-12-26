import type { Prisma } from '../../generated/prisma/client.js';

/** Khách chuyển khoản trong 24 giờ kể từ lúc đặt, xưởng có thêm 48 giờ để đối soát. */
export const PAYMENT_WINDOW_MS = 24 * 60 * 60 * 1000;
export const PAYMENT_CONFIRMATION_GRACE_MS = 48 * 60 * 60 * 1000;
/** Đơn trả tiền khi nhận hàng: xưởng phải xác nhận trong 24 giờ. */
export const PENDING_CONFIRMATION_WINDOW_MS = 24 * 60 * 60 * 1000;

export function paymentConfirmationDeadline(expiresAt: Date): Date {
  return new Date(expiresAt.getTime() + PAYMENT_CONFIRMATION_GRACE_MS);
}

// Dùng cùng điều kiện khi quét và khi UPDATE để kiểm tra lại sau khi chờ khóa.
export function overdueUnpaid(cutoff: Date): Prisma.OrderWhereInput {
  return {
    paymentStatus: 'UNPAID',
    OR: [
      {
        status: 'PENDING',
        paymentMethod: 'COD',
        expiresAt: { lte: cutoff },
      },
      {
        // CONFIRMED mà chưa trả tiền: đơn tạo từ khi xưởng còn phải xác nhận trước
        status: { in: ['PENDING', 'CONFIRMED'] },
        paymentMethod: 'BANK_TRANSFER',
        expiresAt: {
          lte: new Date(cutoff.getTime() - PAYMENT_CONFIRMATION_GRACE_MS),
        },
      },
    ],
  };
}
