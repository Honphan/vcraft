import bcrypt from 'bcrypt';
import { randomUUID } from 'node:crypto';

const SALT_ROUNDS = 10;

export const hashPassword = (plain: string) => bcrypt.hash(plain, SALT_ROUNDS);

export const verifyPassword = (plain: string, hash: string) =>
  bcrypt.compare(plain, hash);

let dummyHash: Promise<string> | undefined;

/**
 * Tốn thời gian như một lần kiểm tra thật rồi luôn trả false,
 * để thời gian phản hồi không cho biết email đã đăng ký hay chưa.
 */
export async function rejectPassword(plain: string): Promise<false> {
  dummyHash ??= hashPassword(randomUUID());
  await verifyPassword(plain, await dummyHash);
  return false;
}
