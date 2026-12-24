import { ConflictException, NotFoundException } from '@nestjs/common';
import type { Prisma, Rfq } from '../../generated/prisma/client.js';

export type LockedRfq = Pick<
  Rfq,
  'id' | 'buyerId' | 'status' | 'quantity' | 'version'
>;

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
