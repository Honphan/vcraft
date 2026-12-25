import {
  ForbiddenException,
  Injectable,
  SetMetadata,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import type { AuthUser } from '../types/auth-user.js';

const ALLOWED = Symbol('allow-before-password-change');

/** Route vẫn dùng được khi tài khoản chưa đổi mật khẩu tạm. */
export const AllowBeforePasswordChange = () => SetMetadata(ALLOWED, true);

/** Tài khoản do BQL cấp phải đổi mật khẩu tạm trước khi dùng các chức năng khác. */
@Injectable()
export class PasswordChangeGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext) {
    const { user } = context
      .switchToHttp()
      .getRequest<Request & { user?: AuthUser }>();
    if (
      user?.mustChangePassword &&
      !this.reflector.get<boolean | undefined>(ALLOWED, context.getHandler())
    )
      throw new ForbiddenException({
        statusCode: 403,
        code: 'PASSWORD_CHANGE_REQUIRED',
        message: 'Bạn cần đổi mật khẩu tạm trước khi tiếp tục',
      });
    return true;
  }
}
