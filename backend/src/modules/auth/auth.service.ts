import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { createHmac, randomBytes } from 'node:crypto';
import type { JwtPayload } from '../../common/types/auth-user.js';
import {
  hashPassword,
  rejectPassword,
  verifyPassword,
} from '../../common/utils/password.util.js';
import type { AppConfig } from '../../config/configuration.js';
import type { Prisma, User } from '../../generated/prisma/client.js';
import { UserRole, UserStatus } from '../../generated/prisma/enums.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { ChangePasswordDto } from './dto/change-password.dto.js';
import type { ForgotPasswordDto } from './dto/forgot-password.dto.js';
import type { LoginDto } from './dto/login.dto.js';
import type { RegisterDto } from './dto/register.dto.js';
import type { ResetPasswordDto } from './dto/reset-password.dto.js';
import { MailService } from './mail.service.js';

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

/** Dữ liệu user an toàn để trả về client (không có passwordHash). */
export type PublicUser = Omit<User, 'passwordHash' | 'tokenVersion'>;

export function toPublicUser(user: User): PublicUser {
  const { passwordHash: _omit, tokenVersion: _version, ...rest } = user;
  return rest;
}

/**
 * Phiên vừa đổi còn dùng được thêm khoảng này: trình duyệt có thể tải lại trang
 * trước khi nhận cookie mới và gửi lại cookie cũ.
 */
export const ROTATION_GRACE_MS = 30_000;

/**
 * Access token: JWT ngắn hạn (JWT_ACCESS_TTL).
 * Refresh token: chuỗi ngẫu nhiên, DB chỉ lưu HMAC của nó (auth_sessions);
 * mỗi lần refresh cấp phiên mới và rút hạn phiên cũ còn ROTATION_GRACE_MS (rotation).
 */
export const FORGOT_PASSWORD_GENERIC_MESSAGE =
  'Nếu email tồn tại trong hệ thống, chúng tôi đã gửi hướng dẫn đặt lại mật khẩu.';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly mail: MailService,
  ) {}

  async register(dto: RegisterDto): Promise<PublicUser> {
    const email = dto.email.toLowerCase();
    const exists = await this.prisma.user.findUnique({ where: { email } });
    if (exists) throw new ConflictException('Email đã được sử dụng');

    const user = await this.prisma.user.create({
      data: {
        email,
        passwordHash: await hashPassword(dto.password),
        fullName: dto.fullName,
        role: dto.role,
        // Nghệ nhân phải được BQL làng nghề duyệt trước khi hoạt động
        status:
          dto.role === UserRole.ARTISAN
            ? UserStatus.PENDING
            : UserStatus.ACTIVE,
      },
    });
    return toPublicUser(user);
  }

  async login(dto: LoginDto): Promise<AuthTokens & { user: PublicUser }> {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email.toLowerCase() },
    });
    const valid = user
      ? await verifyPassword(dto.password, user.passwordHash)
      : await rejectPassword(dto.password);
    if (!user || !valid) {
      throw new UnauthorizedException('Email hoặc mật khẩu không đúng');
    }
    if (user.status === UserStatus.LOCKED) {
      throw new ForbiddenException('Tài khoản đã bị khoá');
    }
    // Dọn phiên cũ của chính người này, để bảng không phình ra theo thời gian.
    await this.prisma.authSession.deleteMany({
      where: { userId: user.id, expiresAt: { lt: new Date() } },
    });
    const tokens = await this.prisma.$transaction(async (tx) => {
      // Không cấp phiên mới nếu mật khẩu đã đổi khi đang xác minh đăng nhập.
      const locked = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM users WHERE id = ${user.id}::uuid
          AND token_version = ${user.tokenVersion} FOR UPDATE`;
      if (!locked.length)
        throw new UnauthorizedException('Vui lòng đăng nhập lại');
      return this.issueTokens(user, dto.deviceLabel, tx);
    });
    return { ...tokens, user: toPublicUser(user) };
  }

  /** Đổi mật khẩu, đăng xuất mọi thiết bị khác và cấp phiên mới cho thiết bị này. */
  async changePassword(
    userId: string,
    { currentPassword, newPassword }: ChangePasswordDto,
  ) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
    });
    // Trả 400 thay vì 401, vì 401 làm frontend hiểu là phiên đã hết hạn.
    if (!(await verifyPassword(currentPassword, user.passwordHash)))
      throw new BadRequestException('Mật khẩu hiện tại không đúng');
    if (currentPassword === newPassword)
      throw new BadRequestException('Mật khẩu mới phải khác mật khẩu hiện tại');
    const passwordHash = await hashPassword(newPassword);
    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.user.updateMany({
        where: { id: userId, passwordHash: user.passwordHash },
        data: {
          passwordHash,
          mustChangePassword: false,
          tokenVersion: { increment: 1 },
        },
      });
      if (!count)
        throw new ConflictException('Mật khẩu vừa được đổi ở nơi khác');
      await tx.passwordResetToken.updateMany({
        where: { userId, usedAt: null },
        data: { usedAt: new Date() },
      });
      await tx.authSession.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      const updated = await tx.user.findUniqueOrThrow({
        where: { id: userId },
      });
      const tokens = await this.issueTokens(updated, undefined, tx);
      return { ...tokens, user: toPublicUser(updated) };
    });
  }

  async refresh(refreshToken: string) {
    const session = await this.prisma.authSession.findUnique({
      where: { refreshTokenHash: this.hashToken(refreshToken) },
      include: { user: true },
    });
    if (!session || session.revokedAt || session.expiresAt < new Date()) {
      throw new UnauthorizedException('Phiên đăng nhập đã hết hạn');
    }
    if (session.user.status === UserStatus.LOCKED) {
      throw new ForbiddenException('Tài khoản đã bị khoá');
    }
    return this.prisma.$transaction(async (tx) => {
      const now = new Date();
      const graceEnd = new Date(now.getTime() + ROTATION_GRACE_MS);
      const { count } = await tx.authSession.updateMany({
        where: { id: session.id, revokedAt: null, expiresAt: { gt: now } },
        // Chỉ rút ngắn, không bao giờ kéo dài hạn của phiên cũ.
        data: {
          expiresAt:
            session.expiresAt < graceEnd ? session.expiresAt : graceEnd,
        },
      });
      if (!count) throw new UnauthorizedException('Phiên đăng nhập đã hết hạn');
      const tokens = await this.issueTokens(
        session.user,
        session.deviceLabel ?? undefined,
        tx,
      );
      return { ...tokens, user: toPublicUser(session.user) };
    });
  }

  async logout(refreshToken: string): Promise<void> {
    const session = await this.prisma.authSession.findUnique({
      where: { refreshTokenHash: this.hashToken(refreshToken) },
      select: { id: true, userId: true },
    });
    if (!session) return;
    const now = new Date();
    // Thu hồi cả phiên vừa đổi, để cookie cũ không mở lại được sau khi đăng xuất.
    await this.prisma.authSession.updateMany({
      where: {
        userId: session.userId,
        revokedAt: null,
        OR: [
          { id: session.id },
          { expiresAt: { lte: new Date(now.getTime() + ROTATION_GRACE_MS) } },
        ],
      },
      data: { revokedAt: now },
    });
  }

  /**
   * Tạo token đặt lại mật khẩu dùng một lần và gửi liên kết qua email.
   * Luôn trả thông điệp chung để tránh lộ danh sách email đã đăng ký.
   */
  async forgotPassword(
    dto: ForgotPasswordDto,
  ): Promise<{ message: string; previewUrl?: string }> {
    const config = this.config.get<AppConfig['mail']>('mail');
    if (config?.allowDevPreview && !config.host) return this.deliverReset(dto);
    // Tách cả truy vấn và SMTP khỏi thời gian phản hồi HTTP.
    if (config?.host) {
      setImmediate(() => {
        void this.deliverReset(dto).catch(() =>
          this.logger.error('Không thể tạo yêu cầu khôi phục mật khẩu'),
        );
      });
    }
    return { message: FORGOT_PASSWORD_GENERIC_MESSAGE };
  }

  private async deliverReset(dto: ForgotPasswordDto) {
    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || user.status === UserStatus.LOCKED) {
      return { message: FORGOT_PASSWORD_GENERIC_MESSAGE };
    }

    const token = randomBytes(32).toString('base64url');
    const tokenHash = this.hashResetToken(token);
    const mailConfig = this.config.get<AppConfig['mail']>('mail');
    const ttlMinutes = mailConfig?.resetTtlMinutes ?? 15;
    const now = new Date();
    const expiresAt = new Date(now.getTime() + ttlMinutes * 60_000);

    const record = await this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM users WHERE id = ${user.id}::uuid
          AND token_version = ${user.tokenVersion} FOR UPDATE`;
      if (!locked.length) return null;
      // Thu hồi các liên kết cũ chưa dùng và dọn bản ghi đã hết hạn của người này.
      await tx.passwordResetToken.deleteMany({
        where: { userId: user.id, expiresAt: { lt: now } },
      });
      await tx.passwordResetToken.updateMany({
        where: { userId: user.id, usedAt: null },
        data: { usedAt: now },
      });
      return tx.passwordResetToken.create({
        data: { userId: user.id, tokenHash, expiresAt },
        select: { id: true },
      });
    });

    if (!record) return { message: FORGOT_PASSWORD_GENERIC_MESSAGE };
    const frontendUrl = (
      this.config.get<string>('frontendUrl') ?? 'http://localhost:5173'
    ).replace(/\/+$/, '');
    const resetUrl = `${frontendUrl}/reset-password?token=${encodeURIComponent(token)}`;

    try {
      const sent = await this.mail.sendPasswordReset({
        to: user.email,
        fullName: user.fullName,
        resetUrl,
        ttlMinutes,
      });
      return {
        message: FORGOT_PASSWORD_GENERIC_MESSAGE,
        ...(sent.previewUrl ? { previewUrl: sent.previewUrl } : {}),
      };
    } catch {
      this.logger.error('Không gửi được thư khôi phục mật khẩu');
      await this.prisma.passwordResetToken
        .delete({ where: { id: record.id } })
        .catch(() => undefined);
      return { message: FORGOT_PASSWORD_GENERIC_MESSAGE };
    }
  }

  /**
   * Đặt mật khẩu mới bằng token một lần, đồng thời đăng xuất toàn bộ thiết bị cũ.
   */
  async resetPassword(dto: ResetPasswordDto): Promise<{ message: string }> {
    const tokenHash = this.hashResetToken(dto.token.trim());
    const passwordHash = await hashPassword(dto.newPassword);

    await this.prisma.$transaction(async (tx) => {
      const now = new Date();
      const record = await tx.passwordResetToken.findUnique({
        where: { tokenHash },
        include: { user: { select: { id: true, status: true } } },
      });
      if (!record || record.usedAt || record.expiresAt <= now) {
        throw new BadRequestException(
          'Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn',
        );
      }
      if (record.user.status === UserStatus.LOCKED) {
        throw new ForbiddenException('Tài khoản đã bị khoá');
      }
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${record.userId}::uuid FOR UPDATE`;
      // Đánh dấu đã dùng một cách nguyên tử để chặn hai request dùng chung một token.
      const { count } = await tx.passwordResetToken.updateMany({
        where: { id: record.id, usedAt: null, expiresAt: { gt: now } },
        data: { usedAt: now },
      });
      if (count !== 1) {
        throw new BadRequestException(
          'Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn',
        );
      }

      await tx.user.update({
        where: { id: record.userId },
        data: {
          passwordHash,
          mustChangePassword: false,
          tokenVersion: { increment: 1 },
        },
      });
      await tx.passwordResetToken.updateMany({
        where: { userId: record.userId, usedAt: null },
        data: { usedAt: now },
      });
      await tx.authSession.updateMany({
        where: { userId: record.userId, revokedAt: null },
        data: { revokedAt: now },
      });
    });

    return {
      message:
        'Đặt lại mật khẩu thành công. Bạn có thể đăng nhập bằng mật khẩu mới.',
    };
  }

  async me(userId: string): Promise<PublicUser> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
    });
    return toPublicUser(user);
  }

  private async issueTokens(
    user: User,
    deviceLabel?: string,
    db: Pick<Prisma.TransactionClient, 'authSession'> = this.prisma,
  ): Promise<AuthTokens> {
    const payload: JwtPayload = {
      sub: user.id,
      tokenVersion: user.tokenVersion,
      email: user.email,
      role: user.role,
    };
    const accessToken = await this.jwt.signAsync(payload);

    const refreshToken = randomBytes(48).toString('base64url');
    const ttlDays = this.config.get<number>('jwt.refreshTtlDays') ?? 7;
    await db.authSession.create({
      data: {
        userId: user.id,
        refreshTokenHash: this.hashToken(refreshToken),
        expiresAt: new Date(Date.now() + ttlDays * 24 * 60 * 60 * 1000),
        deviceLabel,
      },
    });
    return { accessToken, refreshToken };
  }

  private hashToken(token: string): string {
    return createHmac(
      'sha256',
      this.config.getOrThrow<string>('jwt.refreshSecret'),
    )
      .update(token)
      .digest('hex');
  }

  /** Tách miền hàm băm riêng (`reset:`) để token khôi phục không bao giờ trùng refresh token. */
  private hashResetToken(token: string): string {
    return createHmac(
      'sha256',
      this.config.getOrThrow<string>('jwt.refreshSecret'),
    )
      .update(`reset:${token}`)
      .digest('hex');
  }
}
