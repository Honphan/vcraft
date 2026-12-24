import type { Prisma } from '../../generated/prisma/client.js';

// Dùng cùng điều kiện khi quét và khi UPDATE để kiểm tra lại sau khi chờ khóa.
export function overdueUnpaid(cutoff: Date): Prisma.OrderWhereInput {
  return {
    paymentStatus: 'UNPAID',
    expiresAt: { lte: cutoff },
    OR: [
      { status: 'PENDING' },
      { status: 'CONFIRMED', paymentMethod: 'BANK_TRANSFER' },
    ],
  };
}
