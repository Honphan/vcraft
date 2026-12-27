import { PrismaService } from '../../../prisma/prisma.service.js';
import { isUUID } from 'class-validator';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import type { AuthUser, JwtPayload } from '../../../common/types/auth-user.js';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>('jwt.accessSecret'),
    });
  }

  /** Giá trị trả về được gắn vào request.user */
  async validate(payload: JwtPayload): Promise<AuthUser> {
    if (!isUUID(payload.sub)) throw new UnauthorizedException();
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        tokenVersion: true,
        email: true,
        role: true,
        status: true,
        mustChangePassword: true,
      },
    });
    if (
      !user ||
      user.tokenVersion !== payload.tokenVersion ||
      user.status === 'LOCKED' ||
      user.role !== payload.role
    )
      throw new UnauthorizedException('Phiên đăng nhập không còn hợp lệ');
    return {
      id: user.id,
      email: user.email,
      role: user.role,
      mustChangePassword: user.mustChangePassword,
    };
  }
}
