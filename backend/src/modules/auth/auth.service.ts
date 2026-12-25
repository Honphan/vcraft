import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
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
import type { Prisma, User } from '../../generated/prisma/client.js';
import { UserRole, UserStatus } from '../../generated/prisma/enums.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { ChangePasswordDto } from './dto/change-password.dto.js';
import type { LoginDto } from './dto/login.dto.js';
import type { RegisterDto } from './dto/register.dto.js';

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

/** Dữ liệu user an toàn để trả về client (không có passwordHash). */
export type PublicUser = Omit<User, 'passwordHash'>;

export function toPublicUser(user: User): PublicUser {
  const { passwordHash: _omit, ...rest } = user;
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
@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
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
    const tokens = await this.issueTokens(user, dto.deviceLabel);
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
        data: { passwordHash, mustChangePassword: false },
      });
      if (!count)
        throw new ConflictException('Mật khẩu vừa được đổi ở nơi khác');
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
}
