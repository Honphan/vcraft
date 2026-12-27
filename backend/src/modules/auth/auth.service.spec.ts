import { BadRequestException, ForbiddenException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { JwtService } from '@nestjs/jwt';
import { createHmac } from 'node:crypto';
import { UserStatus } from '../../generated/prisma/enums.js';
import type { PrismaService } from '../../prisma/prisma.service.js';
import {
  AuthService,
  FORGOT_PASSWORD_GENERIC_MESSAGE,
} from './auth.service.js';
import type { MailService } from './mail.service.js';

const REFRESH_SECRET = 'test-refresh-secret-at-least-32-chars-long';

function createConfig(overrides: Record<string, unknown> = {}) {
  const values: Record<string, unknown> = {
    'jwt.refreshSecret': REFRESH_SECRET,
    frontendUrl: 'http://localhost:5173',
    mail: { resetTtlMinutes: 15, allowDevPreview: true },
    ...overrides,
  };
  return {
    get: vi.fn((key: string) => values[key]),
    getOrThrow: vi.fn((key: string) => {
      if (!(key in values)) throw new Error(`Missing config ${key}`);
      return values[key];
    }),
  } as unknown as ConfigService;
}

describe('AuthService — quên & đặt lại mật khẩu', () => {
  it('trả thông điệp chung và không gửi mail khi email không tồn tại hoặc tài khoản bị khoá', async () => {
    const findUnique = vi
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        id: 'u-locked',
        email: 'locked@vcraft.vn',
        fullName: 'Người bị khoá',
        status: UserStatus.LOCKED,
      });
    const $transaction = vi.fn();
    const sendPasswordReset = vi.fn();
    const service = new AuthService(
      { user: { findUnique }, $transaction } as unknown as PrismaService,
      {} as JwtService,
      createConfig(),
      { sendPasswordReset } as unknown as MailService,
    );

    await expect(
      service.forgotPassword({ email: 'khongtontai@vcraft.vn' }),
    ).resolves.toEqual({ message: FORGOT_PASSWORD_GENERIC_MESSAGE });
    await expect(
      service.forgotPassword({ email: 'locked@vcraft.vn' }),
    ).resolves.toEqual({ message: FORGOT_PASSWORD_GENERIC_MESSAGE });

    expect($transaction).not.toHaveBeenCalled();
    expect(sendPasswordReset).not.toHaveBeenCalled();
  });

  it('băm token bằng HMAC-SHA256 tách miền, vô hiệu hoá token cũ và gửi liên kết đặt lại', async () => {
    const tx = {
      $queryRaw: vi.fn().mockResolvedValue([{ id: 'u-1' }]),
      passwordResetToken: {
        deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        create: vi.fn().mockResolvedValue({ id: 'tok-1' }),
      },
    };
    const prisma = {
      user: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'u-1',
          email: 'buyer@vcraft.vn',
          fullName: 'Khách mua sỉ',
          status: UserStatus.ACTIVE,
        }),
      },
      $transaction: vi.fn((fn: (client: typeof tx) => unknown) => fn(tx)),
    };
    const sendPasswordReset = vi
      .fn()
      .mockImplementation(({ resetUrl }: { resetUrl: string }) =>
        Promise.resolve({ delivered: 'dev-preview', previewUrl: resetUrl }),
      );
    const service = new AuthService(
      prisma as unknown as PrismaService,
      {} as JwtService,
      createConfig(),
      { sendPasswordReset } as unknown as MailService,
    );

    const res = await service.forgotPassword({ email: 'BUYER@VCRAFT.VN' });

    expect(res.message).toBe(FORGOT_PASSWORD_GENERIC_MESSAGE);
    expect(res.previewUrl).toMatch(
      /^http:\/\/localhost:5173\/reset-password\?token=/,
    );

    const token = new URL(res.previewUrl!).searchParams.get('token')!;
    const expectedHash = createHmac('sha256', REFRESH_SECRET)
      .update(`reset:${token}`)
      .digest('hex');

    expect(tx.passwordResetToken.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'u-1', usedAt: null },
      }),
    );
    expect(tx.passwordResetToken.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: 'u-1',
          tokenHash: expectedHash,
        }),
      }),
    );
    expect(sendPasswordReset).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'buyer@vcraft.vn',
        fullName: 'Khách mua sỉ',
        ttlMinutes: 15,
      }),
    );
  });

  it('xoá bản ghi token và giữ phản hồi chung nếu gửi email SMTP thất bại', async () => {
    const tx = {
      $queryRaw: vi.fn().mockResolvedValue([{ id: 'u-1' }]),
      passwordResetToken: {
        deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
        updateMany: vi.fn().mockResolvedValue({ count: 0 }),
        create: vi.fn().mockResolvedValue({ id: 'tok-fail' }),
      },
    };
    const deleteToken = vi.fn().mockResolvedValue({});
    const prisma = {
      user: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'u-1',
          email: 'buyer@vcraft.vn',
          fullName: 'Khách mua sỉ',
          status: UserStatus.ACTIVE,
        }),
      },
      passwordResetToken: { delete: deleteToken },
      $transaction: vi.fn((fn: (client: typeof tx) => unknown) => fn(tx)),
    };
    const service = new AuthService(
      prisma as unknown as PrismaService,
      {} as JwtService,
      createConfig({
        mail: { host: 'smtp.example.com', allowDevPreview: false },
      }),
      {
        sendPasswordReset: vi
          .fn()
          .mockRejectedValue(new Error('SMTP unreachable')),
      } as unknown as MailService,
    );

    await expect(
      service.forgotPassword({ email: 'buyer@vcraft.vn' }),
    ).resolves.toEqual({ message: FORGOT_PASSWORD_GENERIC_MESSAGE });
    await vi.waitFor(() => expect(deleteToken).toHaveBeenCalled());
    expect(deleteToken).toHaveBeenCalledWith({ where: { id: 'tok-fail' } });
  });

  it('đặt lại mật khẩu thành công: tiêu thụ token nguyên tử, tắt mustChangePassword và thu hồi mọi phiên', async () => {
    const tx = {
      $queryRaw: vi.fn().mockResolvedValue([{ id: 'u-1' }]),
      passwordResetToken: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'tok-ok',
          userId: 'u-1',
          usedAt: null,
          expiresAt: new Date(Date.now() + 60_000),
          user: { id: 'u-1', status: UserStatus.ACTIVE },
        }),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      user: { update: vi.fn().mockResolvedValue({}) },
      authSession: { updateMany: vi.fn().mockResolvedValue({ count: 2 }) },
    };
    const prisma = {
      $transaction: vi.fn((fn: (client: typeof tx) => unknown) => fn(tx)),
    };
    const service = new AuthService(
      prisma as unknown as PrismaService,
      {} as JwtService,
      createConfig(),
      {} as MailService,
    );

    const res = await service.resetPassword({
      token: 'valid-token-at-least-16-chars',
      newPassword: 'NewPassword@123',
    });

    expect(res.message).toContain('Đặt lại mật khẩu thành công');
    expect(tx.passwordResetToken.updateMany).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        where: expect.objectContaining({ id: 'tok-ok', usedAt: null }),
      }),
    );
    expect(tx.user.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'u-1' },
        data: expect.objectContaining({ mustChangePassword: false }),
      }),
    );
    expect(tx.authSession.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'u-1', revokedAt: null },
      }),
    );
  });

  it('từ chối token hết hạn, đã dùng, bị tranh chấp đồng thời hoặc tài khoản bị khoá', async () => {
    const makeService = (record: unknown, updateCount = 1) => {
      const tx = {
        $queryRaw: vi.fn().mockResolvedValue([{ id: 'u-1' }]),
        passwordResetToken: {
          findUnique: vi.fn().mockResolvedValue(record),
          updateMany: vi.fn().mockResolvedValue({ count: updateCount }),
        },
        user: { update: vi.fn() },
        authSession: { updateMany: vi.fn() },
      };
      return new AuthService(
        {
          $transaction: vi.fn((fn: (client: typeof tx) => unknown) => fn(tx)),
        } as unknown as PrismaService,
        {} as JwtService,
        createConfig(),
        {} as MailService,
      );
    };

    const payload = {
      token: 'some-token-at-least-16-chars',
      newPassword: 'NewPassword@123',
    };

    // Không tồn tại
    await expect(
      makeService(null).resetPassword(payload),
    ).rejects.toBeInstanceOf(BadRequestException);
    // Hết hạn
    await expect(
      makeService({
        id: 't1',
        userId: 'u1',
        usedAt: null,
        expiresAt: new Date(Date.now() - 1_000),
        user: { id: 'u1', status: UserStatus.ACTIVE },
      }).resetPassword(payload),
    ).rejects.toBeInstanceOf(BadRequestException);
    // Đã dùng trước đó
    await expect(
      makeService({
        id: 't2',
        userId: 'u1',
        usedAt: new Date(),
        expiresAt: new Date(Date.now() + 60_000),
        user: { id: 'u1', status: UserStatus.ACTIVE },
      }).resetPassword(payload),
    ).rejects.toBeInstanceOf(BadRequestException);
    // Tranh chấp đồng thời (count = 0)
    await expect(
      makeService(
        {
          id: 't3',
          userId: 'u1',
          usedAt: null,
          expiresAt: new Date(Date.now() + 60_000),
          user: { id: 'u1', status: UserStatus.ACTIVE },
        },
        0,
      ).resetPassword(payload),
    ).rejects.toBeInstanceOf(BadRequestException);
    // Tài khoản bị khoá
    await expect(
      makeService({
        id: 't4',
        userId: 'u1',
        usedAt: null,
        expiresAt: new Date(Date.now() + 60_000),
        user: { id: 'u1', status: UserStatus.LOCKED },
      }).resetPassword(payload),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
