import { ConflictException, NotFoundException } from '@nestjs/common';
import type { Prisma, Rfq } from '../../generated/prisma/client.js';

export type LockedRfq = Pick<
  Rfq,
  'id' | 'buyerId' | 'status' | 'quantity' | 'version'
>;

// Khóa cả tài khoản và xưởng đến khi giao việc xong.
export async function requireEligibleWorkshops(
  tx: Prisma.TransactionClient,
  bidIds: string[],
) {
  const rows = await tx.$queryRaw<{ id: string }[]>`
    SELECT b.id FROM bids b JOIN workshops w ON w.id = b.workshop_id
    JOIN users u ON u.id = w.owner_id
    WHERE b.id = ANY(${bidIds}::uuid[]) AND w.approval_status='APPROVED'
      AND u.status='ACTIVE' AND u.role='ARTISAN'
    ORDER BY w.id FOR SHARE OF w, u
  `;
  if (rows.length !== bidIds.length)
    throw new ConflictException(
      'Xưởng đã bị khóa hoặc không còn đủ điều kiện nhận đơn',
    );
}

export async function lockRfq(tx: Prisma.TransactionClient, id: string) {
  const [rfq] = await tx.$queryRaw<LockedRfq[]>`
    SELECT id, buyer_id AS "buyerId", status, quantity, version
    FROM rfqs WHERE id = ${id}::uuid FOR UPDATE
  `;
  if (!rfq) throw new NotFoundException('Không tìm thấy yêu cầu báo giá');
  return rfq;
}

// Khi chỉ thay đổi bid hoặc phân bổ, giữ nguyên trạng thái RFQ.
export async function bumpVersion(
  tx: Prisma.TransactionClient,
  { id, version, status }: LockedRfq,
) {
  const { count } = await tx.rfq.updateMany({
    where: { id, version, status },
    data: { version: { increment: 1 } },
  });
  if (!count) throw new ConflictException('Yêu cầu báo giá đã thay đổi');
}
