import { Prisma } from '../../generated/prisma/client.js';

type Db = Pick<Prisma.TransactionClient, '$queryRaw'>;

/** Cùng quy tắc với hàm fold_vietnamese trong database. */
export const foldVietnamese = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .trim();

/**
 * Tìm không phân biệt hoa thường và dấu tiếng Việt.
 * Trả điều kiện `{ in: ids }` cho Prisma, hoặc undefined khi không có từ khóa.
 * `source` phải đặt alias `t` cho bảng cần lấy id.
 */
export async function searchIds(
  db: Db,
  q: string | undefined,
  source: Prisma.Sql,
  columns: Prisma.Sql[],
): Promise<{ in: string[] } | undefined> {
  const keyword = foldVietnamese(q ?? '');
  if (!keyword) return undefined;
  const matches = columns.map(
    (column) => Prisma.sql`strpos(fold_vietnamese(${column}), ${keyword}) > 0`,
  );
  const rows = await db.$queryRaw<{ id: string }[]>(
    Prisma.sql`SELECT t.id FROM ${source} WHERE ${Prisma.join(matches, ' OR ')}`,
  );
  return { in: rows.map((row) => row.id) };
}
