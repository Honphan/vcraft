import { randomBytes } from 'node:crypto';

/** "Tranh Đám cưới chuột" -> "tranh-dam-cuoi-chuot" */
export function slugify(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 160);
}

/** Slug kèm hậu tố ngẫu nhiên để tránh trùng: "tranh-ga-mai-3f9a" */
export function uniqueSlug(input: string): string {
  return `${slugify(input)}-${randomBytes(2).toString('hex')}`;
}
