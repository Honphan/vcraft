import type { Prisma } from '../../generated/prisma/client.js';

/**
 * Xưởng được hiện công khai và nhận đơn: BQL đã duyệt và chủ xưởng không bị khóa.
 * Trang truy xuất QR không dùng điều kiện này, vì mã đã in phải luôn mở được.
 */
export const openWorkshop = {
  approvalStatus: 'APPROVED',
  owner: { status: 'ACTIVE' },
} satisfies Prisma.WorkshopWhereInput;
