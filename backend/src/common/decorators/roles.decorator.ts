import { ApiExtension } from '@nestjs/swagger';
import { applyDecorators, SetMetadata } from '@nestjs/common';
import { UserRole } from '../../generated/prisma/enums.js';

export const ROLES_KEY = 'roles';

/** Giới hạn route theo vai trò, ví dụ: @Roles(UserRole.ADMIN) */
export const Roles = (...roles: UserRole[]) =>
  applyDecorators(
    SetMetadata(ROLES_KEY, roles),
    ApiExtension('x-roles', roles),
  );
